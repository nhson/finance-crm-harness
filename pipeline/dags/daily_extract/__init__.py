"""The Daily Extract pipeline's steps (docs/specs/etl-design.md, ADR 0008).

Everything here except `facade.py` and `load.py` is pure and covered by pytest; the DAG in
`dags/daily_extract_dag.py` only wires the steps together.
"""
