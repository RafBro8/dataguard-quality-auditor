from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from operator import mul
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
        issues.extend(validate_row_rules(dataset, dataset_config))

    for dataset_name, dataset_config in datasets_config.items():
        issues.extend(validate_relationships(loaded[dataset_name], dataset_config, loaded))

    issues.extend(validate_reconciliation_rules(config.get("reconciliation_rules", []), loaded))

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


def validate_row_rules(dataset: LoadedDataset, dataset_config: dict[str, Any]) -> list[DataIssue]:
    issues: list[DataIssue] = []

    for rule in dataset_config.get("row_rules", []):
        for row_number, row in enumerate(dataset.rows, start=2):
            if not row_matches_condition(row, rule.get("when", {})):
                continue

            field = rule["field"]
            actual = row.get(field, "").strip()

            if (
                "must_equal" in rule
                and decimal_or_text(actual) != decimal_or_text(rule["must_equal"])
            ):
                issues.append(
                    DataIssue(
                        dataset=dataset.name,
                        rule=rule["name"],
                        row_number=row_number,
                        field=field,
                        actual_value=actual,
                        message=(
                            f"Field '{field}' must equal {rule['must_equal']} "
                            f"when rule '{rule['name']}' applies."
                        ),
                    )
                )

    return issues


def validate_reconciliation_rules(
    rules: list[dict[str, Any]],
    loaded: dict[str, LoadedDataset],
) -> list[DataIssue]:
    issues: list[DataIssue] = []

    for rule in rules:
        if "equals_sum" in rule:
            issues.extend(validate_sum_reconciliation(rule, loaded))

        if "requires_match" in rule:
            issues.extend(validate_required_match(rule, loaded))

    return issues


def validate_sum_reconciliation(
    rule: dict[str, Any],
    loaded: dict[str, LoadedDataset],
) -> list[DataIssue]:
    source_dataset = loaded[rule["dataset"]]
    target_config = rule["equals_sum"]
    target_dataset = loaded[target_config["dataset"]]
    expected_totals = calculate_grouped_expression_sum(
        target_dataset,
        target_config["key"],
        target_config["expression"],
    )
    issues: list[DataIssue] = []

    for row_number, row in enumerate(source_dataset.rows, start=2):
        key_value = row.get(rule["key"], "").strip()
        actual = parse_decimal(row.get(rule["field"], "").strip())
        expected = expected_totals.get(key_value, Decimal("0"))

        if actual is None:
            continue

        if actual != expected:
            issues.append(
                DataIssue(
                    dataset=source_dataset.name,
                    rule=rule["name"],
                    row_number=row_number,
                    field=rule["field"],
                    actual_value=str(actual),
                    message=(
                        f"Expected {rule['field']} to equal {expected} based on "
                        f"{target_dataset.name}.{target_config['expression']}."
                    ),
                    severity="CRITICAL",
                )
            )

    return issues


def validate_required_match(
    rule: dict[str, Any],
    loaded: dict[str, LoadedDataset],
) -> list[DataIssue]:
    source_dataset = loaded[rule["dataset"]]
    match_config = rule["requires_match"]
    match_dataset = loaded[match_config["dataset"]]
    matching_keys = {
        row.get(match_config["key"], "").strip()
        for row in match_dataset.rows
        if row.get(match_config["field"], "").strip() == str(match_config["equals"])
    }
    issues: list[DataIssue] = []

    for row_number, row in enumerate(source_dataset.rows, start=2):
        if not row_matches_condition(row, rule.get("when", {})):
            continue

        key_value = row.get(rule["key"], "").strip()
        if key_value not in matching_keys:
            issues.append(
                DataIssue(
                    dataset=source_dataset.name,
                    rule=rule["name"],
                    row_number=row_number,
                    field=rule["key"],
                    actual_value=key_value,
                    message=(
                        f"Expected matching {match_dataset.name} record with "
                        f"{match_config['field']}={match_config['equals']}."
                    ),
                    severity="CRITICAL",
                )
            )

    return issues


def calculate_grouped_expression_sum(
    dataset: LoadedDataset,
    key_field: str,
    expression: str,
) -> dict[str, Decimal]:
    if expression != "quantity * unit_price":
        raise ValueError(f"Unsupported reconciliation expression: {expression}")

    totals: dict[str, Decimal] = {}
    for row in dataset.rows:
        key = row.get(key_field, "").strip()
        quantity = parse_decimal(row.get("quantity", "").strip())
        unit_price = parse_decimal(row.get("unit_price", "").strip())
        if not key or quantity is None or unit_price is None:
            continue

        totals[key] = totals.get(key, Decimal("0")) + mul(quantity, unit_price)

    return totals


def row_matches_condition(row: dict[str, str], condition: dict[str, Any]) -> bool:
    if not condition:
        return True

    value = row.get(condition["field"], "").strip()
    if "equals" in condition:
        return value == str(condition["equals"])

    if "in" in condition:
        return value in {str(item) for item in condition["in"]}

    raise ValueError(f"Unsupported row condition: {condition}")


def decimal_or_text(value: object) -> Decimal | str:
    parsed = parse_decimal(str(value))
    return parsed if parsed is not None else str(value)


def parse_decimal(value: str) -> Decimal | None:
    try:
        return Decimal(value)
    except InvalidOperation:
        return None
