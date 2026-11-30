import { useState } from "react";
import { Check, Download, FileCog, PencilLine, Sparkles } from "lucide-react";
import { datasetLabel } from "../../lib/analysis";
import { describeChecks } from "../../lib/checks";
import { downloadText } from "../../lib/download";
import type { AuditOutcome, Dataset, RulesConfig } from "../../lib/types";
import { Card } from "../ui";
import { RuleEditor } from "./RuleEditor";

interface Props {
  rules: RulesConfig;
  rulesYaml: string;
  origin: NonNullable<AuditOutcome["rulesOrigin"]>;
  datasets: Record<string, Dataset>;
  /** Runs the same files with new rules: problems to show, or null when it ran. */
  onRun: (rules: string) => Promise<string[] | null>;
}

const ORIGIN = {
  suggested: {
    icon: Sparkles,
    text: "These checks were picked from what's in your files. A check only switches on when the data clearly calls for it, for example a column that is almost all dates, so you aren't buried in false alarms.",
  },
  custom: { icon: PencilLine, text: "You've edited these checks. Download them to run exactly the same checks on next month's file." },
  file: { icon: FileCog, text: "These checks came from the rules file you dropped in with your data." },
} as const;

/**
 * What was checked, file by file, and the way to change it.
 *
 * A pass is only as meaningful as the list of what was looked for, so the
 * list is shown in full; and since an automatic guess will sometimes be
 * wrong about a column, changing it is one click from reading it.
 */
export function ChecksView({ rules, rulesYaml, origin, datasets, onRun }: Props) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <RuleEditor
        rules={rules}
        rulesYaml={rulesYaml}
        datasets={datasets}
        onCancel={() => setEditing(false)}
        onRun={async (text) => {
          const problems = await onRun(text);
          if (!problems) setEditing(false);
          return problems;
        }}
      />
    );
  }

  const { icon: Icon, text } = ORIGIN[origin];
  const across = rules.reconciliation_rules?.length ?? 0;

  return (
    <div>
      <div className="flex flex-col gap-4 rounded-2xl bg-teal-50/70 p-4 text-sm text-teal-950 ring-1 ring-teal-100 sm:flex-row sm:items-center">
        <Icon className="hidden h-4 w-4 shrink-0 text-teal-700 sm:block" aria-hidden="true" />
        <p className="flex-1">{text}</p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            Edit checks
          </button>
          <button
            type="button"
            onClick={() => downloadText("dataguard-rules.yml", rulesYaml, "text/yaml")}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-teal-900 ring-1 ring-teal-200 hover:bg-teal-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download rules
          </button>
        </div>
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

      {across > 0 && (
        <p className="mt-4 text-sm text-slate-600">
          Plus {across} {across === 1 ? "rule that checks totals" : "rules that check totals"} across files, which you can see and change in the rules file view.
        </p>
      )}
    </div>
  );
}
