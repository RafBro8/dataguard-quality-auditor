import type { Severity } from "./types";

/**
 * Plain-English names and advice for the engine's rule ids, so nobody has to
 * know what "relationship_exists" means. Custom business rules (the names in
 * a rules file's row_rules and reconciliation_rules) are not listed here:
 * they get a readable version of their own name and generic advice.
 */
export interface RuleInfo {
  title: string;
  /** What the check looks for. */
  what: string;
  /** Why a failure matters, in business terms. */
  why: string;
  fix: string;
}

const RULES: Record<string, RuleInfo> = {
  required_column: {
    title: "Missing column",
    what: "The file does not have a column the rules expect.",
    why: "Anything that reads this file will break or quietly leave that information out.",
    fix: "Export the file again with every column included, or add the missing column.",
  },
  primary_key_required: {
    title: "Missing ID",
    what: "A row has no ID, the value that identifies it.",
    why: "A record without an ID cannot be found, updated or linked to anything else.",
    fix: "Give the row its ID, or remove the row if it is a leftover.",
  },
  primary_key_unique: {
    title: "Duplicate ID",
    what: "Two rows share the same ID, which should be unique.",
    why: "Imports overwrite one record with the other, or create double entries.",
    fix: "Keep the correct row and remove or renumber the other.",
  },
  required_value: {
    title: "Empty field",
    what: "A field that must be filled in is blank.",
    why: "Blank required fields mean emails that cannot be sent, orders that cannot ship.",
    fix: "Fill in the missing value from the original source.",
  },
  allowed_values: {
    title: "Unexpected value",
    what: "A field holds a value outside the list of accepted ones.",
    why: "Systems will not know what to do with it, and reports group it wrongly.",
    fix: "Change it to one of the accepted values (often a typo or an old label).",
  },
  decimal_type: {
    title: "Not a number",
    what: "A field that should hold a number holds something else.",
    why: "Totals, prices and stock counts cannot be calculated from it.",
    fix: "Replace it with a plain number, without currency signs or text.",
  },
  min_value: {
    title: "Number too low",
    what: "A number is below the lowest value allowed, often negative.",
    why: "Negative prices or quantities throw off totals and reports.",
    fix: "Correct the number, or check whether it should be a refund recorded elsewhere.",
  },
  date_type: {
    title: "Not a valid date",
    what: "A field that should hold a date cannot be read as one.",
    why: "Sorting, filtering and anything time-based will skip or misplace it.",
    fix: "Write it as a full date in the same format as the rest of the column; the message shows which.",
  },
  email_format: {
    title: "Bad email address",
    what: "A value in an email column does not have the shape of an address, like name@example.com.",
    why: "Messages to it bounce, so the customer never gets their receipt, booking or reply.",
    fix: "Correct the address from the original record; it is often a missing @ or a missing .com.",
  },
  duplicate_row: {
    title: "Duplicate row",
    what: "A row is an exact copy of an earlier one.",
    why: "Copies double-count totals and create double records when imported.",
    fix: "Delete the extra copy, unless the two rows really are two separate things.",
  },
  inconsistent_spelling: {
    title: "Inconsistent spelling",
    what: "The same value is written two ways, such as Active and active.",
    why: "Filters, reports and imports treat them as different values, so counts come out wrong.",
    fix: "Change it to match the spelling the rest of the column uses.",
  },
  extra_spaces: {
    title: "Extra spaces",
    what: "A value has spaces before or after it that you cannot see.",
    why: "Lookups and matching fail on them, so a record can seem to be missing when it is not.",
    fix: "Remove the spaces; in Excel, the TRIM function does a whole column at once.",
  },
  row_length: {
    title: "Misaligned row",
    what: "A row has more or fewer values than the header has columns.",
    why: "Every value after the problem lands in the wrong column, usually because a value contains a comma that was not quoted.",
    fix: "Look for a comma inside a value on that row, and put that value in quotes or remove the comma.",
  },
  column_name: {
    title: "Column name problem",
    what: "A column has no name, or the same name as another column.",
    why: "Imports cannot tell which column is which, and may skip or overwrite one.",
    fix: "Give every column a short, unique name in the header row.",
  },
  not_future: {
    title: "Date in the future",
    what: "A date that can only be in the past is in the future.",
    why: "Usually a typo in the year; it skews reports and reminders.",
    fix: "Check the original record and correct the date.",
  },
  relationship_exists: {
    title: "Broken link",
    what: "A row points to a record in another file that does not exist.",
    why: "An order for a customer who is not there, or a payment for no order: it cannot be followed or billed.",
    fix: "Add the missing record, or correct the reference to the right one.",
  },
};

/** "paid_orders_have_captured_payment" -> "Paid orders have captured payment" */
export function humanize(id: string): string {
  const words = id.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function ruleInfo(rule: string): RuleInfo {
  return (
    RULES[rule] ?? {
      title: humanize(rule),
      what: "A business rule written for these files is not met.",
      why: "Rules like this catch records that are each valid on their own but do not add up together.",
      fix: "Check the records named in the message against each other and correct whichever is wrong.",
    }
  );
}

export const isCustomRule = (rule: string): boolean => !(rule in RULES);

/** Worst first. */
export const SEVERITIES: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

export const SEVERITY_LABEL: Record<Severity, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

/** What each severity means, for the legend and tooltips. */
export const SEVERITY_MEANING: Record<Severity, string> = {
  CRITICAL: "Breaks imports or links between files. Fix before using the data.",
  HIGH: "Wrong or missing information. Fix before relying on it.",
  MEDIUM: "Worth correcting soon.",
  LOW: "Minor tidying.",
};
