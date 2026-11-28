import type { AuditOutcome } from "../lib/types";

/** Where the engine is in starting up, in the order it happens. */
export type EngineStep = "python" | "packages" | "engine" | "ready";

export type WorkerRequest = { type: "init" } | { type: "run"; id: number; rules: string };

export type WorkerResponse =
  | { type: "progress"; step: EngineStep }
  | { type: "result"; id: number; outcome: AuditOutcome }
  | { type: "error"; id?: number; message: string };
