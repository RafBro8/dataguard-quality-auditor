import { describe, it, expect } from "vitest";
import { parseAllowed, tidyField, tidyRules, withKind } from "../ruleEdit";
import { filesTitle, vetFiles } from "../upload";

describe("withKind", () => {
  it("drops the settings that only made sense for the old kind", () => {
    const date = { required: true, type: "date" as const, format: "%m/%d/%Y", not_future: true };
    expect(withKind(date, "decimal")).toEqual({ required: true, type: "decimal" });
    expect(withKind({ type: "decimal", min: 0 }, "text")).toEqual({});
    expect(withKind({ consistent_case: true, trim: true }, "email")).toEqual({ type: "email", trim: true });
  });
});

describe("tidying rules before they run", () => {
  it("keeps only the settings that are switched on", () => {
    expect(tidyField({ required: false, trim: true, allowed_values: [], format: "%Y-%m-%d" })).toEqual({ trim: true });
    expect(tidyField({ required: false })).toBeNull();
    expect(parseAllowed(" Active, Inactive , ,Pending")).toEqual(["Active", "Inactive", "Pending"]);
  });

  it("passes the rules the form doesn't edit through untouched", () => {
    const relationships = [{ field: "customer_id", references: { dataset: "customers", field: "id" } }];
    const tidy = tidyRules({
      datasets: { orders: { source: "orders.csv", primary_key: "", unique_rows: false, relationships, fields: { notes: { trim: false } } } },
      reconciliation_rules: [{ name: "totals" }],
    });
    expect(tidy).toEqual({ datasets: { orders: { source: "orders.csv", relationships } }, reconciliation_rules: [{ name: "totals" }] });
  });
});

describe("rules files in the drop zone", () => {
  const file = (name: string) => new File(["x"], name);

  it("takes one rules file alongside the data, and leaves it out of the title", () => {
    const files = [file("customers.csv"), file("dataguard-rules.yml")];
    expect(vetFiles(files).ok).toBe(true);
    expect(filesTitle(files)).toBe("customers.csv");
  });

  it("asks for the data when only rules arrive, and for one rules file at a time", () => {
    expect(vetFiles([file("rules.yml")])).toEqual({ ok: false, message: expect.stringMatching(/together with the data files/) });
    expect(vetFiles([file("a.csv"), file("a.yml"), file("b.yaml")]).ok).toBe(false);
  });
});
