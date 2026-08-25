# DataGuard Portfolio Blurb

## Short Version

DataGuard is a Python data quality auditor that validates ecommerce CSV datasets against YAML-defined business rules, catches bad records before they reach reports or production systems, and generates JSON/HTML audit reports for CI and human review.

## Resume Version

Built DataGuard, a Python CLI data quality validation tool for ecommerce datasets. Implemented YAML-driven schema, field, relationship, cross-field, and reconciliation checks; generated JSON/HTML audit reports; added pytest coverage, Ruff linting, GitHub Actions quality gates, Docker packaging, and passing/failing sample data scenarios.

## Freelance Client Version

DataGuard helps teams catch bad business data before it creates reporting, import, fulfillment, or payment issues. It validates files such as customers, products, orders, payments, shipments, and order items against configurable rules, then produces clear reports that show what failed, where it failed, and why. It can run locally, in Docker, or in CI as an automated data quality gate.

## Interview Walkthrough

1. Start with the problem: bad data can silently break reports, imports, and business workflows.
2. Show the failing ecommerce audit and explain the 16 detected issues.
3. Open the HTML report to show reviewer-friendly evidence.
4. Run the clean audit to show a strict 100% quality gate passing.
5. Point out test coverage, Docker packaging, and GitHub Actions artifact upload.

## Key Technologies

- Python
- pytest
- Ruff
- YAML
- CSV validation
- JSON and HTML reporting
- GitHub Actions
- Docker
