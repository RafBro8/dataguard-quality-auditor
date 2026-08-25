# DataGuard Architecture

DataGuard is intentionally built as a CLI-first validation tool. That shape mirrors how data quality checks are commonly used in CI pipelines, ETL jobs, Docker containers, and scheduled automation.

## Main Flow

```text
YAML rules -> CSV datasets -> validation engine -> audit result -> terminal/JSON/HTML output
```

## Components

| Component | Path | Responsibility |
| --- | --- | --- |
| CLI | `src/dataguard/cli.py` | Parses commands, prints terminal output, controls exit codes |
| Engine | `src/dataguard/engine.py` | Loads datasets and applies validation rules |
| Reporting | `src/dataguard/reporting.py` | Writes JSON and HTML reports |
| Rules | `rules/*.yml` | Defines expected dataset contracts and business rules |
| Sample data | `data/` | Demonstrates failing and passing ecommerce scenarios |
| Tests | `tests/` | Verifies engine, CLI exit codes, and report generation |
| CI | `.github/workflows/dataguard-ci.yml` | Runs tests, lint, quality gates, Docker build, and artifact upload |
| Docker | `Dockerfile` | Packages DataGuard for repeatable container execution |

## Validation Layers

DataGuard checks several classes of data quality rules:

- required columns
- required field values
- duplicate primary keys
- allowed values
- numeric minimums
- date format and future-date validation
- cross-dataset relationship checks
- conditional row rules
- aggregate reconciliation rules
- required matching records across datasets

## Exit Code Strategy

The CLI is designed to work in automation:

- default validation exits `1` when issues exist
- `--allow-issues` exits `0` while still generating reports
- `--fail-under` exits `1` only when quality score is below the threshold

This lets the same tool support local demos, CI reporting, and strict data gates.

## Report Outputs

The JSON report is intended for machines and pipeline integrations.

The HTML report is intended for humans reviewing what failed, where it failed, and why.

Both are generated from the same `AuditResult`, keeping terminal output, JSON, and HTML consistent.
