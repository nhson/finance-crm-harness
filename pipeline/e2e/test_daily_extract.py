"""make pipeline-e2e: the daily_extract DAG against the running CRM stack (issue #19, etl-design 6).

Runs inside the Airflow container. Each test drops an extract into the landing folder, runs the
DAG for its date with `airflow dags test`, and checks the outputs and the records in Twenty.
"""

import csv
import http.server
import threading
import json
import os
import random
import shutil
import subprocess
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

LANDING = Path(os.environ["LANDING_DIR"])
OUT = Path(os.environ["OUT_DIR"])
CUSTOMERS_HEADER = "customer_id,full_name,phone,national_id,email,date_of_birth,province"
ACCOUNTS_HEADER = (
    "account_no,customer_id,product_type,product_name,status,limit_or_principal,outstanding_balance,"
    "next_due_date,days_past_due,last_payment_date,last_payment_amount,opened_date"
)
PEOPLE, ACCOUNTS = 80, 100


class Alerts:
    """A webhook receiver standing in for Slack or Teams: collects what failed runs post."""

    def __init__(self):
        received = self.received = []

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_POST(self):
                received.append(json.loads(self.rfile.read(int(self.headers["Content-Length"])))["text"])
                self.send_response(200)
                self.end_headers()

            def log_message(self, *args):
                pass

        self._server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self._server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self._server.server_port}/"

    def close(self):
        self._server.shutdown()


def run_dag(business_date: str, alerts: Alerts | None = None) -> subprocess.CompletedProcess:
    """Runs the DAG for a past business date: its 07:00 deadline has passed, so it never waits."""
    env = os.environ | {"EXTRACT_POLL_SECONDS": "1"}
    env["ALERT_WEBHOOK_URL"] = alerts.url if alerts else ""
    return subprocess.run(
        ["airflow", "dags", "test", "daily_extract", business_date], env=env, capture_output=True, text=True, timeout=600
    )


def drop_extract(folder_date: str, customers: list[str], accounts: list[str], manifest: dict | None = None) -> Path:
    folder = LANDING / folder_date.replace("-", "")
    shutil.rmtree(folder, ignore_errors=True)
    shutil.rmtree(OUT / folder_date.replace("-", ""), ignore_errors=True)
    folder.mkdir(parents=True)
    (folder / "customers.csv").write_text(CUSTOMERS_HEADER + "\n" + "".join(customers), encoding="utf-8")
    (folder / "accounts.csv").write_text(ACCOUNTS_HEADER + "\n" + "".join(accounts), encoding="utf-8")
    manifest = manifest or {
        "businessDate": folder_date,
        "files": {"customers.csv": {"rows": len(customers)}, "accounts.csv": {"rows": len(accounts)}},
    }
    (folder / "manifest.json").write_text(json.dumps(manifest))  # written last, as the source system must
    return folder


def twenty(path: str) -> dict:
    request = urllib.request.Request(
        os.environ["TWENTY_URL"] + path, headers={"Authorization": f"Bearer {os.environ['TWENTY_ADMIN_API_KEY']}"}
    )
    with urllib.request.urlopen(request) as res:
        return json.load(res)["data"]


def twenty_one(objects: str, field: str, value: str) -> dict | None:
    query = urllib.parse.urlencode({"filter": f'{field}[eq]:"{value}"', "limit": 1})
    found = twenty(f"/rest/{objects}?{query}")[objects]
    return found[0] if found else None


def known_extract(prefix: str):
    """80 customers and 100 accounts: one bad phone; an unknown holder, a negative balance, a bad
    date and one unreadable row among the accounts. The bad-phone customer's two accounts are
    rejected too, since their holder never loaded: 7 of 180 rows, under 5%."""
    phones = random.sample(range(10_000_000, 99_999_999), PEOPLE)
    customers = [f'{prefix}-C{i:03d},"Khách hàng {i}",09{phones[i]},,,1985-05-0{1 + i % 9},HA_NOI\n' for i in range(PEOPLE)]
    customers[7] = f'{prefix}-C007,"Khách hàng 7",12345,,,,\n'
    accounts = [
        f"{prefix}-A{i:03d},{prefix}-C{i % PEOPLE:03d},LOAN,Vay tiêu dùng,ACTIVE,50000000,{1_000_000 + i},2026-12-15,0,,,2025-06-01\n"
        for i in range(ACCOUNTS)
    ]
    accounts[10] = f"{prefix}-A010,{prefix}-NOBODY,LOAN,Vay,ACTIVE,50000000,1000000,2026-12-15,0,,,2025-06-01\n"
    accounts[11] = f"{prefix}-A011,{prefix}-C011,LOAN,Vay,ACTIVE,50000000,-5,2026-12-15,0,,,2025-06-01\n"
    accounts[12] = f"{prefix}-A012,{prefix}-C012,CARD,Thẻ,ACTIVE,30000000,100,2026-13-01,0,,,2024-03-10\n"
    accounts[13] = f"{prefix}-A013,only,three\n"
    return customers, accounts


