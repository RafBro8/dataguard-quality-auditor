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
  /** The sheet, for a dataset read from an Excel workbook. */
  sheet?: string;
  /** The table, for a dataset read from a SQLite database or one list in a JSON file. */
  table?: string;
  /** How the file was read, e.g. "semicolon-separated, Windows-1252". */
  readAs: string;
  columns: string[];
  /** Data rows only; rows[0] is spreadsheet row 2. */
  rows: string[][];
}

/** One field's rules, as a rules file (or the engine's suggestions) holds them. */
export interface FieldRules {
  required?: boolean;
  type?: "decimal" | "date" | "email";
  /** strptime format for a date, e.g. "%m/%d/%Y". */
  format?: string;
  min?: number;
  not_future?: boolean;
  allowed_values?: string[];
  trim?: boolean;
  consistent_case?: boolean;
}

export interface DatasetRules {
  source: string;
  sheet?: string;
  table?: string;
  primary_key?: string;
  unique_rows?: boolean;
  fields?: Record<string, FieldRules>;
  /** Kept as written; the form editor doesn't touch these. */
  required_columns?: string[];
  relationships?: unknown[];
  row_rules?: unknown[];
}

/** A rules config: what the engine checked. */
export interface RulesConfig {
  datasets: Record<string, DatasetRules>;
  reconciliation_rules?: unknown[];
}

/** Everything one audit run produces. */
export interface AuditOutcome {
  report: Report;
  /** The engine's own HTML report, for download. */
  html: string;
  datasets: Record<string, Dataset>;
  /** How many individual checks the rules describe. */
  checkCount: number;
  /** For a visitor's own files: the rules that ran, and as a YAML file. */
  rules?: RulesConfig;
  rulesYaml?: string;
  /** Where those rules came from. */
  rulesOrigin?: "suggested" | "custom" | "file" | "sample" | "sample-edited";
  durationMs: number;
}
