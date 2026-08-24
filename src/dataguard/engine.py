from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

import yaml


@dataclass(frozen=True)
class DataIssue:
    dataset: str
    rule: str
    message: str
    severity: str = "HIGH"
    row_number: int | None = None
    field: str | None = None
    actual_value: str | None = None


@dataclass(frozen=True)
class AuditResult:
    dataset_count: int
    rows_checked: int
    issues: list[DataIssue]

    @property
    def failed(self) -> bool:
        return bool(self.issues)

    @property
    def quality_score(self) -> float:
        if self.rows_checked == 0:
            return 100.0

        score = 100 - ((len(self.issues) / self.rows_checked) * 100)
        return max(round(score, 2), 0.0)

    @property
    def status(self) -> str:
        return "FAILED" if self.failed else "PASSED"


@dataclass(frozen=True)
class LoadedDataset:
    name: str
    rows: list[dict[str, str]]


def run_audit(config_path: Path) -> AuditResult:
    config = load_config(config_path)
    base_dir = (
        config_path.parent.parent
        if config_path.parent.name == "rules"
        else config_path.parent
    )
    datasets_config = config.get("datasets", {})

    loaded = {
        name: load_dataset(name, base_dir / dataset_config["source"])
        for name, dataset_config in datasets_config.items()
    }

    issues: list[DataIssue] = []

    for dataset_name, dataset_config in datasets_config.items():
        dataset = loaded[dataset_name]
        issues.extend(validate_required_columns(dataset, dataset_config))
        issues.extend(validate_primary_key(dataset, dataset_config))
        issues.extend(validate_fields(dataset, dataset_config))

    for dataset_name, dataset_config in datasets_config.items():
        issues.extend(validate_relationships(loaded[dataset_name], dataset_config, loaded))

    return AuditResult(
        dataset_count=len(loaded),
        rows_checked=sum(len(dataset.rows) for dataset in loaded.values()),
        issues=issues,
    )


def load_config(config_path: Path) -> dict[str, Any]:
    with config_path.open(encoding="utf-8") as file:
        return yaml.safe_load(file) or {}


def load_dataset(name: str, source_path: Path) -> LoadedDataset:
    with source_path.open(newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)
        return LoadedDataset(name=name, rows=list(reader))


def validate_required_columns(
    dataset: LoadedDataset,
    dataset_config: dict[str, Any],
) -> list[DataIssue]:
    if not dataset.rows:
        return []

    actual_columns = set(dataset.rows[0].keys())
    issues = []

    for column in dataset_config.get("required_columns", []):
        if column not in actual_columns:
            issues.append(
                DataIssue(
                    dataset=dataset.name,
                    rule="required_column",
                    field=column,
                    message=f"Required column '{column}' is missing.",
                    severity="CRITICAL",
                )
            )

    return issues


def validate_primary_key(dataset: LoadedDataset, dataset_config: dict[str, Any]) -> list[DataIssue]:
    primary_key = dataset_config.get("primary_key")
    if not primary_key:
        return []

    issues: list[DataIssue] = []
    seen: dict[str, int] = {}

    for row_number, row in enumerate(dataset.rows, start=2):
        value = row.get(primary_key, "").strip()
        if not value:
            issues.append(
                DataIssue(
                    dataset=dataset.name,
                    rule="primary_key_required",
                    row_number=row_number,
                    field=primary_key,
                    message=f"Primary key '{primary_key}' is required.",
                    severity="CRITICAL",
                )
            )
            continue

        if value in seen:
            issues.append(
                DataIssue(
                    dataset=dataset.name,
                    rule="primary_key_unique",
                    row_number=row_number,
                    field=primary_key,
                    actual_value=value,
                    message=(
                        f"Duplicate primary key '{value}' also appears on row {seen[value]}."
                    ),
                    severity="CRITICAL",
                )
            )
        else:
            seen[value] = row_number

    return issues


