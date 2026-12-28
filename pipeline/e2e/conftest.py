import subprocess

import pytest


@pytest.fixture(scope="session", autouse=True)
def scheduler_leaves_the_dag_alone():
    """`airflow dags test` runs the DAG in the test's own process, with the test's settings. The
    scheduler in the same container would otherwise pick up tasks of those runs too, without them.
    A paused DAG is left alone by the scheduler; the daily schedule resumes afterwards."""
    subprocess.run(["airflow", "dags", "pause", "daily_extract"], check=True, capture_output=True)
    yield
    subprocess.run(["airflow", "dags", "unpause", "daily_extract"], check=True, capture_output=True)
