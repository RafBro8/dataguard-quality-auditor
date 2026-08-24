from __future__ import annotations

import json
from pathlib import Path

from dataguard.engine import run_audit
from dataguard.reporting import to_report_dict, write_reports

ROOT = Path(__file__).resolve().parents[1]


def test_report_dict_contains_summary_and_breakdowns() -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    report = to_report_dict(result)

    assert report["status"] == "FAILED"
    assert report["qualityScore"] == 15.38
    assert report["datasetCount"] == 4
    assert report["rowsChecked"] == 13
    assert report["issueCount"] == 11
    assert report["severityCounts"] == {"CRITICAL": 3, "HIGH": 8}
    assert report["datasetIssueCounts"]["orders"] == 4


def test_write_reports_creates_json_and_html_files(tmp_path: Path) -> None:
    result = run_audit(ROOT / "rules" / "ecommerce.yml")

    json_path, html_path = write_reports(result, tmp_path)

    assert json_path.exists()
    assert html_path.exists()

    report = json.loads(json_path.read_text(encoding="utf-8"))
    html = html_path.read_text(encoding="utf-8")

    assert report["status"] == "FAILED"
    assert report["issueCount"] == 11
    assert "DataGuard Quality Auditor" in html
    assert "Quality score" in html
    assert "CUST-999" in html
