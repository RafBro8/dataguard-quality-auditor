/// <reference lib="webworker" />
/**
 * Runs DataGuard's own Python engine in the browser, via Pyodide (Python
 * compiled to WebAssembly), in a worker so the page never freezes while
 * Python starts or an audit runs. Nothing is sent to a server: the files
 * being checked stay on the visitor's computer.
 */
import type { WorkerRequest, WorkerResponse } from "./protocol";

const PYODIDE_VERSION = "0.29.5";
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const ENGINE_URL = new URL(`${import.meta.env.BASE_URL}engine/`, self.location.origin);

interface Pyodide {
  loadPackage(name: string): Promise<void>;
  runPython(code: string): unknown;
  globals: { get(name: string): (...args: unknown[]) => string };
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void };
}

// The bridge between JavaScript and the engine: runs an audit and hands back
// the report, the engine's own HTML report, and every file's rows (so the UI
// can show the data with the problem cells marked).
const BRIDGE = `
import csv, json, sys
from pathlib import Path
sys.path.insert(0, "/app")
from dataguard.engine import load_config, run_audit
from dataguard.reporting import render_html_report, to_report_dict

def count_checks(config):
    checks = len(config.get("reconciliation_rules", []))
    for cfg in config.get("datasets", {}).values():
        checks += len(cfg.get("required_columns", [])) + (1 if cfg.get("primary_key") else 0)
        checks += sum(len(rules) for rules in (cfg.get("fields") or {}).values())
        checks += len(cfg.get("relationships", [])) + len(cfg.get("row_rules", []))
    return checks

def audit(rules_path):
    path = Path(rules_path)
    result = run_audit(path)
    config = load_config(path)
    base = path.parent.parent if path.parent.name == "rules" else path.parent
    datasets = {}
    for name, cfg in config.get("datasets", {}).items():
        with (base / cfg["source"]).open(newline="", encoding="utf-8") as f:
            rows = list(csv.reader(f))
        datasets[name] = {"source": cfg["source"], "columns": rows[0] if rows else [], "rows": rows[1:]}
    return json.dumps({
        "report": to_report_dict(result),
        "html": render_html_report(result),
        "datasets": datasets,
        "checkCount": count_checks(config),
    })
`;

const post = (msg: WorkerResponse) => self.postMessage(msg);

let booting: Promise<Pyodide> | null = null;

async function boot(): Promise<Pyodide> {
  post({ type: "progress", step: "python" });
  const { loadPyodide } = (await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`)) as {
    loadPyodide: (opts: { indexURL: string }) => Promise<Pyodide>;
  };
  const py = await loadPyodide({ indexURL: PYODIDE_URL });

  post({ type: "progress", step: "packages" });
  await py.loadPackage("pyyaml");

  post({ type: "progress", step: "engine" });
  const manifest = (await (await fetch(new URL("manifest.json", ENGINE_URL))).json()) as { files: string[] };
  await Promise.all(
    manifest.files.map(async (file) => {
      const text = await (await fetch(new URL(file, ENGINE_URL))).text();
      py.FS.mkdirTree(`/app/${file.split("/").slice(0, -1).join("/")}`);
      py.FS.writeFile(`/app/${file}`, text);
    }),
  );
  py.runPython(BRIDGE);

  post({ type: "progress", step: "ready" });
  return py;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    booting ??= boot();
    const py = await booting;
    if (msg.type === "run") {
      const started = performance.now();
      const out = JSON.parse(py.globals.get("audit")(`/app/${msg.rules}`));
      post({ type: "result", id: msg.id, outcome: { ...out, durationMs: Math.round(performance.now() - started) } });
    }
  } catch (err) {
    booting = null; // let the next request try again from scratch
    post({ type: "error", id: msg.type === "run" ? msg.id : undefined, message: err instanceof Error ? err.message : String(err) });
  }
};
