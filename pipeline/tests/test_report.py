"""The run's report, rejects file and outcome (etl-design sections 4.6 and 5)."""

import csv
import json

import pytest

from daily_extract.report import Reject, StepResult, Tally, build_report, too_many_rejects, write_outputs


def test_tally_counts_each_result_and_people_matches():
    people = Tally()
    for result, match in [("created", "new"), ("updated", "existing"), ("unchanged", "externalId"), ("created", "ambiguous")]:
        people.count(result, match)
    people.reject()

    assert people.as_dict(with_matches=True) == {
        "received": 5,
        "created": 2,
        "updated": 1,
        "unchanged": 1,
        "rejected": 1,
        "matches": {"externalId": 1, "existing": 1, "new": 1, "ambiguous": 1},
    }


def test_tally_refuses_a_result_it_does_not_know():
    with pytest.raises(ValueError, match="Unknown result"):
        Tally().count("deleted")


def test_report_always_shows_the_people_matches_even_when_none_loaded():
    report = build_report(business_date="d", started_at="s", finished_at="f", people=Tally(), accounts=Tally(), outcome="failed")

    assert report["people"]["matches"] == {"externalId": 0, "existing": 0, "new": 0, "ambiguous": 0}
    assert "matches" not in report["financialAccounts"]


def test_a_step_result_survives_its_file(tmp_path):
    tally = Tally()
    tally.count("created", "new")
    tally.reject()
    result = StepResult(tally, [Reject("customers.csv", 2, "CIF-2", "VALIDATION_FAILED", "phone is not valid")])

    result.save(tmp_path / "steps" / "people.json")

    assert StepResult.read(tmp_path / "steps" / "people.json") == result
    assert StepResult.read(tmp_path / "missing.json") is None


def test_tally_adds_a_batch_response():
    accounts = Tally()

    accounts.add_batch({"received": 4, "created": 1, "updated": 1, "unchanged": 1, "rejected": 1})

    assert accounts.as_dict() == {"received": 4, "created": 1, "updated": 1, "unchanged": 1, "rejected": 1}


class TestTooManyRejects:
    def test_allows_up_to_five_percent(self):
        assert not too_many_rejects(rows=100, rejected=5)

    def test_fails_above_five_percent(self):
        assert too_many_rejects(rows=100, rejected=6)

    def test_an_empty_extract_has_no_rejects_to_count(self):
        assert not too_many_rejects(rows=0, rejected=0)


def test_writes_the_report_and_a_rejects_file_without_personal_data(tmp_path):
    rejects = [
        Reject("accounts.csv", 7, "LN-9", "PERSON_NOT_RESOLVED", "No Person has this holderExternalId; send the Person first"),
        Reject("customers.csv", 2, "CIF-2", "VALIDATION_FAILED", "phone is not a valid Vietnamese number"),
    ]
    report = build_report(
        business_date="2026-12-03",
        started_at="2026-12-04T05:00:00+07:00",
        finished_at="2026-12-04T05:03:10+07:00",
        people=Tally(),
        accounts=Tally(),
        outcome="succeeded",
    )

    write_outputs(tmp_path, report, rejects)

    assert json.loads((tmp_path / "report.json").read_text())["businessDate"] == "2026-12-03"
    with open(tmp_path / "rejects.csv", newline="", encoding="utf-8") as f:
        rows = list(csv.reader(f))
    assert rows == [
        ["file", "row", "key", "code", "message"],
        ["customers.csv", "2", "CIF-2", "VALIDATION_FAILED", "phone is not a valid Vietnamese number"],
        ["accounts.csv", "7", "LN-9", "PERSON_NOT_RESOLVED", "No Person has this holderExternalId; send the Person first"],
    ]
