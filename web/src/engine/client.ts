import type { AuditOutcome } from "../lib/types";
import type { EngineStep, WorkerRequest, WorkerResponse } from "./protocol";

/**
 * The page's handle on the engine worker. Starting Python takes a few
 * seconds the first time (it downloads once, then the browser caches it), so
 * the app calls preload() as soon as it opens; by the time someone clicks
 * "Run", it's usually ready.
 */
type Listener = (step: EngineStep) => void;

/** The visitor's file couldn't be read: their problem to fix, not a crash. */
export class FileProblem extends Error {}

/** The rules can't run as written; each problem is a sentence to show. */
export class RulesProblem extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(problems.join("; "));
    this.problems = problems;
  }
}

let worker: Worker | null = null;
let step: EngineStep | null = null;
let nextId = 1;
const listeners = new Set<Listener>();
let phase: string | null = null;
const phaseListeners = new Set<(text: string | null) => void>();
const setPhase = (text: string | null) => {
  phase = text;
  for (const l of phaseListeners) l(text);
};
const pending = new Map<number, { resolve: (o: AuditOutcome) => void; reject: (e: Error) => void }>();

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const msg = event.data;
    if (msg.type === "phase") {
      setPhase(msg.text);
    } else if (msg.type === "progress") {
      step = msg.step;
      for (const l of listeners) l(msg.step);
    } else if (msg.type === "result") {
      pending.get(msg.id)?.resolve(msg.outcome);
      pending.delete(msg.id);
    } else if (msg.type === "error") {
      const error =
        msg.kind === "rules"
          ? new RulesProblem(msg.problems ?? [msg.message])
          : msg.kind === "file"
            ? new FileProblem(msg.message)
            : new Error(msg.message);
      if (msg.id !== undefined) {
        pending.get(msg.id)?.reject(error);
        pending.delete(msg.id);
      } else {
        for (const p of pending.values()) p.reject(error);
        pending.clear();
      }
    }
  };
  return worker;
}

const send = (msg: WorkerRequest, transfer: Transferable[] = []) => ensureWorker().postMessage(msg, transfer);

function request(build: (id: number) => [WorkerRequest, Transferable[]]): Promise<AuditOutcome> {
  const id = nextId++;
  setPhase(null); // a new run starts with no progress line from the last one
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    send(...build(id));
  });
}

export const engine = {
  /** Starts Python in the background, if it isn't already. */
  preload(): void {
    if (!worker) send({ type: "init" });
  },
  /** The latest start-up step, or null before anything has happened. */
  get step(): EngineStep | null {
    return step;
  },
  onStep(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** What the running check is doing, in words; null before it says. */
  get phase(): string | null {
    return phase;
  },
  onPhase(listener: (text: string | null) => void): () => void {
    phaseListeners.add(listener);
    return () => phaseListeners.delete(listener);
  },
  /**
   * Runs a sample with its rules file (a path inside the engine folder), or
   * with the visitor's edited version of those rules (YAML or JSON).
   */
  run(rules: string, rulesText?: string): Promise<AuditOutcome> {
    return request((id) => [{ type: "run", id, rules, rulesText }, []]);
  },
  /**
   * Checks the visitor's own files: with the given rules (YAML or JSON), or
   * a rules file among the files, or else checks the engine picks from the
   * data. The bytes go to the worker on this computer and nowhere else.
   */
  async runFiles(files: File[], rules?: string): Promise<AuditOutcome> {
    const data = await Promise.all(files.map(async (f) => ({ name: f.name, data: await f.arrayBuffer() })));
    return request((id) => [{ type: "runFiles", id, files: data, rules }, data.map((d) => d.data)]);
  },
};