def test_loads_a_known_extract_and_a_rerun_changes_nothing():
    prefix = f"E2E{uuid.uuid4().hex[:6].upper()}"
    customers, accounts = known_extract(prefix)
    drop_extract("2026-11-30", customers, accounts)

    first = run_dag("2026-11-30")

    assert first.returncode == 0, first.stdout[-3000:] + first.stderr[-3000:]
    report = json.loads((OUT / "20261130" / "report.json").read_text())
    assert report["outcome"] == "succeeded"
    assert report["people"] == {
        "received": 80, "created": 79, "updated": 0, "unchanged": 0, "rejected": 1,
        "matches": {"externalId": 0, "existing": 0, "new": 79, "ambiguous": 0},
    }
    assert report["financialAccounts"] == {"received": 100, "created": 94, "updated": 0, "unchanged": 0, "rejected": 6}

    rejects_text = (OUT / "20261130" / "rejects.csv").read_text(encoding="utf-8")
    rejects = list(csv.DictReader(rejects_text.splitlines()))
    assert [(r["file"], r["row"], r["key"], r["code"]) for r in rejects] == [
        ("customers.csv", "8", f"{prefix}-C007", "VALIDATION_FAILED"),
        ("accounts.csv", "8", f"{prefix}-A007", "PERSON_NOT_RESOLVED"),
        ("accounts.csv", "11", f"{prefix}-A010", "PERSON_NOT_RESOLVED"),
        ("accounts.csv", "12", f"{prefix}-A011", "VALIDATION_FAILED"),
        ("accounts.csv", "13", f"{prefix}-A012", "VALIDATION_FAILED"),
        ("accounts.csv", "14", "", "UNREADABLE_ROW"),
        ("accounts.csv", "88", f"{prefix}-A087", "PERSON_NOT_RESOLVED"),
    ]
    assert "12345" not in rejects_text and "Khách hàng" not in rejects_text and "-5" not in rejects_text

    person = twenty_one("people", "externalId", f"{prefix}-C003")
    assert person["needsReview"] is False
    account = twenty_one("financialAccounts", "accountNo", f"{prefix}-A003")
    assert account["holderId"] == person["id"]
    assert account["outstandingBalance"]["amountMicros"] == 1_000_003 * 1_000_000

    second = run_dag("2026-11-30")

    assert second.returncode == 0, second.stdout[-3000:] + second.stderr[-3000:]
    again = json.loads((OUT / "20261130" / "report.json").read_text())
    assert again["people"] | {"matches": None} == {
        "received": 80, "created": 0, "updated": 0, "unchanged": 79, "rejected": 1, "matches": None,
    }
    assert again["financialAccounts"] == {"received": 100, "created": 0, "updated": 0, "unchanged": 94, "rejected": 6}
    assert twenty_one("people", "externalId", f"{prefix}-C003")["updatedAt"] == person["updatedAt"]
    assert twenty_one("financialAccounts", "accountNo", f"{prefix}-A003")["lastSyncedAt"] == account["lastSyncedAt"]


def test_fails_when_the_extract_does_not_arrive_and_alerts():
    shutil.rmtree(LANDING / "20261129", ignore_errors=True)
    alerts = Alerts()

    run = run_dag("2026-11-29", alerts=alerts)
    alerts.close()

    assert run.returncode != 0
    assert alerts.received == [
        "Daily Extract 2026-11-29 failed at wait_for_extract: Daily Extract missing: no 20261129/manifest.json by 2026-11-30 07:00"
    ]
    assert json.loads((OUT / "20261129" / "report.json").read_text())["outcome"] == "failed"


def test_fails_an_extract_whose_counts_differ_from_the_manifest_and_writes_nothing():
    prefix = f"E2E{uuid.uuid4().hex[:6].upper()}"
    customers = [f'{prefix}-C000,"Khách hàng",0912{random.randint(100000, 999999)},,,,\n']
    manifest = {"businessDate": "2026-11-28", "files": {"customers.csv": {"rows": 2}, "accounts.csv": {"rows": 0}}}
    drop_extract("2026-11-28", customers, [], manifest)

    alerts = Alerts()

    run = run_dag("2026-11-28", alerts=alerts)
    alerts.close()

    assert run.returncode != 0
    assert alerts.received == ["Daily Extract 2026-11-28 failed at check_extract: customers.csv has 1 rows, the manifest says 2"]
    assert twenty_one("people", "externalId", f"{prefix}-C000") is None
