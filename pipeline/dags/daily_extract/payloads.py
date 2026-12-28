"""Facade requests built from extract rows (etl-design section 3).

The facade does every field check (ADR 0008); this only renames columns, translates source codes
and leaves empty cells out, so the CRM keeps its value for them.
"""

import json
import re
from pathlib import Path

PERSON_FIELDS = {
    "full_name": "fullName",
    "phone": "phone",
    "national_id": "nationalId",
    "email": "email",
    "date_of_birth": "dateOfBirth",
    "province": "province",
}
FINANCIAL_ACCOUNT_FIELDS = {
    "account_no": "accountNo",
    "customer_id": "holderExternalId",
    "product_type": "productType",
    "product_name": "productName",
    "status": "status",
    "limit_or_principal": "limitOrPrincipal",
    "outstanding_balance": "outstandingBalance",
    "next_due_date": "nextDueDate",
    "days_past_due": "daysPastDue",
    "last_payment_date": "lastPaymentDate",
    "last_payment_amount": "lastPaymentAmount",
    "opened_date": "openedDate",
}
NUMBER_COLUMNS = {"limit_or_principal", "outstanding_balance", "days_past_due", "last_payment_amount"}
CODE_COLUMNS = {"province", "product_type", "status"}
WHOLE_NUMBER = re.compile(r"-?\d+")


class CodeMapping:
    """Source codes to ours, per column. A code not in the table passes through unchanged."""

    def __init__(self, table: dict[str, dict[str, str]]):
        self._table = table

    @classmethod
    def load(cls, path: Path) -> "CodeMapping":
        return cls(json.loads(path.read_text(encoding="utf-8")))

    def translate(self, column: str, value: str) -> str:
        return self._table.get(column, {}).get(value, value)


def _body(cells: dict[str, str], fields: dict[str, str], mapping: CodeMapping) -> dict[str, object]:
    body: dict[str, object] = {}
    for column, field in fields.items():
        value = cells.get(column, "").strip()
        if not value:
            continue
        if column in CODE_COLUMNS:
            value = mapping.translate(column, value)
        # A number it cannot read is sent as text, for the facade to reject with a reason.
        body[field] = int(value) if column in NUMBER_COLUMNS and WHOLE_NUMBER.fullmatch(value) else value
    return body


def person_request(cells: dict[str, str], mapping: CodeMapping) -> tuple[str, dict[str, object]]:
    """The customer ID for the URL, and the body of PUT /v1/people/{customer_id}."""
    return cells["customer_id"].strip(), _body(cells, PERSON_FIELDS, mapping)


def financial_account_record(cells: dict[str, str], mapping: CodeMapping) -> dict[str, object]:
    """One record of POST /v1/financial-accounts:batch."""
    return _body(cells, FINANCIAL_ACCOUNT_FIELDS, mapping)
