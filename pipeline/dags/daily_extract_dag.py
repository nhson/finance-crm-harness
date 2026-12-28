"""The daily_extract DAG (docs/specs/etl-design.md section 4, ADR 0008).

The run whose logical date is business date D starts at 05:00 Vietnam time the next morning and
loads landing/YYYYMMDD/ for D. Every step's logic lives in the daily_extract package. Steps hand
their results over through files in the day's output folder, never through Airflow's metadata,
so no customer ID or account number reaches Airflow's database or task logs.
"""

import json
import logging
import os
import shutil
import time
from datetime import date, datetime
from datetime import time as clock
from pathlib import Path
from zoneinfo import ZoneInfo

from airflow.sdk import CronDataIntervalTimetable, dag, get_current_context, task
from airflow.task.trigger_rule import TriggerRule

from daily_extract.alert import alert_text, post_alert
from daily_extract.facade import Facade, FacadeError
from daily_extract.files import (
    CUSTOMER_COLUMNS,
    CUSTOMERS_FILE,
    FINANCIAL_ACCOUNT_COLUMNS,
    FINANCIAL_ACCOUNTS_FILE,
    EnvelopeError,
    check_envelope,
    extract_deadline,
    read_rows,
)
from daily_extract.load import load_financial_accounts, load_people
from daily_extract.payloads import CodeMapping
from daily_extract.report import StepResult, Tally, build_report, too_many_rejects, write_outputs

VIETNAM = ZoneInfo("Asia/Ho_Chi_Minh")
DEADLINE = clock.fromisoformat(os.environ.get("EXTRACT_DEADLINE", "07:00"))
log = logging.getLogger(__name__)


class ExtractMissing(Exception):
    """No manifest by the deadline (SA-05)."""


class TooManyRejects(Exception):
    """More than 5% of the rows were rejected: a sign of trouble upstream."""


class RunIncomplete(Exception):
    """An earlier step failed (and alerted); the report was written with what had loaded."""


# Our own exceptions say what went wrong without any row content, so their text can be alerted.
SAFE_TO_SHOW = (ExtractMissing, EnvelopeError, TooManyRejects, FacadeError)


def _business_date() -> date:
    return get_current_context()["logical_date"].astimezone(VIETNAM).date()


def _landing() -> Path:
    return Path(os.environ["LANDING_DIR"]) / f"{_business_date():%Y%m%d}"


def _out() -> Path:
    return Path(os.environ["OUT_DIR"]) / f"{_business_date():%Y%m%d}"


def _step_file(name: str) -> Path:
    return _out() / "steps" / f"{name}.json"


def _alert_on_failure(context) -> None:
    """Posts a short message for the failed step, if a webhook is set. Never fails the run itself."""
    url = os.environ.get("ALERT_WEBHOOK_URL")
    error = context.get("exception")
    if not url or isinstance(error, RunIncomplete):
        return
    business_date = context["logical_date"].astimezone(VIETNAM).date()
    reason = str(error) if isinstance(error, SAFE_TO_SHOW) else type(error).__name__
    report = Path(os.environ["OUT_DIR"]) / f"{business_date:%Y%m%d}" / "report.json"
    counts = json.loads(report.read_text()) if report.is_file() else None
    try:
        post_alert(url, alert_text(business_date.isoformat(), context["task_instance"].task_id, reason, counts))
    except Exception as failure:  # noqa: BLE001 - an alert that cannot be sent must not hide the failure
        log.warning("Could not post the alert: %s", type(failure).__name__)


def _load_step(name: str, file: str, columns: tuple[str, ...], load) -> None:
    rows = read_rows(_landing() / file, columns)
    facade = Facade(os.environ["FACADE_URL"], os.environ["FACADE_API_KEY"])
    load(facade, rows, CodeMapping.load(Path(os.environ["CODE_MAPPING"]))).save(_step_file(name))


@dag(
    dag_id="daily_extract",
    schedule=CronDataIntervalTimetable("0 5 * * *", timezone="Asia/Ho_Chi_Minh"),
    # Early enough for any business date a rerun or test names; catchup=False stops back-filling.
    start_date=datetime(2026, 1, 1),
    catchup=False,
    max_active_runs=1,
    default_args={"on_failure_callback": _alert_on_failure, "retries": 0},
    tags=["etl"],
    doc_md=__doc__,
)
def daily_extract():
    @task
    def wait_for_extract() -> None:
        """Clears the day's earlier outputs, then waits for manifest.json (written last) until 07:00
        on the morning after the business date. A rerun after that time does not wait."""
        shutil.rmtree(_out(), ignore_errors=True)
        deadline = extract_deadline(_business_date(), DEADLINE, VIETNAM)
        poll = float(os.environ.get("EXTRACT_POLL_SECONDS", 30))
        manifest = _landing() / "manifest.json"
        while not manifest.is_file():
            if datetime.now(VIETNAM) >= deadline:
                raise ExtractMissing(f"Daily Extract missing: no {manifest.parent.name}/manifest.json by {deadline:%Y-%m-%d %H:%M}")
            time.sleep(poll)

    @task
    def check_extract() -> None:
        check_envelope(_landing(), _business_date())

    @task
    def load_customers() -> None:
        _load_step("people", CUSTOMERS_FILE, CUSTOMER_COLUMNS, load_people)

    @task(task_id="load_financial_accounts")
    def load_the_financial_accounts() -> None:
        _load_step(
            "financial-accounts",
            FINANCIAL_ACCOUNTS_FILE,
            FINANCIAL_ACCOUNT_COLUMNS,
            lambda facade, rows, mapping: load_financial_accounts(facade, rows, mapping, _business_date()),
        )

    @task(trigger_rule=TriggerRule.ALL_DONE)
    def write_report() -> None:
        """Writes report.json and rejects.csv with whatever loaded, even after a failed step. Fails
        the run when a step failed, or when more than 5% of the rows were rejected."""
        people, accounts = StepResult.read(_step_file("people")), StepResult.read(_step_file("financial-accounts"))
        complete = people is not None and accounts is not None
        people_tally = people.tally if people else Tally()
        accounts_tally = accounts.tally if accounts else Tally()
        rejects = (people.rejects if people else []) + (accounts.rejects if accounts else [])
        rows = people_tally.received + accounts_tally.received
        too_many = too_many_rejects(rows, len(rejects))
        report = build_report(
            business_date=_business_date().isoformat(),
            started_at=get_current_context()["dag_run"].start_date.astimezone(VIETNAM).isoformat(),
            finished_at=datetime.now(VIETNAM).isoformat(),
            people=people_tally,
            accounts=accounts_tally,
            outcome="succeeded" if complete and not too_many else "failed",
        )
        write_outputs(_out(), report, rejects)
        if not complete:
            raise RunIncomplete("An earlier step failed; the report holds what had loaded")
        if too_many:
            raise TooManyRejects(f"{len(rejects)} of {rows} rows rejected, more than 5%")

    wait_for_extract() >> check_extract() >> load_customers() >> load_the_financial_accounts() >> write_report()


daily_extract()
