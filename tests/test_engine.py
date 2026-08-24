from __future__ import annotations

from pathlib import Path

from dataguard.engine import run_audit

ROOT = Path(__file__).resolve().parents[1]


def test_sample_ecommerce_audit_finds_expected_quality_issues() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    assert result.failed
    assert result.dataset_count == 6
    assert result.rows_checked == 20
    assert len(result.issues) == 16


def test_clean_ecommerce_audit_passes_without_quality_issues() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce-clean.yml")

    assert not result.failed
    assert result.status == "PASSED"
    assert result.dataset_count == 6
    assert result.rows_checked == 14
    assert result.quality_score == 100.0
    assert result.issues == []


def test_sample_ecommerce_audit_flags_duplicate_customer_id() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    assert any(
        issue.dataset == "customers"
        and issue.rule == "primary_key_unique"
        and issue.actual_value == "CUST-003"
        for issue in result.issues
    )


def test_sample_ecommerce_audit_flags_broken_order_customer_relationship() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    assert any(
        issue.dataset == "orders"
        and issue.rule == "relationship_exists"
        and issue.actual_value == "CUST-999"
        for issue in result.issues
    )


def test_sample_ecommerce_audit_flags_negative_values() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    assert any(
        issue.dataset == "products"
        and issue.rule == "min_value"
        and issue.actual_value == "-12.50"
        for issue in result.issues
    )


def test_sample_ecommerce_audit_flags_order_total_reconciliation() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    assert any(
        issue.dataset == "orders"
        and issue.rule == "order_total_matches_items"
        and issue.actual_value == "-5.00"
        for issue in result.issues
    )


def test_sample_ecommerce_audit_flags_paid_order_without_captured_payment() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    assert any(
        issue.dataset == "orders"
        and issue.rule == "paid_orders_have_captured_payment"
        and issue.actual_value == "ORD-1002"
        for issue in result.issues
    )
    assert any(
        issue.dataset == "orders"
        and issue.rule == "min_value"
        and issue.actual_value == "-5.00"
        for issue in result.issues
    )
