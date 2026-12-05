/**
 * Which dropped files can be checked, decided before anything runs.
 *
 * The engine would refuse these too, but saying so the moment a file is
 * dropped beats a spinner followed by an error.
 */
export const ACCEPT = ".csv,.tsv,.txt,.xlsx,.xlsm,.json,.jsonl,.ndjson,.db,.sqlite,.sqlite3,.yml,.yaml";

const READABLE = /\.(csv|tsv|txt|xlsx|xlsm|json|jsonl|ndjson|db|sqlite|sqlite3)$/i;
/** A rules file saved from an earlier check, dropped in with the data. */
export const RULES_FILE = /\.ya?ml$/i;

/** Python in the browser is quick, but not so quick that 200 MB is pleasant. */
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 10;

export type Vetted = { ok: true; files: File[] } | { ok: false; message: string };

export function vetFiles(files: File[]): Vetted {
  if (files.length === 0) return { ok: false, message: "Choose a file to check: CSV, Excel, JSON or SQLite." };
  if (files.length > MAX_FILES) return { ok: false, message: `Choose up to ${MAX_FILES} files at a time.` };

  const rulesFiles = files.filter((f) => RULES_FILE.test(f.name));
  if (rulesFiles.length > 1) return { ok: false, message: "Drop in one rules file at a time, with the data it checks." };
  if (rulesFiles.length === files.length) {
    return { ok: false, message: "That is a rules file. Drop it in together with the data files it checks." };
  }

  for (const file of files) {
    if (RULES_FILE.test(file.name)) continue;
    if (/\.xls$/i.test(file.name)) {
      return {
        ok: false,
        message: `${file.name} is an old-style Excel file. Open it in Excel, save it as .xlsx, and drop that in instead.`,
      };
    }
    if (!READABLE.test(file.name)) {
      return { ok: false, message: `${file.name} is not a CSV, Excel, JSON or SQLite file, so it cannot be checked.` };
    }
    if (file.size === 0) return { ok: false, message: `${file.name} is empty.` };
  }

  const total = files.reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_TOTAL_BYTES) {
    return { ok: false, message: "That is more than 20 MB of data. Try a smaller export, or check the files one at a time." };
  }
  return { ok: true, files };
}

/** "customers.csv" or "customers.csv and 2 more", for titles. */
export function filesTitle(files: { name: string }[]): string {
  const [first, ...rest] = files.filter((f) => !RULES_FILE.test(f.name));
  if (!first) return "Your files";
  return rest.length === 0 ? first.name : `${first.name} and ${rest.length} more`;
}
