import { describe, expect, it } from "vitest";
import { againCommand, connectCommand, databaseUrl, formProblems, installCommand, isComplete, packageSpec, type DbForm } from "../dbCommand";

const form = (patch: Partial<DbForm> = {}): DbForm => ({
  kind: "postgresql",
  host: "db.example.com",
  port: "",
  database: "shop",
  user: "reader",
  tables: "",
  ssl: false,
  ...patch,
});

describe("the database command", () => {
  it("writes the URL dataguard connect reads, with no password in it", () => {
    expect(databaseUrl(form())).toBe("postgresql://reader@db.example.com/shop");
    expect(databaseUrl(form({ kind: "mysql", port: "3307", ssl: true }))).toBe("mysql://reader@db.example.com:3307/shop?ssl-mode=REQUIRED");
    expect(databaseUrl(form({ port: "5432", ssl: true }))).toBe("postgresql://reader@db.example.com/shop?sslmode=require");
  });

  it("escapes a user or database name that would break the URL", () => {
    expect(databaseUrl(form({ user: "ann@corp", database: "my shop" }))).toBe("postgresql://ann%40corp@db.example.com/my%20shop");
  });

  it("is one line: fetch DataGuard with the right driver, then connect", () => {
    expect(connectCommand(form({ tables: "customers, orders" }))).toBe(
      `uvx --from "${packageSpec("postgresql")}" python -m dataguard connect "postgresql://reader@db.example.com/shop" --tables customers,orders`,
    );
    expect(packageSpec("mysql")).toBe("dataguard-quality-auditor[mysql]");
  });

  it("on Windows, runs through python.org's py, installed once with pip", () => {
    expect(installCommand("postgresql")).toBe('py -m pip install --user "dataguard-quality-auditor[postgres]"');
    expect(connectCommand(form(), "windows")).toBe('py -m dataguard connect "postgresql://reader@db.example.com/shop"');
    expect(againCommand(form(), "windows")).toBe("py -m dataguard validate --config shop-rules.yml");
  });

  it("names the rules file the way dataguard connect will", () => {
    expect(againCommand(form({ database: "Shop-Live" }))).toMatch(/validate --config shop_live-rules\.yml$/);
  });

  it("waits for host, database and user, and flags what would break the command", () => {
    expect(isComplete(form({ host: "" }))).toBe(false);
    expect(isComplete(form())).toBe(true);
    expect(formProblems(form({ host: "https://db.example.com/" })).host).toMatch(/without https/);
    expect(formProblems(form({ port: "54a" })).port).toBe("A number, like 5432.");
    expect(formProblems(form({ tables: "orders; drop table x" })).tables).toMatch(/is not a table name/);
    expect(formProblems(form({ tables: "sales.orders, customers" }))).toEqual({});
    expect(isComplete(form({ port: "0" }))).toBe(false);
  });
});
