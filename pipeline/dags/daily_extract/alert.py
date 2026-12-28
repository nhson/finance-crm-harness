"""The short message a failed run posts to ALERT_WEBHOOK_URL (etl-design section 5, SA-05)."""

import json
import urllib.request


def alert_text(business_date: str, task: str, reason: str, counts: dict | None) -> str:
    """Date, where it failed, why, and the counts if the run got that far. Never personal data."""
    text = f"Daily Extract {business_date} failed at {task}: {reason}"
    if counts:
        people, accounts = counts["people"], counts["financialAccounts"]
        text += (
            f" (People {people['received']} received, {people['rejected']} rejected;"
            f" Financial Accounts {accounts['received']} received, {accounts['rejected']} rejected)"
        )
    return text


def post_alert(webhook_url: str, text: str) -> None:
    request = urllib.request.Request(
        webhook_url, data=json.dumps({"text": text}).encode(), headers={"Content-Type": "application/json"}
    )
    urllib.request.urlopen(request, timeout=10).close()
