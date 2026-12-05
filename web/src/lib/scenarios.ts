/** The sample audits on the home page: an online store's six linked files. */
export interface Scenario {
  id: "messy" | "clean";
  title: string;
  blurb: string;
  /** The rules file, inside the engine folder. */
  rules: string;
  tone: "warn" | "good";
  /** Data rows across the six files, for the card. */
  rows: number;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "messy",
    title: "Messy store data",
    blurb: "An online store's export with the kinds of mistakes real data has: duplicates, typos, impossible dates and orders that do not add up.",
    rules: "rules/ecommerce.yml",
    tone: "warn",
    rows: 20,
  },
  {
    id: "clean",
    title: "Clean store data",
    blurb: "The same store after a tidy-up. Every file passes every check, so it is safe to import.",
    rules: "rules/ecommerce-clean.yml",
    tone: "good",
    rows: 14,
  },
];

/** The six files in each sample, in a sensible reading order. */
export const SAMPLE_FILES = ["customers", "products", "orders", "order_items", "payments", "shipments"];
