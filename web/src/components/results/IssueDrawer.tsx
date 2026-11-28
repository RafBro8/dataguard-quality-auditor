import { useEffect } from "react";
import { ArrowRight, FileSpreadsheet, X } from "lucide-react";
import { datasetLabel } from "../../lib/analysis";
import { isCustomRule, ruleInfo } from "../../lib/rules";
import type { Dataset, Issue } from "../../lib/types";
import { SEVERITY_STYLE, SeverityBadge } from "../ui";

interface Props {
  issue: Issue | null;
  /** All issues, so other problems on the same row can be marked too. */
  issues: Issue[];
  datasets: Record<string, Dataset>;
  onClose: () => void;
  onShowInData: (issue: Issue) => void;
}

/** Everything about one issue: where, what, why it matters, how to fix, and the row itself. */
export function IssueDrawer({ issue, issues, datasets, onClose, onShowInData }: Props) {
  useEffect(() => {
    if (!issue) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [issue, onClose]);

  if (!issue) return null;
  const info = ruleInfo(issue.rule);
  const data = datasets[issue.dataset];
  const row = data && issue.row_number != null ? data.rows[issue.row_number - 2] : undefined;
  // other problems on this same row, marked more faintly
  const others = new Map(
    issues
      .filter((i) => i !== issue && i.dataset === issue.dataset && i.row_number === issue.row_number && i.field)
      .map((i) => [i.field!, i]),
  );

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={info.title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-slate-900/20 backdrop-blur-[2px]" />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <SeverityBadge severity={issue.severity} />
            <h2 className="mt-2 text-xl font-bold tracking-tight">{info.title}</h2>
            {isCustomRule(issue.rule) && <p className="mt-0.5 text-xs font-medium text-slate-500">Business rule</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <p className="rounded-xl bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-800 ring-1 ring-slate-200/70">{issue.message}</p>

          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">File</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-semibold">
                <FileSpreadsheet className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {datasetLabel(issue.dataset)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Row</dt>
              <dd className="mt-0.5 font-semibold">{issue.row_number ?? "Whole file"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Column</dt>
              <dd className="mt-0.5 truncate font-semibold">{issue.field ?? "Whole row"}</dd>
            </div>
          </dl>

          {[
            ["What this checks", info.what],
            ["Why it matters", info.why],
            ["How to fix it", info.fix],
          ].map(([h, text]) => (
            <section key={h}>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{h}</h3>
              <p className="mt-1.5 leading-relaxed text-slate-700">{text}</p>
            </section>
          ))}

          {row && data && (
            <section>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">The row</h3>
              <div className="mt-2 overflow-hidden rounded-xl ring-1 ring-slate-200">
                <table className="w-full text-sm">
                  <tbody>
                    {data.columns.map((col, c) => {
                      const hit = col === issue.field;
                      const other = !hit ? others.get(col) : undefined;
                      return (
                        <tr key={col} className="border-b border-slate-100 last:border-0">
                          <th scope="row" className="w-2/5 bg-slate-50 px-3 py-2 text-left font-medium text-slate-500">
                            {col}
                          </th>
                          <td
                            className={`px-3 py-2 font-mono text-[13px] ${hit ? `ring-2 ring-inset ${SEVERITY_STYLE[issue.severity].cell}` : other ? `ring-1 ring-inset ${SEVERITY_STYLE[other.severity].cell} opacity-75` : ""}`}
                            title={other ? `Also: ${ruleInfo(other.rule).title}` : undefined}
                          >
                            <span className="flex items-center justify-between gap-2">
                              {row[c] ? row[c] : <span className="font-sans text-xs text-slate-400 italic">empty</span>}
                              {other && <span className="font-sans text-[11px] font-medium text-slate-500">also: {ruleInfo(other.rule).title.toLowerCase()}</span>}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        {row && (
          <div className="border-t border-slate-100 px-6 py-4">
            <button
              type="button"
              onClick={() => onShowInData(issue)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Show it in the data
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
