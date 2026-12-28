"""The facade, as the pipeline calls it: the etl caller key, retries on 503 (etl-design section 4)."""

import time
from dataclasses import dataclass

import requests


class FacadeError(Exception):
    """The facade failed in a way a retry did not fix: the run fails. Carries no request content."""


@dataclass(frozen=True)
class Answer:
    status: int
    body: dict


class Facade:
    def __init__(self, url: str, api_key: str, attempts: int = 5, first_backoff: float = 1.0, timeout: float = 120.0):
        self._url = url.rstrip("/")
        self._attempts = attempts
        self._first_backoff = first_backoff
        self._timeout = timeout
        self._session = requests.Session()
        self._session.headers["Authorization"] = f"Bearer {api_key}"

    def put_person(self, customer_id: str, body: dict) -> Answer:
        return self._call("PUT", f"/v1/people/{requests.utils.quote(customer_id, safe='')}", body)

    def post_financial_account_batch(self, batch_id: str, records: list[dict]) -> Answer:
        return self._call("POST", "/v1/financial-accounts:batch", {"batchId": batch_id, "records": records})

    def _call(self, method: str, path: str, body: dict) -> Answer:
        """2xx and 422 are answers; 503, lost connections and timeouts are retried with backoff; the rest
        fail. Error messages name the endpoint and status only, never the URL (it holds a customer ID)."""
        backoff = self._first_backoff
        for attempt in range(1, self._attempts + 1):
            try:
                res = self._session.request(method, self._url + path, json=body, timeout=self._timeout)
            except (requests.ConnectionError, requests.Timeout):
                status = None
            else:
                if res.status_code < 300 or res.status_code == 422:
                    return Answer(res.status_code, res.json())
                status = res.status_code
                if status != 503:
                    raise FacadeError(f"The facade answered {method} {path.split('/')[2]} with HTTP {status}")
            if attempt < self._attempts:
                time.sleep(backoff)
                backoff *= 2
        raise FacadeError(f"The facade was unavailable after {self._attempts} attempts (last: {status or 'no connection'})")
