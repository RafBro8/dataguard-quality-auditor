import type { DatasetRules, FieldRules, RulesConfig } from "./types";

/** What a column holds, as the form offers it. "text" means no type check. */
export type Kind = "text" | "decimal" | "date" | "email";

export const KINDS: { value: Kind; label: string }[] = [
  { value: "text", label: "Any text" },
  { value: "decimal", label: "Number" },
  { value: "date", label: "Date" },
  { value: "email", label: "Email" },
];

export const DATE_FORMATS: { value: string; label: string }[] = [
  { value: "%Y-%m-%d", label: "2026-03-31" },
  { value: "%m/%d/%Y", label: "03/31/2026" },
  { value: "%d/%m/%Y", label: "31/03/2026" },
  { value: "%d.%m.%Y", label: "31.03.2026" },
];

export const kindOf = (f: FieldRules | undefined): Kind => f?.type ?? "text";

/**
 * A field after changing what it holds. Settings that only mean something
 * for the old kind go, so a column switched from date to number doesn't
 * keep a date format the engine would reject.
 */
export function withKind(f: FieldRules, kind: Kind): FieldRules {
  const next: FieldRules = { ...f };
  delete next.type;
  if (kind !== "text") next.type = kind;
  if (kind !== "date") {
    delete next.format;
    delete next.not_future;
  }
  if (kind !== "decimal") delete next.min;
  if (kind !== "text") delete next.consistent_case;
  return next;
}

/** "Active, Inactive , ,Pending" -> ["Active", "Inactive", "Pending"] */
export function parseAllowed(text: string): string[] {
  return text
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

/** A field with the switched-off settings removed, or null if nothing is left. */
export function tidyField(f: FieldRules): FieldRules | null {
  const out: FieldRules = {};
  for (const [key, value] of Object.entries(f) as [keyof FieldRules, unknown][]) {
    if (value === false || value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    (out as Record<string, unknown>)[key] = value;
  }
  if (out.format === "%Y-%m-%d") delete out.format; // the engine's default
  return Object.keys(out).length ? out : null;
}

/**
 * The rules as the engine should receive them: switched-off settings and
 * empty columns dropped, everything the form doesn't edit (relationships,
 * row rules, reconciliation) passed through untouched.
 */
export function tidyRules(rules: RulesConfig): RulesConfig {
  const datasets: RulesConfig["datasets"] = {};
  for (const [name, d] of Object.entries(rules.datasets)) {
    const fields: Record<string, FieldRules> = {};
    for (const [column, f] of Object.entries(d.fields ?? {})) {
      const tidy = tidyField(f);
      if (tidy) fields[column] = tidy;
    }
    const next: DatasetRules = { ...d, fields };
    if (!next.primary_key) delete next.primary_key;
    if (!next.unique_rows) delete next.unique_rows;
    if (!Object.keys(fields).length) delete next.fields;
    datasets[name] = next;
  }
  return { ...rules, datasets };
}

/** A deep copy, so editing the form never changes the rules that last ran. */
export const cloneRules = (rules: RulesConfig): RulesConfig => JSON.parse(JSON.stringify(rules)) as RulesConfig;
