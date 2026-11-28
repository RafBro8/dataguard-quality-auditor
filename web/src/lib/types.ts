/** The engine's severities, worst first. */
export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

/** One problem the engine found. Shape of DataIssue in src/dataguard/engine.py. */
export interface Issue {
  dataset: string;
  rule: string;
  message: string;
  severity: Severity;
  /** The spreadsheet row, counting the header as row 1 (so the first data row is 2). */
  row_number: number | null;
  field: string | null;
  actual_value: string | null;
}

/** The engine's JSON report (to_report_dict in src/dataguard/reporting.py). */
export interface Report {
  generatedAt: string;
  status: "PASSED" | "FAILED";
  qualityScore: number;
  datasetCount: number;
  rowsChecked: number;
  issueCount: number;
  severityCounts: Partial<Record<Severity, number>>;
  datasetIssueCounts: Record<string, number>;
  ruleIssueCounts: Record<string, number>;
  issues: Issue[];
}

export interface Dataset {
  source: string;
  columns: string[];
  /** Data rows only; rows[0] is spreadsheet row 2. */
  rows: string[][];
}

/** Everything one audit run produces. */
export interface AuditOutcome {
  report: Report;
  /** The engine's own HTML report, for download. */
  html: string;
  datasets: Record<string, Dataset>;
  /** How many individual checks the rules describe. */
  checkCount: number;
  durationMs: number;
}
