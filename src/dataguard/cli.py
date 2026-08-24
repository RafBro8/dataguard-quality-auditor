from __future__ import annotations

import argparse
from pathlib import Path

from dataguard.engine import AuditResult, run_audit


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

    args = parser.parse_args()

    if args.command == "validate":
        result = run_audit(args.config)
        print_result(result)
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
