import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { MousePointerClick } from "lucide-react";
import { datasetLabel, marksFor } from "../../lib/analysis";
import { ruleInfo, SEVERITIES, SEVERITY_LABEL } from "../../lib/rules";
import type { Dataset, Issue } from "../../lib/types";
import { SEVERITY_STYLE } from "../ui";

interface Props {
  datasets: Record<string, Dataset>;
  issues: Issue[];
  /** A row to bring into view and flash, e.g. from "Show it in the data". */
  focus: { dataset: string; row: number } | null;
  onSelect: (issue: Issue) => void;
}

/**
 * Rows drawn in full. A visitor's own export can run to tens of thousands of
 * rows, and drawing them all freezes the page; past this, only rows with a
 * problem are drawn, and the gaps say how much was skipped.
 */
export const ROW_LIMIT = 1000;

/** The files themselves, with each problem cell (or row) marked where it is. */
export function DataView({ datasets, issues, focus, onSelect }: Props) {
  const names = Object.keys(datasets);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of issues) m.set(i.dataset, (m.get(i.dataset) ?? 0) + 1);
    return m;
  }, [issues]);
  const [active, setActive] = useState(() => focus?.dataset ?? names.find((n) => counts.has(n)) ?? names[0]);
  const flashRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    if (focus) setActive(focus.dataset);
  }, [focus]);
  useEffect(() => {
    flashRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focus, active]);

  const data = datasets[active];
  const marks = useMemo(() => marksFor(issues, active), [issues, active]);
  const present = SEVERITIES.filter((s) => issues.some((i) => i.severity === s));
  const shown = useMemo(() => {
    if (!data) return [];
    const keep: number[] = [];
    data.rows.forEach((_, r) => {
      const rowNumber = r + 2;
      if (r < ROW_LIMIT || marks.rowSeverity.has(rowNumber) || (focus?.dataset === active && focus.row === rowNumber)) keep.push(r);
    });
    return keep;
  }, [data, marks, focus, active]);
  if (!data) return null;

  return (
    <div>
      <div role="tablist" aria-label="Files" className="flex gap-2 overflow-x-auto pb-1">
        {names.map((name) => {
          const n = counts.get(name) ?? 0;
          const on = name === active;
          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(name)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                on ? "bg-slate-900 text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"
              }`}
            >
              {datasetLabel(name)}
              {n > 0 ? (
                <span className={`rounded-full px-1.5 text-xs font-semibold ${on ? "bg-white/15 text-white" : "bg-rose-50 text-rose-700"}`}>{n}</span>
              ) : (
                <span className={`text-xs ${on ? "text-emerald-300" : "text-emerald-600"}`} aria-label="no problems">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 text-sm">
          <span className="min-w-0 truncate text-xs text-slate-500">
            <span className="font-mono">{data.source}</span>
            {data.readAs && <span className="hidden sm:inline"> · {data.readAs}</span>}
          </span>
          <span className="shrink-0 pl-3 text-slate-500">
            {data.rows.length} rows · {data.columns.length} columns
          </span>
        </div>
        <div className="max-h-[32rem] overflow-auto">
          <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col" className="sticky left-0 z-20 w-14 border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-right text-xs font-semibold text-slate-500">
                  Row
                </th>
                {data.columns.map((col) => (
                  <th key={col} scope="col" className="border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap text-slate-600">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, k) => {
                const cells = data.rows[r];
                const skipped = r - (k === 0 ? 0 : shown[k - 1] + 1);
                const rowNumber = r + 2; // spreadsheet numbering: the header is row 1
                const rowIssues = marks.rows.get(rowNumber);
                const worst = marks.rowSeverity.get(rowNumber);
                const focused = focus?.dataset === active && focus.row === rowNumber;
                return (
                  <Fragment key={rowNumber}>
                  {skipped > 0 && (
                    <tr>
                      <td colSpan={data.columns.length + 1} className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-500 italic">
                        {skipped.toLocaleString()} {skipped === 1 ? "row" : "rows"} with no problems not shown
                      </td>
                    </tr>
                  )}
                  <tr ref={focused ? flashRef : undefined} className={focused ? "animate-[flash_1.6s_ease-out]" : ""}>
                    <th
                      scope="row"
                      className={`sticky left-0 border-b border-slate-100 px-3 py-2 text-right font-mono text-xs ${
                        rowIssues ? `${SEVERITY_STYLE[rowIssues[0].severity].cell} cursor-pointer ring-1 ring-inset` : "bg-white text-slate-400"
                      }`}
                      title={rowIssues?.map((i) => `${ruleInfo(i.rule).title}: ${i.message}`).join("\n")}
                      onClick={rowIssues ? () => onSelect(rowIssues[0]) : undefined}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {worst && <span className={`h-1.5 w-1.5 rounded-full ${SEVERITY_STYLE[worst].dot}`} aria-hidden="true" />}
                        {rowNumber}
                      </span>
                    </th>
                    {data.columns.map((col, c) => {
                      const hits = marks.cells.get(`${rowNumber}:${col}`);
                      const value = cells[c] ?? "";
                      return (
                        <td
                          key={col}
                          className={`border-b border-slate-100 px-3 py-2 whitespace-nowrap ${
                            hits ? `${SEVERITY_STYLE[hits[0].severity].cell} cursor-pointer font-medium ring-1 ring-inset` : rowIssues ? "bg-slate-50/60" : ""
                          }`}
                          title={hits?.map((i) => `${ruleInfo(i.rule).title}: ${i.message}`).join("\n")}
                          onClick={hits ? () => onSelect(hits[0]) : undefined}
                        >
                          {value ? <span className="font-mono text-[13px]">{value}</span> : <span className="text-xs text-slate-400 italic">empty</span>}
                        </td>
                      );
                    })}
                  </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {present.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
          {present.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className={`h-3 w-5 rounded ring-1 ring-inset ${SEVERITY_STYLE[s].cell}`} aria-hidden="true" />
              {SEVERITY_LABEL[s]}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
            Click a marked cell to see what is wrong
          </span>
        </div>
      )}
    </div>
  );
}
