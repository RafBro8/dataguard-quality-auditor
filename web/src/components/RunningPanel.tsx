import { useEffect, useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { engine } from "../engine/client";
import type { EngineStep } from "../engine/protocol";
import { Card } from "./ui";

const STEPS: { step: EngineStep | "checking"; label: string; hint?: string }[] = [
  { step: "python", label: "Starting the checker", hint: "The first time takes a few seconds while Python loads into your browser." },
  { step: "packages", label: "Loading its tools" },
  { step: "engine", label: "Reading the rules and files" },
  { step: "checking", label: "Checking every row" },
];
const ORDER = ["python", "packages", "engine", "ready", "checking"];

/** Shown while an audit runs. Each start-up step ticks off as it completes. */
export function RunningPanel({ title }: { title: string }) {
  const [step, setStep] = useState<EngineStep | null>(engine.step);
  const [phase, setPhase] = useState<string | null>(engine.phase);
  useEffect(() => engine.onStep(setStep), []);
  useEffect(() => engine.onPhase(setPhase), []);
  // once the engine is ready, the only thing left is the check itself
  const current = step === "ready" ? "checking" : (step ?? "python");
  const at = ORDER.indexOf(current);

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/30 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Running the audit">
      <Card className="w-full max-w-md p-6 shadow-2xl">
        <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">Running audit</p>
        <h2 className="mt-1 text-lg font-semibold">{title}</h2>
        <ol className="mt-5 space-y-3" aria-live="polite">
          {STEPS.map(({ step: s, label, hint }) => {
            const i = ORDER.indexOf(s);
            const done = i < at;
            const active = s === current;
            return (
              <li key={s} className="flex gap-3">
                <span
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                    done ? "bg-teal-600 text-white" : active ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200" : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : active ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                </span>
                <div>
                  <p className={`text-sm font-medium ${done || active ? "text-slate-900" : "text-slate-400"}`}>{label}</p>
                  {active && (s === "checking" && phase ? phase : hint) && (
                    <p className="mt-0.5 text-xs text-slate-500">{s === "checking" && phase ? `${phase}…` : hint}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}
