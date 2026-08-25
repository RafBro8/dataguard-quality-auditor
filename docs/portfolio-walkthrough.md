# DataGuard Portfolio Walkthrough

This walkthrough is written for recruiters, hiring managers, and freelance clients who want to quickly understand what DataGuard does and why it matters.

## Business Problem

Teams often receive business data from CSV exports, vendor feeds, APIs, admin uploads, or ETL jobs. Bad data can quietly create expensive problems:

- incorrect revenue reports
- duplicate customers or orders
- shipments without tracking numbers
- paid orders without captured payments
- products with invalid prices
- dashboards built on untrusted data

DataGuard turns those risks into automated checks that can run before data is imported, promoted, or trusted by reporting systems.

## Demo Story

The sample ecommerce domain includes:

- customers
- products
- orders
- order items
- payments
- shipments

There are two scenarios:

- `rules/ecommerce.yml` points to intentionally bad data and demonstrates failure reporting.
- `rules/ecommerce-clean.yml` points to clean data and demonstrates a passing quality gate.

## Recommended Review Flow

1. Install the project locally:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

2. Run the automated tests:

```bash
pytest
ruff check .
```

3. Generate a failing audit report:

```bash
dataguard validate --config rules/ecommerce.yml --report-dir reports/latest --allow-issues
```

4. Open the HTML report:

```text
reports/latest/audit-report.html
```

5. Run the clean quality gate:

```bash
dataguard validate --config rules/ecommerce-clean.yml --fail-under 100
```

6. Run the Docker version:

```bash
docker build -t dataguard-quality-auditor .
docker run --rm dataguard-quality-auditor
```

## What The Failing Audit Catches

The failing sample data demonstrates practical data defects:

- duplicate customer IDs
- missing customer email
- invalid status values
- future dates
- negative product and order values
- missing shipment tracking number
- broken customer, order, product, and shipment relationships
- order total mismatch against line items
- shipped or paid orders without captured payment

## Real-World Application

A freelance client could use this pattern when importing vendor product files, reconciling payment/order exports, validating CRM data, checking staging tables before a warehouse load, or running scheduled quality gates before reports are published.

In a production engagement, the rule file would be customized for the client's domain, and the tool could run in CI, Docker, or a scheduled pipeline.

## SDET Skills Demonstrated

- Python CLI automation
- data quality testing
- rule-driven validation design
- cross-dataset relationship testing
- business-rule reconciliation
- report generation
- pytest coverage
- Ruff linting
- GitHub Actions CI
- Docker packaging
