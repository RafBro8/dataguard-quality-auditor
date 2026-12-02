# DataGuard

[![DataGuard CI](https://github.com/RafBro8/dataguard-quality-auditor/actions/workflows/dataguard-ci.yml/badge.svg)](https://github.com/RafBro8/dataguard-quality-auditor/actions/workflows/dataguard-ci.yml)
![Python](https://img.shields.io/badge/python-3.11%2B-3776AB)
![Runs in the browser](https://img.shields.io/badge/runs_in-the_browser-0F766E)

**Catch bad data before it costs you.** DataGuard checks spreadsheets and CSV exports and tells you
exactly which row and cell to fix: duplicate IDs, bad email addresses, impossible dates, negative
prices, misspelled categories, misaligned rows, and orders that don't add up.

**Try it: [dataguard-quality-auditor.vercel.app](https://dataguard-quality-auditor.vercel.app)**.
Drop in a CSV, Excel, JSON or SQLite file, paste cells straight from a spreadsheet, or open one of
the two samples. It runs entirely in your browser, so your data is never uploaded anywhere.

![The results of checking a customer list: a verdict, a quality score, and the problems by type](docs/images/web-results.png)

## What it does

- **Reads the files people actually have.**
  - CSV separated by commas, semicolons, tabs or pipes, in UTF-8, Windows-1252 or Latin-1.
  - Excel workbooks (`.xlsx`), with every sheet checked as its own dataset.
  - JSON and JSON Lines, such as store exports and API dumps. A list of records becomes rows,
    nested fields become columns like `customer.town`, and a file holding several lists gives one
    dataset per list.
  - SQLite databases (`.db`, `.sqlite`), one dataset per table. The database's own declared keys
    become checks, so an order pointing at a customer who doesn't exist is caught.
  - Cells pasted straight from Excel or Google Sheets.
- **Picks the checks that fit your data.** A column that is almost all dates gets checked as dates,
  an ID column for duplicates, an email column for addresses that will bounce. A check only
  switches on when the data clearly calls for it, so a clean file comes back clean.
- **Shows each problem where it is.** Every finding names the file, row and column, says why it
  matters and how to fix it, and is marked in the data itself.
- **Lets you change the checks.** Adjust them column by column, or write rules that tie files
  together (every order's customer must exist; order totals must match their items). Save them
  as a rules file and run the same checks on next month's export.
- **Fits into automation.** The same engine runs from the command line and in CI, with JSON and
  HTML reports and a quality gate that fails the build when the data isn't good enough.

| See the problems in the data | Change what gets checked |
| --- | --- |
| ![Problem cells marked in the data table](docs/images/web-data.png) | ![The column-by-column check editor](docs/images/web-rule-editor.png) |

## One engine, three places

DataGuard is a Python package (`src/dataguard`). The website runs that same package in the
browser with [Pyodide](https://pyodide.org) (Python compiled to WebAssembly), inside a Web Worker
so the page never freezes. There's no server, so there's nothing to upload to: the file goes from
your disk into your browser's memory and nowhere else.

| | Where | Rules come from |
| --- | --- | --- |
| **Website** | `web/` (React, Vite, Tailwind, Pyodide) | Suggested from the data, edited on the page, or a rules file dropped in with the data |
| **Command line** | `dataguard validate` | A YAML rules file |
| **CI** | GitHub Actions, Docker | A YAML rules file, with `--fail-under` as the gate |

A 100,000-row export (8 MB) takes about eight seconds in the browser.

## Command line

```bash
git clone https://github.com/RafBro8/dataguard-quality-auditor.git
cd dataguard-quality-auditor
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[excel]"                           # drop [excel] if you only check CSV
```

Check the sample store data, six linked files with sixteen planted problems:

```bash
dataguard validate --config rules/ecommerce.yml
```

```text
DataGuard Quality Audit
Status: FAILED
Datasets checked: 6
Rows checked: 20
Issues found: 16
Quality score: 55.00%

Issues:
- [CRITICAL] customers row 5 field 'customer_id': Duplicate primary key 'CUST-003' also appears on row 4.
- [HIGH] customers row 4 field 'email': Field 'email' is required.
...
```

| Option | What it does |
| --- | --- |
| `--config PATH` | The rules file to run (required) |
| `--report-dir DIR` | Also write `audit-report.json` and `audit-report.html` there |
| `--fail-under N` | Exit 1 only if the quality score is below `N` |
| `--allow-issues` | Exit 0 even when problems are found, for generating reports |

By default the command exits 1 whenever anything is wrong, so it can stop a pipeline.

**The quality score** is the share of rows with no problems: 80 means eight rows in ten are clean.
The sample scores 55 because its sixteen problems sit on nine of its twenty rows. A problem that
belongs to no single row, such as a missing column, counts as one bad row.

Committed sample reports: [HTML](docs/sample-reports/failing-audit-report.html) ·
[JSON](docs/sample-reports/failing-audit-report.json)

## Rules files

A rules file lists the datasets to check and what each must satisfy. The website writes one for
you: check a file, click **Download rules** on the **What we checked** tab, and keep it next to the
data. An example based on [`rules/ecommerce.yml`](rules/ecommerce.yml):

```yaml
datasets:
  customers:
    source: data/customers.csv          # relative to the rules file's folder (to the project
                                         # root when the rules file lives in rules/)
    primary_key: customer_id             # filled in on every row, never repeated
    unique_rows: true                    # no row is an exact copy of another
    fields:
      email:
        required: true
        type: email
      status:
        allowed_values: [ACTIVE, INACTIVE]
      created_at:
        type: date
        format: "%m/%d/%Y"               # default %Y-%m-%d
        not_future: true

  orders:
    source: data/orders.xlsx
    sheet: Orders                        # for a workbook; the first sheet if left out
                                         # (table: picks a SQLite table, or a list in a JSON file)
    primary_key: order_id
    fields:
      order_total:
        type: decimal
        min: 0
    relationships:
      - field: customer_id               # every order's customer must exist
        references: { dataset: customers, field: customer_id }

  order_items:
    source: data/order_items.csv
    fields:
      quantity: { type: decimal, min: 1 }
      unit_price: { type: decimal, min: 0 }

reconciliation_rules:
  - name: order_total_matches_items
    dataset: orders
    key: order_id
    field: order_total
    equals_sum:
      dataset: order_items
      key: order_id
      expression: quantity * unit_price
```

| Field check | Means |
| --- | --- |
| `required: true` | Filled in on every row |
| `type: decimal` / `date` / `email` | Holds a number, a date, or an address shaped like one |
| `min: 0` | A number no lower than this |
| `format` | How dates are written: `%Y-%m-%d`, `%m/%d/%Y`, `%d/%m/%Y` or `%d.%m.%Y` |
| `not_future: true` | A date that can't be in the future |
| `allowed_values: [...]` | One of these values only |
| `consistent_case: true` | The same value always spelled the same way ("Active", not "active") |
| `trim: true` | No spaces before or after the value |

Datasets can also carry `required_columns`, `relationships` to other datasets, and `row_rules`
(a field must equal a value when another field matches); see `rules/ecommerce.yml`. Every file is
also checked for rows that don't match its header and columns with no name or a repeated name,
whatever the rules say.

Rules are checked before anything runs. A misspelt check, a column that isn't in the file or a
source that wasn't provided comes back as a sentence saying what to fix.

## In CI

```yaml
- run: pip install "dataguard-quality-auditor[excel] @ git+https://github.com/RafBro8/dataguard-quality-auditor"
- run: dataguard validate --config rules/my-data.yml --report-dir reports --fail-under 95
```

Or with Docker, from a clone:

```bash
docker build -t dataguard .
docker run --rm -v "$PWD/reports:/app/reports/latest" dataguard
```

This repository's own workflow runs the Python tests and lint, both sample audits (the messy one
must stay above 20, the clean one at 100), the web app's unit tests and build, end-to-end tests of
the website with the real engine in Chromium, and a Docker build and smoke test.

## Development

```bash
pip install -e ".[dev]"
pytest                      # engine, loaders, suggested checks, rules files, CLI, reports
ruff check .

cd web
npm ci
npm run dev                 # http://localhost:5176
npm test                    # unit and component tests (Vitest)
npm run test:e2e            # the built site in Chromium, real Pyodide engine (Playwright)
```

`npm run dev` and `npm run build` first copy the engine, sample rules and sample data into
`web/public/engine/` (`web/scripts/sync-engine.mjs`), so the website and the command line always
run the same code. The website deploys to Vercel from `main` (`vercel.json`).

| Path | What's there |
| --- | --- |
| `src/dataguard/engine.py` | The checks, the quality score, running a rules config |
| `src/dataguard/loaders.py` | Reading CSV (any separator, any common encoding), Excel, JSON, JSON Lines and SQLite |
| `src/dataguard/infer.py` | Suggesting checks for a file that arrives without rules |
| `src/dataguard/rulesfile.py` | Checking a person's rules before they run, writing them as YAML |
| `src/dataguard/reporting.py` | JSON and HTML reports |
| `src/dataguard/cli.py` | `dataguard validate` |
| `web/src/engine/worker.ts` | Pyodide in a Web Worker, and the bridge to the engine |
| `web/e2e/` | End-to-end tests and the files they use |
| `rules/`, `data/` | The two sample scenarios |
| `docs/architecture.md` | How the pieces fit together |

---

Designed and built by [Good Looking Digital](https://goodlookingdigital.com).
