"""Reading and checking a Daily Extract's files (etl-design section 3, SA-02)."""

import json
from datetime import date, datetime, time
from zoneinfo import ZoneInfo

import pytest

from daily_extract.files import (
    FINANCIAL_ACCOUNT_COLUMNS,
    CUSTOMER_COLUMNS,
    EnvelopeError,
    check_envelope,
    extract_deadline,
    read_rows,
)

CUSTOMERS = ",".join(CUSTOMER_COLUMNS) + "\n"
ACCOUNTS = ",".join(FINANCIAL_ACCOUNT_COLUMNS) + "\n"


def write_extract(folder, customers=CUSTOMERS, accounts=ACCOUNTS, manifest=None, business_date="2026-12-03"):
    folder.mkdir(parents=True, exist_ok=True)
    if customers is not None:
        (folder / "customers.csv").write_bytes(customers.encode() if isinstance(customers, str) else customers)
    if accounts is not None:
        (folder / "accounts.csv").write_bytes(accounts.encode() if isinstance(accounts, str) else accounts)
    if manifest is None:
        manifest = {
            "businessDate": business_date,
            "files": {
                "customers.csv": {"rows": customers.count("\n") - 1 if isinstance(customers, str) else 0},
                "accounts.csv": {"rows": accounts.count("\n") - 1 if isinstance(accounts, str) else 0},
            },
        }
    (folder / "manifest.json").write_text(json.dumps(manifest))
    return folder


CUSTOMER_ROW = 'CIF-1,"Nguyễn Văn An",0912345678,,,1990-01-02,HA_NOI\n'


class TestReadRows:
    def test_reads_each_row_by_column_with_its_row_number(self, tmp_path):
        path = tmp_path / "customers.csv"
        path.write_text(CUSTOMERS + CUSTOMER_ROW + 'CIF-2,"Lê Thị Hoa, Hà",0987654321,,,,\n')

        rows = read_rows(path, CUSTOMER_COLUMNS)

        assert [r.number for r in rows] == [1, 2]
        assert rows[0].cells["full_name"] == "Nguyễn Văn An"
        assert rows[1].cells["full_name"] == "Lê Thị Hoa, Hà"
        assert rows[0].problem is None

    def test_tolerates_a_byte_order_mark(self, tmp_path):
        path = tmp_path / "customers.csv"
        path.write_bytes(b"\xef\xbb\xbf" + (CUSTOMERS + CUSTOMER_ROW).encode())

        assert read_rows(path, CUSTOMER_COLUMNS)[0].cells["customer_id"] == "CIF-1"

    def test_marks_a_row_with_the_wrong_number_of_cells_unreadable(self, tmp_path):
        path = tmp_path / "customers.csv"
        path.write_text(CUSTOMERS + "CIF-1,only two\n" + CUSTOMER_ROW)

        rows = read_rows(path, CUSTOMER_COLUMNS)

        assert rows[0].cells is None
        assert rows[0].problem == "Row has 2 cells, expected 7"
        assert rows[1].problem is None

    def test_marks_a_row_that_is_not_utf8_unreadable(self, tmp_path):
        path = tmp_path / "customers.csv"
        path.write_bytes(CUSTOMERS.encode() + b"CIF-1,Nguy\xe1n,0912345678,,,,\n" + CUSTOMER_ROW.encode())

        rows = read_rows(path, CUSTOMER_COLUMNS)

        assert rows[0].cells is None
        assert rows[0].problem == "Row is not valid UTF-8"
        assert rows[1].cells["customer_id"] == "CIF-1"


class TestCheckEnvelope:
    def test_passes_a_complete_extract(self, tmp_path):
        folder = write_extract(tmp_path / "20261203", customers=CUSTOMERS + CUSTOMER_ROW)

        check_envelope(folder, date(2026, 12, 3))

    @pytest.mark.parametrize(
        ("change", "reason"),
        [
            ({"business_date": "2026-12-02"}, "manifest is for 2026-12-02, not 2026-12-03"),
            ({"accounts": None}, "accounts.csv is missing"),
            ({"customers": "customer_id,name\n"}, "customers.csv does not have the expected header"),
        ],
    )
    def test_fails_an_unusable_extract(self, tmp_path, change, reason):
        folder = write_extract(tmp_path / "20261203", **change)

        with pytest.raises(EnvelopeError, match=reason):
            check_envelope(folder, date(2026, 12, 3))

    def test_fails_when_row_counts_differ_from_the_manifest(self, tmp_path):
        manifest = {"businessDate": "2026-12-03", "files": {"customers.csv": {"rows": 5}, "accounts.csv": {"rows": 0}}}
        folder = write_extract(tmp_path / "20261203", customers=CUSTOMERS + CUSTOMER_ROW, manifest=manifest)

        with pytest.raises(EnvelopeError, match="customers.csv has 1 rows, the manifest says 5"):
            check_envelope(folder, date(2026, 12, 3))

    def test_fails_a_manifest_that_is_not_json(self, tmp_path):
        folder = write_extract(tmp_path / "20261203")
        (folder / "manifest.json").write_text("{not json")

        with pytest.raises(EnvelopeError, match="manifest.json is not valid"):
            check_envelope(folder, date(2026, 12, 3))


def test_the_deadline_is_seven_on_the_morning_after_the_business_date():
    vietnam = ZoneInfo("Asia/Ho_Chi_Minh")

    assert extract_deadline(date(2026, 12, 31), time(7), vietnam) == datetime(2027, 1, 1, 7, 0, tzinfo=vietnam)
