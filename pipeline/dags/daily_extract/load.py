"""Loading People, then Financial Accounts, through the facade (etl-design section 4)."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date

from .facade import Facade, FacadeError
from .files import CUSTOMERS_FILE, FINANCIAL_ACCOUNTS_FILE, Row
from .report import Reject, StepResult, Tally
from .payloads import CodeMapping, financial_account_record, person_request

PEOPLE_IN_FLIGHT = 8
BATCH_RECORDS = 500


def _unreadable(file: str, row: Row) -> Reject:
    return Reject(file, row.number, "", "UNREADABLE_ROW", row.problem or "Row could not be read")


def load_people(facade: Facade, rows: list[Row], mapping: CodeMapping) -> StepResult:
    tally, rejects = Tally(), []

    def put(row: Row):
        customer_id, body = person_request(row.cells, mapping)
        if not customer_id:
            return row, customer_id, None
        return row, customer_id, facade.put_person(customer_id, body)

    readable = [r for r in rows if r.cells is not None]
    for row in rows:
        if row.cells is None:
            tally.reject()
            rejects.append(_unreadable(CUSTOMERS_FILE, row))
    with ThreadPoolExecutor(PEOPLE_IN_FLIGHT) as pool:
        for row, customer_id, answer in pool.map(put, readable):
            if answer is None:
                tally.reject()
                rejects.append(Reject(CUSTOMERS_FILE, row.number, "", "VALIDATION_FAILED", "customer_id is required"))
            elif answer.status == 422:
                tally.reject()
                error = answer.body["error"]
                rejects.append(Reject(CUSTOMERS_FILE, row.number, customer_id, error["code"], error["message"]))
            else:
                tally.count(answer.body["result"], answer.body["match"])
    return StepResult(tally, rejects)


def load_financial_accounts(facade: Facade, rows: list[Row], mapping: CodeMapping, business_date: date) -> StepResult:
    tally, rejects = Tally(), []
    batch: list[tuple[Row, dict]] = []
    for row in rows:
        if row.cells is None:
            tally.reject()
            rejects.append(_unreadable(FINANCIAL_ACCOUNTS_FILE, row))
        else:
            batch.append((row, financial_account_record(row.cells, mapping)))

    for n, start in enumerate(range(0, len(batch), BATCH_RECORDS), start=1):
        chunk = batch[start : start + BATCH_RECORDS]
        batch_id = f"{business_date:%Y%m%d}-accounts-{n:03d}"
        answer = facade.post_financial_account_batch(batch_id, [record for _, record in chunk])
        if answer.status == 422:
            # The envelope is ours, so this is a pipeline bug, not a bad row.
            raise FacadeError(f"The facade refused the envelope of batch {batch_id} (HTTP 422)")
        tally.add_batch(answer.body)
        for reject in answer.body["rejects"]:
            row = chunk[reject["index"]][0]
            rejects.append(Reject(FINANCIAL_ACCOUNTS_FILE, row.number, reject.get("accountNo", ""), reject["code"], reject["message"]))
    return StepResult(tally, rejects)
