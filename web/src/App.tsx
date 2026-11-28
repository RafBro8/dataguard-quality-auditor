import { useCallback, useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { engine } from "./engine/client";
import { SCENARIOS, type Scenario } from "./lib/scenarios";
import type { AuditOutcome } from "./lib/types";
import { Footer, Header } from "./components/Chrome";
import { RunningPanel } from "./components/RunningPanel";
import { Home } from "./pages/Home";
import { Results } from "./pages/Results";

type View =
  | { kind: "home" }
  | { kind: "running"; scenario: Scenario }
  | { kind: "results"; scenario: Scenario; outcome: AuditOutcome }
  | { kind: "error"; scenario: Scenario; message: string };

/** ?sample=messy opens straight on that sample's results, so a link to them works. */
const sampleInUrl = (): Scenario | undefined => SCENARIOS.find((s) => s.id === new URLSearchParams(location.search).get("sample"));

export function App() {
  const [view, setView] = useState<View>({ kind: "home" });

  // Start Python in the background straight away, so a click is quick.
  useEffect(() => engine.preload(), []);

  const run = useCallback(async (scenario: Scenario, push = true) => {
    setView({ kind: "running", scenario });
    if (push) history.pushState(null, "", `?sample=${scenario.id}`);
    try {
      const outcome = await engine.run(scenario.rules);
      setView({ kind: "results", scenario, outcome });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setView({ kind: "error", scenario, message: err instanceof Error ? err.message : String(err) });
    }
  }, []);

  const goHome = useCallback(() => {
    if (location.search) history.pushState(null, "", location.pathname + location.hash);
    setView({ kind: "home" });
  }, []);

  useEffect(() => {
    const fromUrl = sampleInUrl();
    if (fromUrl) void run(fromUrl, false);
    const onPop = () => {
      const s = sampleInUrl();
      if (s) void run(s, false);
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
          <Results scenario={view.scenario} outcome={view.outcome} onBack={goHome} onRerun={() => run(view.scenario, false)} />
        ) : (
          <Home onRun={(s) => run(s)} />
        )}
      </div>
      <Footer />
      {view.kind === "running" && <RunningPanel title={view.scenario.title} />}
      {view.kind === "error" && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/30 p-4 backdrop-blur-sm" role="alertdialog" aria-label="The audit couldn't run">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600">
              <TriangleAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">The audit couldn't run</h2>
            <p className="mt-1 text-sm text-slate-600">
              The checker didn't start in this browser. Check your connection and try again; it needs to download once.
            </p>
            <p className="mt-3 rounded-lg bg-slate-50 p-3 font-mono text-xs break-words text-slate-500">{view.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={goHome} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Back
              </button>
              <button type="button" onClick={() => run(view.scenario, false)} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
                Try again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