def validate_fields(dataset: LoadedDataset, dataset_config: dict[str, Any]) -> list[DataIssue]:
    issues: list[DataIssue] = []

    for field, rules in dataset_config.get("fields", {}).items():
        for row_number, row in enumerate(dataset.rows, start=2):
            value = row.get(field, "").strip()

            if rules.get("required") and not value:
                issues.append(
                    DataIssue(
                        dataset=dataset.name,
                        rule="required_value",
                        row_number=row_number,
                        field=field,
                        message=f"Field '{field}' is required.",
                    )
                )
                continue

            if not value:
                continue

            if allowed_values := rules.get("allowed_values"):
                allowed = {str(allowed_value) for allowed_value in allowed_values}
                if value not in allowed:
                    issues.append(
                        DataIssue(
                            dataset=dataset.name,
                            rule="allowed_values",
                            row_number=row_number,
                            field=field,
                            actual_value=value,
                            message=(
                                f"Value '{value}' is not allowed. Expected one of: "
                                f"{', '.join(sorted(allowed))}."
                            ),
                        )
                    )

            if rules.get("type") == "decimal":
                issues.extend(validate_decimal(dataset.name, row_number, field, value, rules))

            if rules.get("type") == "date":
                issues.extend(validate_date(dataset.name, row_number, field, value, rules))

    return issues


def validate_decimal(
    dataset_name: str,
    row_number: int,
    field: str,
    value: str,
    rules: dict[str, Any],
) -> list[DataIssue]:
    try:
        decimal_value = Decimal(value)
    except InvalidOperation:
        return [
            DataIssue(
                dataset=dataset_name,
                rule="decimal_type",
                row_number=row_number,
                field=field,
                actual_value=value,
                message=f"Value '{value}' must be a decimal number.",
            )
        ]

    if "min" in rules and decimal_value < Decimal(str(rules["min"])):
        return [
            DataIssue(
                dataset=dataset_name,
                rule="min_value",
                row_number=row_number,
                field=field,
                actual_value=value,
                message=f"Value '{value}' must be greater than or equal to {rules['min']}.",
            )
        ]

    return []


def validate_date(
    dataset_name: str,
    row_number: int,
    field: str,
    value: str,
    rules: dict[str, Any],
) -> list[DataIssue]:
    try:
        parsed_date = datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        return [
            DataIssue(
                dataset=dataset_name,
                rule="date_type",
                row_number=row_number,
                field=field,
                actual_value=value,
                message=f"Value '{value}' must use YYYY-MM-DD date format.",
            )
        ]

    if rules.get("not_future") and parsed_date > date.today():
        return [
            DataIssue(
                dataset=dataset_name,
                rule="not_future",
                row_number=row_number,
                field=field,
                actual_value=value,
                message=f"Date '{value}' cannot be in the future.",
            )
        ]

    return []


def validate_relationships(
    dataset: LoadedDataset,
    dataset_config: dict[str, Any],
    loaded: dict[str, LoadedDataset],
) -> list[DataIssue]:
    issues: list[DataIssue] = []

    for relationship in dataset_config.get("relationships", []):
        field = relationship["field"]
        reference = relationship["references"]
        reference_dataset = loaded[reference["dataset"]]
        reference_field = reference["field"]
        reference_values = {
            row.get(reference_field, "").strip()
            for row in reference_dataset.rows
            if row.get(reference_field, "").strip()
        }

        for row_number, row in enumerate(dataset.rows, start=2):
            value = row.get(field, "").strip()
            if value and value not in reference_values:
                issues.append(
                    DataIssue(
                        dataset=dataset.name,
                        rule="relationship_exists",
                        row_number=row_number,
                        field=field,
                        actual_value=value,
                        message=(
                            f"Value '{value}' does not exist in "
                            f"{reference_dataset.name}.{reference_field}."
                        ),
                        severity="CRITICAL",
                    )
                )

    return issues
