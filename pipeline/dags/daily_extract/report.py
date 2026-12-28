"""The run's report, rejects file and outcome (etl-design sections 4.6 and 5)."""

import csv
import json
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .files import CUSTOMERS_FILE, FINANCIAL_ACCOUNTS_FILE

REJECT_THRESHOLD = 0.05
RESULTS = ("created", "updated", "unchanged")
COUNTS = ("received", *RESULTS, "rejected")
PEOPLE_MATCHES = ("externalId", "existing", "new", "ambiguous")


@dataclass(frozen=True)
class Reject:
    """A row that did not load. Never a phone, national ID, name or amount: only the key and why."""

    file: str
    row: int
    key: str
    code: str
    message: str


@dataclass
class Tally:
    received: int = 0
    created: int = 0
    updated: int = 0
    unchanged: int = 0
    rejected: int = 0
    matches: dict[str, int] = field(default_factory=dict)

    def count(self, result: str, match: str | None = None) -> None:
        if result not in RESULTS:
            raise ValueError(f"Unknown result from the facade: {result!r}")
        self.received += 1
        setattr(self, result, getattr(self, result) + 1)
        if match is not None:
            self.matches[match] = self.matches.get(match, 0) + 1

    def reject(self) -> None:
        self.received += 1
        self.rejected += 1

    def add_batch(self, response: dict) -> None:
        for name in COUNTS:
            setattr(self, name, getattr(self, name) + int(response[name]))

    def as_dict(self, with_matches: bool = False) -> dict:
        counts = {name: getattr(self, name) for name in COUNTS}
        if with_matches:
            counts["matches"] = {match: self.matches.get(match, 0) for match in PEOPLE_MATCHES}
        return counts


@dataclass
class StepResult:
    """What one load step hands to the report: its counts and rejects. Kept in a file in the day's
    output folder, never in Airflow's metadata or logs, since rejects carry customer IDs and
    account numbers."""

    tally: Tally
    rejects: list[Reject]

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"tally": asdict(self.tally), "rejects": [asdict(r) for r in self.rejects]}))

    @classmethod
    def read(cls, path: Path) -> "StepResult | None":
        if not path.is_file():
            return None
        data = json.loads(path.read_text())
        return cls(Tally(**data["tally"]), [Reject(**r) for r in data["rejects"]])


def too_many_rejects(rows: int, rejected: int, threshold: float = REJECT_THRESHOLD) -> bool:
    """More than 5% of all rows rejected signals a problem upstream: the run fails."""
    return rows > 0 and rejected / rows > threshold


def build_report(*, business_date: str, started_at: str, finished_at: str, people: Tally, accounts: Tally, outcome: str) -> dict:
    return {
        "businessDate": business_date,
        "startedAt": started_at,
        "finishedAt": finished_at,
        "outcome": outcome,
        "people": people.as_dict(with_matches=True),
        "financialAccounts": accounts.as_dict(),
    }


def write_outputs(folder: Path, report: dict, rejects: list[Reject]) -> None:
    """report.json and rejects.csv, customers' rejects first, each file in row order."""
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    order = {CUSTOMERS_FILE: 0, FINANCIAL_ACCOUNTS_FILE: 1}
    with open(folder / "rejects.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["file", "row", "key", "code", "message"])
        for r in sorted(rejects, key=lambda r: (order.get(r.file, 2), r.row)):
            writer.writerow([r.file, r.row, r.key, r.code, r.message])
