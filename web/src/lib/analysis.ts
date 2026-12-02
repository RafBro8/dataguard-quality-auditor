import { humanize, ruleInfo, SEVERITIES } from "./rules";
import type { Issue, Severity } from "./types";

/** "order_items" -> "Order items" */
export const datasetLabel = (name: string): string => humanize(name);

export interface IssueFilters {
  severity: Severity | "ALL";
  dataset: string | "ALL";
  rule: string | "ALL";
  query: string;
}

export const NO_FILTERS: IssueFilters = { severity: "ALL", dataset: "ALL", rule: "ALL", query: "" };

export function filterIssues(issues: Issue[], f: IssueFilters): Issue[] {
  const q = f.query.trim().toLowerCase();
  return issues.filter(
    (i) =>
      (f.severity === "ALL" || i.severity === f.severity) &&
      (f.dataset === "ALL" || i.dataset === f.dataset) &&
      (f.rule === "ALL" || i.rule === f.rule) &&
      (!q ||
        [i.message, i.field, i.actual_value, i.dataset, ruleInfo(i.rule).title, datasetLabel(i.dataset)]
          .filter(Boolean)
          .some((s) => String(s).toLowerCase().includes(q))),
  );
}

/** Worst first, then by file and row, so the list reads top to bottom. */
export function sortIssues(issues: Issue[]): Issue[] {
  const rank = (s: Severity) => SEVERITIES.indexOf(s);
  return [...issues].sort(
    (a, b) =>
      rank(a.severity) - rank(b.severity) ||
      a.dataset.localeCompare(b.dataset) ||
      (a.row_number ?? 0) - (b.row_number ?? 0),
  );
}

/** [key, count] pairs, biggest first. */
export function countBy<T extends string>(issues: Issue[], key: (i: Issue) => T): [T, number][] {
  const counts = new Map<T, number>();
  for (const i of issues) counts.set(key(i), (counts.get(key(i)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const worse = (a: Severity, b: Severity) => (SEVERITIES.indexOf(a) <= SEVERITIES.indexOf(b) ? a : b);

/**
 * Where each issue lands in a file's table: issues with a field mark that
 * cell; issues with only a row (a duplicate row, a missing link) mark the
 * whole row. Keyed by spreadsheet row number.
 */
export interface FileMarks {
  cells: Map<string, Issue[]>; // `${row}:${column}`
  rows: Map<number, Issue[]>;
  /** The worst severity on each row, for the row-number badge. */
  rowSeverity: Map<number, Severity>;
}

export function marksFor(issues: Issue[], dataset: string): FileMarks {
  const marks: FileMarks = { cells: new Map(), rows: new Map(), rowSeverity: new Map() };
  for (const i of issues) {
    if (i.dataset !== dataset || i.row_number == null) continue;
    const r = i.row_number;
    if (i.field) {
      const key = `${r}:${i.field}`;
      marks.cells.set(key, [...(marks.cells.get(key) ?? []), i]);
    } else {
      marks.rows.set(r, [...(marks.rows.get(r) ?? []), i]);
    }
    const prev = marks.rowSeverity.get(r);
    marks.rowSeverity.set(r, prev ? worse(prev, i.severity) : i.severity);
  }
  return marks;
}

/**
 * What the datasets are called in counts: "files" for CSVs, "sheets" for
 * workbook sheets, "tables" for database tables and lists in a JSON file,
 * and the kinds present joined for a mix ("files and sheets"). One
 * workbook with two sheets is two datasets, and calling that "2 files"
 * confused.
 */
export function datasetNoun(datasets: Record<string, { sheet?: string | null; table?: string | null }>): {
  one: string;
  many: string;
  label: string;
} {
  const kinds = new Set(Object.values(datasets).map((d) => (d.sheet ? "sheet" : d.table ? "table" : "file")));
  const order = (["file", "sheet", "table"] as const).filter((k) => kinds.has(k));
  if (order.length <= 1) {
    const one = order[0] ?? "file";
    return { one, many: one + "s", label: one[0].toUpperCase() + one.slice(1) + "s checked" };
  }
  const many = order.map((k) => k + "s");
  const joined = many.slice(0, -1).join(", ") + " and " + many[many.length - 1];
  return { one: order.join(" or "), many: joined, label: joined[0].toUpperCase() + joined.slice(1) };
}

/** What a change to the rules did to the results. */
export interface IssueChange {
  /** Flagged before, not any more. */
  removed: Issue[];
  /** Flagged now, not before. */
  added: Issue[];
  before: number;
  after: number;
}

/**
 * Compares two runs of the same data with different rules. The data hasn't
 * changed, so a problem is "the same problem" when it is the same check on
 * the same cell (or row, or file): message wording is left out of it.
 * Counted, not just matched, so two identical problems on one row stay two.
 */
export function diffIssues(before: Issue[], after: Issue[]): IssueChange {
  const key = (i: Issue) => [i.dataset, i.rule, i.row_number ?? "", i.field ?? "", i.actual_value ?? ""].join("\u0000");
  const left = new Map<string, number>();
  for (const i of after) left.set(key(i), (left.get(key(i)) ?? 0) + 1);
  const removed: Issue[] = [];
  for (const i of before) {
    const n = left.get(key(i)) ?? 0;
    if (n > 0) left.set(key(i), n - 1);
    else removed.push(i);
  }
  const seen = new Map<string, number>();
  for (const i of before) seen.set(key(i), (seen.get(key(i)) ?? 0) + 1);
  const added: Issue[] = [];
  for (const i of after) {
    const n = seen.get(key(i)) ?? 0;
    if (n > 0) seen.set(key(i), n - 1);
    else added.push(i);
  }
  return { removed, added, before: before.length, after: after.length };
}
