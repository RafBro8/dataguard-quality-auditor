import { OPERATORS, parseCalculation } from "./ruleEdit";
import type { DatasetRules } from "./types";

/** "%m/%d/%Y" -> "MM/DD/YYYY", as the engine's messages say it. */
const DATE_LABELS: Record<string, string> = {
  "%Y-%m-%d": "YYYY-MM-DD",
  "%m/%d/%Y": "MM/DD/YYYY",
  "%d/%m/%Y": "DD/MM/YYYY",
  "%d.%m.%Y": "DD.MM.YYYY",
};

/**
 * What the engine checked in one file, as sentences a person can read.
 *
 * For a visitor's own file the checks are chosen from the data itself, so
 * saying exactly what was looked for is the honest part: a pass means
 * "none of these problems", not "this file is perfect".
 */
export function describeChecks(rules: DatasetRules): string[] {
  const lines: string[] = ["Every row has as many values as there are columns, and every column has a name."];
  if (rules.unique_rows) lines.push("No row is an exact copy of another.");
  if (rules.primary_key) lines.push(`Every ${rules.primary_key} is filled in and appears only once.`);
  if (rules.required_columns?.length) lines.push(`The file has the columns ${joinAnd(rules.required_columns)}.`);

  const fields = Object.entries(rules.fields ?? {});
  for (const [name, f] of fields) {
    const parts: string[] = [];
    if (f.type === "email") parts.push("looks like an email address");
    if (f.type === "date") {
      parts.push(`is a date written as ${DATE_LABELS[f.format ?? "%Y-%m-%d"] ?? f.format}`);
      if (f.not_future) parts.push("is not in the future");
    }
    if (f.type === "decimal") {
      parts.push(f.min === 0 ? "is a number, and not negative" : f.min !== undefined ? `is a number of at least ${f.min}` : "is a number");
    }
    if (f.allowed_values?.length) parts.push(`is one of ${f.allowed_values.join(", ")}`);
    if (f.consistent_case) parts.push("is spelled the same way each time");

    if (f.required && parts.length) lines.push(`${name} is filled in, and ${joinAnd(parts)}.`);
    else if (f.required) lines.push(`${name} is filled in on every row.`);
    else if (parts.length) lines.push(`${name} ${joinAnd(parts)}, where filled in.`);
  }

  for (const r of rules.relationships ?? []) {
    lines.push(`Every ${r.field} points to a real row in ${r.references.dataset} (by ${r.references.field}).`);
  }
  for (const r of rules.row_rules ?? []) {
    const calc = typeof r.calculation === "string" ? parseCalculation(r.calculation) : null;
    if (calc) {
      const symbol = OPERATORS.find((o) => o.value === calc.op)?.label ?? calc.op;
      const when = r.when?.equals !== undefined ? `, on rows where ${r.when.field} is ${r.when.equals}` : "";
      lines.push(`${r.field} equals ${calc.left} ${symbol} ${calc.right}, to the cent${when}.`);
    } else {
      lines.push(`Business rule: ${r.name.replace(/[_-]+/g, " ")}.`);
    }
  }

  if (fields.some(([, f]) => f.trim)) lines.push("No value has stray spaces before or after it.");
  return lines;
}

function joinAnd(parts: string[]): string {
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
