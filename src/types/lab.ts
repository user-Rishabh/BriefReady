/** Mirrors backend/app/schemas/interpretation.py and collision.py, and adds what the browser keeps. */

export type RunNumber = 1 | 2 | 3;
export type InterpretationType = "explicit" | "inferred" | "unresolved";

export interface InterpretationItem {
  id: string;
  title: string;
  description: string;
  category: string;
  interpretation_type: InterpretationType;
  source_text: string | null;
  confidence: "high" | "medium" | "low";
}

export interface InterpretationRun {
  run_id: string;
  run_number: RunNumber;
  started_at: string;
  finished_at: string;
  settings: {
    provider: string;
    model: string;
    thinking_level: string;
    temperature: string;
    prompt_version: string;
    instructions_hash: string;
    schema_hash: string;
    request_hash: string;
  };
  output_hash: string;
  items: InterpretationItem[];
  warnings: { code: string; message: string }[];
}

export type DecisionStatus = "agree" | "same_guess" | "partially_agree" | "disagree" | "cannot_determine";

export interface Decision {
  id: string;
  title: string;
  category: string;
  status: DecisionStatus;
  doubt: "left_open" | "only_one_run" | "uncertain_match" | null;
  positions: {
    run_number: RunNumber;
    state: "decided" | "open" | "not_mentioned";
    descriptions: string[];
    interpretation_types: InterpretationType[];
    same_as: RunNumber[];
  }[];
  explanation: string;
  why: string;
  evidence: string[];
  question: string;
}

export interface ComparisonResult {
  info: { provider: string; model: string; prompt_version: string; compared_at: string };
  decisions: Decision[];
  score: Record<DecisionStatus, number> & { comparable: number; consistent: number };
  identical_runs: boolean;
}

export interface LabFailure {
  message: string;
  retryable: boolean;
}

export type RunStatus = "pending" | "running" | "completed" | "failed";

export interface LabRun {
  number: RunNumber;
  status: RunStatus;
  /** Every try, so that a failure stays in the history after a retry has worked. */
  attempts: { startedAt: string; finishedAt: string | null; error: string | null }[];
  failure: LabFailure | null;
  result: InterpretationRun | null;
}

/** Who settled a decision. The two are never shown as the same thing. */
export type ResolutionKind = "client_confirmed" | "my_decision";

export interface Finding {
  /** The user's wording, or null while the suggested question is used. */
  question: string | null;
  notes: string;
  /** True when the user wants to ask the client. Left out in sessions from before this choice existed. */
  asked?: boolean;
  resolution: { kind: ResolutionKind; answer: string; at: string; inBrief: boolean } | null;
}

/** One press of Run: three runs, their comparison and what the user made of it. */
export interface LabSession {
  id: string;
  startedAt: string;
  runs: LabRun[];
  comparison: { status: RunStatus; failure: LabFailure | null; result: ComparisonResult | null };
  findings: Record<string, Finding>;
}
