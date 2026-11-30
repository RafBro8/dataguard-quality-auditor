import { Check, Sparkles } from "lucide-react";
import { datasetLabel } from "../../lib/analysis";
import { describeChecks } from "../../lib/checks";
import type { Dataset, RulesConfig } from "../../lib/types";
import { Card } from "../ui";

interface Props {
  rules: RulesConfig;
  datasets: Record<string, Dataset>;
}

/**
 * The checks DataGuard chose for a visitor's own files, file by file.
 *
 * A pass is only as meaningful as the list of what was looked for, so the
 * list is shown in full rather than summarised as a number.
 */
export function ChecksView({ rules, datasets }: Props) {
  return (
    <div>
      <div className="flex items-start gap-3 rounded-2xl bg-teal-50/70 p-4 text-sm text-teal-950 ring-1 ring-teal-100">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        <p>
          These checks were picked from what's in your files. A check only switches on when the data clearly calls for it, for example a column that
          is almost all dates, so you aren't buried in false alarms.
        </p>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {Object.entries(rules.datasets).map(([name, dataset]) => {
          const data = datasets[name];
          return (
            <Card key={name} className="p-5">
              <h3 className="font-semibold">{datasetLabel(name)}</h3>
              {data && (
                <p className="mt-0.5 text-xs text-slate-500">
                  <span className="font-mono">{data.source}</span>
                  {data.readAs && <> · read as {data.readAs}</>} · {data.rows.length} rows
                </p>
              )}
              <ul className="mt-4 space-y-2">
                {describeChecks(dataset).map((line) => (
                  <li key={line} className="flex gap-2.5 text-sm leading-relaxed text-slate-700">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
