# DataGuard Quality Auditor

[![DataGuard CI](https://github.com/RafBro8/dataguard-quality-auditor/actions/workflows/dataguard-ci.yml/badge.svg)](https://github.com/RafBro8/dataguard-quality-auditor/actions/workflows/dataguard-ci.yml)
![Python](https://img.shields.io/badge/python-3.12%2B-3776AB)
![pytest](https://img.shields.io/badge/tests-pytest-0A7B83)
![Docker](https://img.shields.io/badge/docker-ready-2496ED)
![Quality Gate](https://img.shields.io/badge/data_quality-gated-14636D)

DataGuard is a Python data quality validation tool that catches schema drift, invalid business records, duplicates, broken relationships, and CI-blocking data issues before bad data reaches reports or production systems.

![DataGuard HTML audit report screenshot](docs/images/failing-audit-report.png)

## Quick Demo

1. Install locally:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

2. Run tests and lint:

```bash
pytest
ruff check .
```

3. Run the intentionally failing audit and generate reviewable reports:

```bash
dataguard validate --config rules/ecommerce.yml --report-dir reports/latest --allow-issues
```

4. Run the clean audit that passes a strict quality gate:

```bash
dataguard validate --config rules/ecommerce-clean.yml --fail-under 100
```

5. Open the generated HTML report:

```text
reports/latest/audit-report.html
```

Or review committed sample reports without running the tool:

- [Sample HTML audit report](docs/sample-reports/failing-audit-report.html)
- [Sample JSON audit report](docs/sample-reports/failing-audit-report.json)

## What This Proves

- Python automation for data quality and SDET workflows
- YAML-driven validation rules that behave like automated data tests
- Business-rule checks across customers, products, orders, payments, shipments, and order items
- JSON and HTML reports for both pipeline automation and human review
- CI quality gates that can block bad data before import, reporting, or release
- Docker packaging for repeatable execution in client environments

## Portfolio Purpose

This project demonstrates SDET-style validation outside traditional UI/API testing. It treats business data like a testable contract and produces repeatable pass/fail results that can run locally or in CI.

## Stage 9 Scope

Stage 9 adds final portfolio presentation polish:

- CLI command for running validations
- YAML rules file for expected data contracts
- Sample ecommerce datasets
- CSV validation engine
- Checks for required columns, required values, duplicate keys, allowed values, minimum numeric values, future dates, and cross-dataset relationships
- Pytest unit coverage
- JSON report output for automation and CI consumers
- HTML report output for human review
- Quality score and issue breakdown by severity, dataset, and rule
- Cross-field rules for conditional business expectations
- Reconciliation rules that compare order totals against item totals
- Payment consistency checks for paid or shipped orders
- Configurable `--fail-under` quality threshold
- `--allow-issues` mode for generating demo reports without failing the command
- GitHub Actions workflow for tests, lint, reports, and data quality gate enforcement
- Dockerfile for running audits without local Python setup
- Docker smoke test in CI
- Intentionally failing ecommerce data scenario for audit/report demos
- Clean ecommerce data scenario that passes with a 100% quality score
- CI validation for both failing demo data and clean trusted data
- Portfolio walkthrough for recruiters, employers, and freelance clients
- Architecture notes explaining how the validation flow is structured
- README badges for CI, Python, pytest, Docker, and data quality gate positioning
- Committed sample JSON and HTML audit reports for quick reviewer inspection
- HTML report screenshot embedded in the README
- Reusable portfolio blurb for GitHub profile, resume, Contra, and interviews

## Documentation

- [Portfolio blurb](docs/portfolio-blurb.md)
- [Portfolio walkthrough](docs/portfolio-walkthrough.md)
- [Architecture notes](docs/architecture.md)
- [Sample HTML audit report](docs/sample-reports/failing-audit-report.html)
- [Sample JSON audit report](docs/sample-reports/failing-audit-report.json)

## Example

Run the sample audit:

```bash
dataguard validate --config rules/ecommerce.yml
```

Expected output:

```text
DataGuard Quality Audit
Status: FAILED
Datasets checked: 6
Rows checked: 20
Issues found: 16
Quality score: 20.00%
```

The sample data intentionally includes bad records so the first project stage can demonstrate meaningful failures.

Run the clean sample audit:

```bash
dataguard validate --config rules/ecommerce-clean.yml --fail-under 100
```

Expected output:

```text
DataGuard Quality Audit
Status: PASSED
Datasets checked: 6
Rows checked: 14
Issues found: 0
Quality score: 100.00%
```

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

Generate reports:

```bash
dataguard validate --config rules/ecommerce.yml --report-dir reports/latest
```

The command writes:

```text
reports/latest/audit-report.json
reports/latest/audit-report.html
```

Run a CI-style quality gate:

```bash
dataguard validate --config rules/ecommerce.yml --fail-under 20
```

Generate reports without failing the shell on intentional demo issues:

```bash
dataguard validate --config rules/ecommerce.yml --report-dir reports/latest --allow-issues
```

## Docker

Build the image:

```bash
docker build -t dataguard-quality-auditor .
```

Run the default audit and generate reports inside the container:

```bash
docker run --rm dataguard-quality-auditor
```

Generate reports into the local `reports/docker` folder:

```bash
mkdir -p reports/docker

docker run --rm \
  -v "$PWD/reports/docker:/app/reports/docker" \
  dataguard-quality-auditor \
  validate --config rules/ecommerce.yml --report-dir reports/docker --allow-issues
```

Run a containerized quality gate:

```bash
docker run --rm dataguard-quality-auditor validate --config rules/ecommerce.yml --fail-under 20
```

## Continuous Integration

GitHub Actions validates the project on pushes and pull requests to `main`.

The CI workflow runs:

- `pip install -e ".[dev]"`
- `pytest`
- `ruff check .`
- `dataguard validate --config rules/ecommerce.yml --report-dir reports/latest --allow-issues`
- `dataguard validate --config rules/ecommerce.yml --fail-under 20`
- `dataguard validate --config rules/ecommerce-clean.yml --fail-under 100`
- `docker build -t dataguard-quality-auditor .`
- container smoke test with report generation

The sample data intentionally contains quality issues, but the threshold is set to the current sample score so CI stays green while still demonstrating how a stricter threshold would block a pipeline. The generated JSON and HTML reports are uploaded as workflow artifacts.

## Planned Stages

| Stage | Focus | Outcome |
| --- | --- | --- |
| 1 | Python foundation | CLI, YAML rules, CSV validation engine, sample data, tests |
| 2 | Reporting | JSON and HTML reports with quality score and issue breakdown |
| 3 | Rule expansion | Cross-field business rules and reconciliation checks |
| 4 | CI quality gate | GitHub Actions workflow and fail-under threshold |
| 5 | Docker packaging | Containerized validation runner |
| 6 | Portfolio scenarios | Passing and failing ecommerce audit scenarios |
| 7 | Portfolio polish | Demo walkthrough, architecture notes, and review guidance |
| 8 | Presentation polish | README badges and committed sample audit reports |
| 9 | Final polish | Report screenshot, reusable portfolio blurb, and README demo cleanup |
