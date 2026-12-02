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
  /** rules: a sample's rules file; rulesText: the visitor's edit of it, to run instead. */
  | { type: "run"; id: number; rules: string; rulesText?: string }
  /** rules: YAML or JSON to check with; leave out to use a dropped-in rules file or the suggestions. */
  | { type: "runFiles"; id: number; files: FileData[]; rules?: string };

export type WorkerResponse =
  | { type: "progress"; step: EngineStep }
  /** What a running check is doing right now, in words, for the running panel. */
  | { type: "phase"; text: string }
  | { type: "result"; id: number; outcome: AuditOutcome }
  /**
   * kind "file" is a problem with the visitor's file (wrong type, damaged)
   * and "rules" with the rules they wrote, both of which they can fix;
   * anything else is the engine failing to start or run.
   */
  | { type: "error"; id?: number; message: string; kind?: "file" | "rules" | "engine"; problems?: string[] };
