import type { AuditOutcome } from "../lib/types";

/** Where the engine is in starting up, in the order it happens. */
export type EngineStep = "python" | "packages" | "engine" | "ready";

/** A visitor's file, as bytes; it is read in the browser and never uploaded. */
export interface FileData {
  name: string;
  data: ArrayBuffer;
}

export type WorkerRequest =
  | { type: "init" }
  | { type: "run"; id: number; rules: string }
  | { type: "runFiles"; id: number; files: FileData[] };

export type WorkerResponse =
  | { type: "progress"; step: EngineStep }
  | { type: "result"; id: number; outcome: AuditOutcome }
  /**
   * kind "file" is a problem with the visitor's file (wrong type, damaged),
   * which they can fix; anything else is the engine failing to start or run.
   */
  | { type: "error"; id?: number; message: string; kind?: "file" | "engine" };
