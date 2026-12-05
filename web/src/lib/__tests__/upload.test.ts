import { describe, it, expect } from "vitest";
import { describeChecks } from "../checks";
import { filesTitle, MAX_TOTAL_BYTES, vetFiles } from "../upload";

const file = (name: string, size = 10) => new File(["x".repeat(size)], name);

describe("vetFiles", () => {
  it("takes CSV, tab-separated and Excel files", () => {
    const files = [file("a.csv"), file("b.TSV"), file("c.xlsx"), file("d.xlsm"), file("e.txt")];
    expect(vetFiles(files)).toEqual({ ok: true, files });
  });

  it("turns away an old .xls with advice rather than an error later", () => {
    const vetted = vetFiles([file("prices.xls")]);
    expect(vetted.ok).toBe(false);
    expect(!vetted.ok && vetted.message).toMatch(/save it as \.xlsx/);
  });

  it("turns away things that are not tables, empty files and too much data", () => {
    expect(vetFiles([file("photo.jpg")]).ok).toBe(false);
    expect(vetFiles([file("empty.csv", 0)]).ok).toBe(false);
    expect(vetFiles([]).ok).toBe(false);
    const big = file("big.csv");
    Object.defineProperty(big, "size", { value: MAX_TOTAL_BYTES + 1 });
    expect(vetFiles([big]).ok).toBe(false);
  });
});

describe("filesTitle", () => {
  it("names one file, or the first and a count", () => {
    expect(filesTitle([file("customers.csv")])).toBe("customers.csv");
    expect(filesTitle([file("a.csv"), file("b.csv"), file("c.csv")])).toBe("a.csv and 2 more");
  });
});

describe("describeChecks", () => {
  it("says what was looked for, field by field, in plain English", () => {
    const lines = describeChecks({
      source: "customers.csv",
      unique_rows: true,
      primary_key: "customer_id",
      fields: {
        email: { trim: true, type: "email" },
        joined: { trim: true, required: true, type: "date", format: "%m/%d/%Y", not_future: true },
        total: { trim: true, type: "decimal", min: 0 },
        status: { trim: true, consistent_case: true },
        notes: { trim: true },
      },
    });

    expect(lines).toEqual([
      "Every row has as many values as there are columns, and every column has a name.",
      "No row is an exact copy of another.",
      "Every customer_id is filled in and appears only once.",
      "email looks like an email address, where filled in.",
      "joined is filled in, and is a date written as MM/DD/YYYY and is not in the future.",
      "total is a number, and not negative, where filled in.",
      "status is spelled the same way each time, where filled in.",
      "No value has stray spaces before or after it.",
    ]);
  });
});
