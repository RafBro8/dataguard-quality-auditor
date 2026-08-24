# DataGuard Quality Auditor

DataGuard is a Python data quality validation tool that catches schema drift, invalid business records, duplicates, broken relationships, and CI-blocking data issues before bad data reaches reports or production systems.

## Portfolio Purpose

This project demonstrates SDET-style validation outside traditional UI/API testing. It treats business data like a testable contract and produces repeatable pass/fail results that can run locally or in CI.

## Stage 1 Scope

Stage 1 introduces the Python foundation:

- CLI command for running validations
- YAML rules file for expected data contracts
- Sample ecommerce datasets
- CSV validation engine
- Checks for required columns, required values, duplicate keys, allowed values, minimum numeric values, future dates, and cross-dataset relationships
- Pytest unit coverage

## Example

Run the sample audit:

```bash
dataguard validate --config rules/ecommerce.yml
```

Expected output:

```text
DataGuard Quality Audit
Status: FAILED
Datasets checked: 4
Rows checked: 10
Issues found: 7
```

The sample data intentionally includes bad records so the first project stage can demonstrate meaningful failures.

## Local Development

Create a virtual environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install the project:

```bash
pip install -e ".[dev]"
```

Run tests:

```bash
pytest
```

Run lint:

```bash
ruff check .
```

Run the CLI:

```bash
dataguard validate --config rules/ecommerce.yml
```

## Planned Stages

| Stage | Focus | Outcome |
| --- | --- | --- |
| 1 | Python foundation | CLI, YAML rules, CSV validation engine, sample data, tests |
| 2 | Reporting | JSON and HTML reports with quality score and issue breakdown |
| 3 | Rule expansion | Cross-field business rules and reconciliation checks |
| 4 | CI quality gate | GitHub Actions workflow and fail-under threshold |
| 5 | Docker packaging | Containerized validation runner |
