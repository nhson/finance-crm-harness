"""Reading and checking a Daily Extract's files (etl-design section 3)."""

import csv
import io
import json
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

CUSTOMER_COLUMNS = ("customer_id", "full_name", "phone", "national_id", "email", "date_of_birth", "province")
FINANCIAL_ACCOUNT_COLUMNS = (
    "account_no",
    "customer_id",
    "product_type",
    "product_name",
    "status",
    "limit_or_principal",
    "outstanding_balance",
    "next_due_date",
    "days_past_due",
    "last_payment_date",
    "last_payment_amount",
    "opened_date",
)
CUSTOMERS_FILE = "customers.csv"
FINANCIAL_ACCOUNTS_FILE = "accounts.csv"
FILES = {CUSTOMERS_FILE: CUSTOMER_COLUMNS, FINANCIAL_ACCOUNTS_FILE: FINANCIAL_ACCOUNT_COLUMNS}


class EnvelopeError(Exception):
    """The extract cannot be used at all; the run fails and writes nothing (SA-02).

    Messages name files and counts, never a row's content.
    """


@dataclass(frozen=True)
class Row:
    """One data row: its cells by column, or why it could not be read. Numbered from 1, header excluded."""

    number: int
    cells: dict[str, str] | None
    problem: str | None = None


def read_rows(path: Path, columns: tuple[str, ...]) -> list[Row]:
    """The data rows of a CSV file. A row Airflow cannot read becomes a Row with a problem."""
    # Bytes that are not UTF-8 survive decoding as surrogates, so one bad row never hides the rest.
    text = path.read_bytes().decode("utf-8", errors="surrogateescape").removeprefix("﻿")
    reader = csv.reader(io.StringIO(text, newline=""))
    next(reader, None)
    rows = []
    for number, cells in enumerate(reader, start=1):
        if any(_has_bad_bytes(cell) for cell in cells):
            rows.append(Row(number, None, "Row is not valid UTF-8"))
        elif len(cells) != len(columns):
            rows.append(Row(number, None, f"Row has {len(cells)} cells, expected {len(columns)}"))
        else:
            rows.append(Row(number, dict(zip(columns, cells, strict=True))))
    return rows


def _has_bad_bytes(cell: str) -> bool:
    return any("\udc80" <= ch <= "\udcff" for ch in cell)


def read_header(path: Path) -> list[str]:
    with open(path, encoding="utf-8-sig", errors="replace", newline="") as f:
        return next(csv.reader(f), [])


def extract_deadline(business_date: date, at: time, zone: ZoneInfo) -> datetime:
    """When the extract for business date D must have arrived: `at` (07:00) on the morning of D+1."""
    return datetime.combine(business_date + timedelta(days=1), at, tzinfo=zone)


def check_envelope(folder: Path, business_date: date) -> None:
    """Fails with EnvelopeError unless the manifest, both files, their headers and row counts are right."""
    try:
        manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        manifest_date = manifest["businessDate"]
        expected_rows = {name: int(manifest["files"][name]["rows"]) for name in FILES}
    except (OSError, ValueError, KeyError, TypeError) as error:
        raise EnvelopeError(f"manifest.json is not valid ({type(error).__name__})") from None

    if manifest_date != business_date.isoformat():
        raise EnvelopeError(f"manifest is for {manifest_date}, not {business_date.isoformat()}")
    for name, columns in FILES.items():
        path = folder / name
        if not path.is_file():
            raise EnvelopeError(f"{name} is missing")
        if tuple(read_header(path)) != columns:
            raise EnvelopeError(f"{name} does not have the expected header")
        rows = len(read_rows(path, columns))
        if rows != expected_rows[name]:
            raise EnvelopeError(f"{name} has {rows} rows, the manifest says {expected_rows[name]}")
