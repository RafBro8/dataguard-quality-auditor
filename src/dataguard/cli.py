from __future__ import annotations

import argparse
from pathlib import Path

from dataguard.engine import AuditResult, run_audit
from dataguard.reporting import write_reports


def main() -> int:
    parser = argparse.ArgumentParser(
        prog="dataguard",
        description="Validate business datasets against YAML data quality rules.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    validate_parser = subparsers.add_parser("validate", help="Run a data quality audit.")
    validate_parser.add_argument(
        "--config",
        required=True,
        type=Path,
        help="Path to a DataGuard YAML rules file.",
    )
    validate_parser.add_argument(
        "--report-dir",
        type=Path,
        help="Optional directory where JSON and HTML reports should be written.",
    )

    args = parser.parse_args()

    if args.command == "validate":
        result = run_audit(args.config)
        print_result(result)
        if args.report_dir:
            json_path, html_path = write_reports(result, args.report_dir)
            print()
            print(f"JSON report: {json_path}")
            print(f"HTML report: {html_path}")
        return 1 if result.failed else 0

    parser.error(f"Unknown command: {args.command}")
    return 2


def print_result(result: AuditResult) -> None:
    status = "FAILED" if result.failed else "PASSED"

    print("DataGuard Quality Audit")
    print(f"Status: {status}")
    print(f"Datasets checked: {result.dataset_count}")
    print(f"Rows checked: {result.rows_checked}")
    print(f"Issues found: {len(result.issues)}")
    print(f"Quality score: {result.quality_score:.2f}%")

    if result.issues:
        print()
        print("Issues:")
        for issue in result.issues:
            location = f"{issue.dataset}"
            if issue.row_number is not None:
                location += f" row {issue.row_number}"
            if issue.field:
                location += f" field '{issue.field}'"

            print(f"- [{issue.severity}] {location}: {issue.message}")


if __name__ == "__main__":
    raise SystemExit(main())
