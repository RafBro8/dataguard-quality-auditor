import { useCallback, useEffect, useState } from "react";
import { FileWarning, TriangleAlert } from "lucide-react";
import { engine, FileProblem, RulesProblem } from "./engine/client";
import { SCENARIOS, type Scenario } from "./lib/scenarios";
import { filesTitle } from "./lib/upload";
import { diffIssues, type IssueChange } from "./lib/analysis";
import type { AuditOutcome } from "./lib/types";
import { Footer, Header } from "./components/Chrome";
import { RunningPanel } from "./components/RunningPanel";
import { Home } from "./pages/Home";
import { Results } from "./pages/Results";

/**
 * What is being checked: one of the samples or the visitor's own files,
 * with the rules they edited once they have.
 */
type Source = { kind: "sample"; scenario: Scenario; rules?: string } | { kind: "upload"; files: File[]; rules?: string };

type View =
  | { kind: "home" }
  | { kind: "running"; source: Source }
  /** change: what the last edit to the rules did, compared with the run before it. */
  | { kind: "results"; source: Source; outcome: AuditOutcome; change?: IssueChange }
  | { kind: "error"; source: Source; message: string; fileProblem: boolean };

const titleOf = (source: Source): string => (source.kind === "sample" ? source.scenario.title : filesTitle(source.files));

/** ?sample=messy opens straight on that sample's results, so a link to them works. */
const sampleInUrl = (): Scenario | undefined => SCENARIOS.find((s) => s.id === new URLSearchParams(location.search).get("sample"));

export function App() {
  const [view, setView] = useState<View>({ kind: "home" });

  // Start Python in the background straight away, so a click is quick.
  useEffect(() => engine.preload(), []);

  const run = useCallback(async (source: Source, push = true) => {
    setView({ kind: "running", source });
    if (push) {
      // A sample gets a shareable link. Somebody's own files never go in the
      // address bar, but Back should still return to the start.
      history.pushState(null, "", source.kind === "sample" ? `?sample=${source.scenario.id}` : `${location.pathname}#results`);
    }
    try {
      const outcome =
        source.kind === "sample" ? await engine.run(source.scenario.rules, source.rules) : await engine.runFiles(source.files, source.rules);
      setView({ kind: "results", source, outcome });
      window.scrollTo({ top: 0 });
    } catch (err) {
      // A rules file dropped in with the data that can't run is the
      // visitor's to fix, like a damaged file: say what's wrong with it.
      const rulesFile = err instanceof RulesProblem;
      setView({
        kind: "error",
        source,
        message: rulesFile ? `The rules file cannot run as it is: ${err.problems.join(" ")}` : err instanceof Error ? err.message : String(err),
        fileProblem: err instanceof FileProblem || rulesFile,
      });
    }
  }, []);

  /**
   * Runs the same files or sample with edited rules, staying on the results
   * page. Resolves to the problems with the rules, or null once the new
   * results are showing.
   */
  const runRules = useCallback(async (source: Source, rules: string, previous: AuditOutcome): Promise<string[] | null> => {
    try {
      const outcome =
        source.kind === "sample" ? await engine.run(source.scenario.rules, rules) : await engine.runFiles(source.files, rules);
      const change = diffIssues(previous.report.issues, outcome.report.issues);
      setView({ kind: "results", source: { ...source, rules }, outcome, change });
      return null;
    } catch (err) {
      if (err instanceof RulesProblem) return err.problems;
      return [err instanceof Error ? err.message : String(err)];
    }
  }, []);

  const goHome = useCallback(() => {
    if (location.search || location.hash) history.pushState(null, "", location.pathname);
    setView({ kind: "home" });
  }, []);

  useEffect(() => {
    const fromUrl = sampleInUrl();
    if (fromUrl) void run({ kind: "sample", scenario: fromUrl }, false);
    const onPop = () => {
      const s = sampleInUrl();
      if (s) void run({ kind: "sample", scenario: s }, false);
      else setView({ kind: "home" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [run]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header onHome={goHome} />
      <div className="flex-1">
        {view.kind === "results" ? (
          <Results
            title={titleOf(view.source)}
            backLabel={view.source.kind === "sample" ? "All samples" : "Start again"}
            outcome={view.outcome}
            onBack={goHome}
            onRerun={() => run(view.source, false)}
            onRunRules={(rules) => runRules(view.source, rules, view.outcome)}
            change={view.change}
            onResetRules={view.source.kind === "sample" && view.source.rules ? () => run({ kind: "sample", scenario: (view.source as { scenario: Scenario }).scenario }, false) : undefined}
          />
        ) : (
          <Home onRun={(scenario) => run({ kind: "sample", scenario })} onFiles={(files) => run({ kind: "upload", files })} />
        )}
      </div>
      <Footer />
      {view.kind === "running" && <RunningPanel title={titleOf(view.source)} />}
      {view.kind === "error" && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-slate-900/30 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-label={view.fileProblem ? "This file could not be checked" : "The audit could not run"}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
            {view.fileProblem ? (
              <>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <FileWarning className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-semibold">This file could not be checked</h2>
                <p className="mt-1 text-sm text-slate-600">{view.message}</p>
              </>
            ) : (
              <>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600">
                  <TriangleAlert className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-semibold">The audit could not run</h2>
                <p className="mt-1 text-sm text-slate-600">
                  The checker did not start in this browser. Check your connection and try again; it needs to download once.
                </p>
                <p className="mt-3 rounded-lg bg-slate-50 p-3 font-mono text-xs break-words text-slate-500">{view.message}</p>
              </>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={goHome} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                {view.fileProblem ? "Choose another file" : "Back"}
              </button>
              {!view.fileProblem && (
                <button
                  type="button"
                  onClick={() => run(view.source, false)}
                  className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
