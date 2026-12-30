import type { AlternativesResult, BlueprintCollision, GeneratedBlueprint, ProjectCategory } from "@/types/blueprint";
import type { GeneratedBrief, MessageInput, MessageLength, MessageResult, ReviewedItem } from "@/types/brief";
import type { ClassificationResult } from "@/types/classification";
import type { ComparisonResult, InterpretationRun, RunNumber } from "@/types/lab";
import { extractionSections, type ExtractionResult } from "@/types/extraction";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

/** Longer than the backend's own limit, which allows two AI attempts. */
const TIMEOUT_MS = 95_000;

export class AnalysisApiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "AnalysisApiError";
  }
}

export interface ServiceHealth {
  /** False when the backend has no AI key. */
  aiConfigured: boolean;
}

/** Resolves to null when the backend cannot be reached. */
export async function checkService(signal: AbortSignal): Promise<ServiceHealth | null> {
  try {
    const response = await fetch(`${API_URL}/health`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    const data = (await response.json()) as { ai_configured?: unknown };
    return response.ok ? { aiConfigured: data.ai_configured === true } : null;
  } catch {
    return null;
  }
}

function isExtractionResult(data: unknown): data is ExtractionResult {
  if (typeof data !== "object" || data === null) return false;
  const record = data as Record<string, unknown>;
  return (
    Array.isArray(record.extraction_warnings) &&
    extractionSections.every(({ key }) => Array.isArray(record[key]))
  );
}

function isClassificationResult(data: unknown): data is ClassificationResult {
  if (typeof data !== "object" || data === null) return false;
  const record = data as Record<string, unknown>;
  return ["confirmed", "unclear", "missing", "clarification_questions", "validation_warnings"].every(
    (key) => Array.isArray(record[key]),
  );
}

function isGeneratedBrief(data: unknown): data is GeneratedBrief {
  if (typeof data !== "object" || data === null) return false;
  const record = data as Record<string, unknown>;
  return (
    typeof record.title === "string" &&
    typeof record.messages === "object" &&
    ["entries", "deliverables", "waiting_deliverables", "questions"].every((key) => Array.isArray(record[key]))
  );
}

function isMessageResult(data: unknown): data is MessageResult {
  return typeof (data as MessageResult | null)?.message === "string";
}

function isInterpretationRun(data: unknown): data is InterpretationRun {
  const run = data as InterpretationRun | null;
  return typeof run?.run_id === "string" && Array.isArray(run.items) && typeof run.settings === "object";
}

function isComparisonResult(data: unknown): data is ComparisonResult {
  const result = data as ComparisonResult | null;
  return Array.isArray(result?.decisions) && typeof result.score === "object";
}

function toApiError(data: unknown): AnalysisApiError {
  const error = (data as { error?: { message?: unknown; retryable?: unknown } } | null)?.error;
  return typeof error?.message === "string"
    ? new AnalysisApiError(error.message, error.retryable === true)
    : new AnalysisApiError("The analysis failed. Try again.", true);
}

/** Rejects with an AbortError if cancelled, and with an AnalysisApiError for everything else. */
async function post<T>(
  path: string,
  body: object,
  isExpected: (data: unknown) => data is T,
  signal: AbortSignal,
): Promise<T> {
  let response: Response;
  let data: unknown;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
    data = await response.json().catch(() => null);
  } catch (error) {
    if (signal.aborted) throw error;
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new AnalysisApiError("The analysis took too long. Try again.", true);
    }
    throw new AnalysisApiError(
      "Could not reach the analysis service. Check that the backend is running, then try again.",
      true,
    );
  }

  if (!response.ok) throw toApiError(data);
  if (!isExpected(data)) {
    throw new AnalysisApiError("The analysis service sent a result that could not be read. Try again.", true);
  }
  return data;
}

/** Sends the client's text, unchanged, to the backend. */
export function extractRequirements(request: string, signal: AbortSignal) {
  return post("/api/analysis/extract", { request }, isExtractionResult, signal);
}

export function classifyRequirements(
  request: string,
  extraction: ExtractionResult,
  signal: AbortSignal,
) {
  return post("/api/analysis/classify", { request, extraction }, isClassificationResult, signal);
}

/** Builds a brief from the reviewed points. The backend does not use AI for this. */
export function generateBrief(
  request: string,
  projectName: string,
  items: ReviewedItem[],
  signal: AbortSignal,
) {
  return post("/api/brief/generate", { request, project_name: projectName, items }, isGeneratedBrief, signal);
}

/** Builds the client message again. AI is used only when reword is true. */
export function writeClientMessage(
  input: MessageInput,
  length: MessageLength,
  reword: boolean,
  signal: AbortSignal,
) {
  return post("/api/brief/message", { ...input, length, reword }, isMessageResult, signal);
}

/** Makes one interpretation. Only the client's message is sent, so earlier results cannot influence it. */
export function runInterpretation(request: string, sessionId: string, runNumber: RunNumber, signal: AbortSignal) {
  const body = { request, session_id: sessionId, run_number: runNumber };
  return post("/api/interpretation/run", body, isInterpretationRun, signal);
}

export function compareInterpretations(request: string, runs: InterpretationRun[], signal: AbortSignal) {
  return post("/api/interpretation/compare", { request, runs }, isComparisonResult, signal);
}

function isGeneratedBlueprint(data: unknown): data is GeneratedBlueprint {
  const bp = data as GeneratedBlueprint | null;
  return (
    typeof bp?.project_category === "string" &&
    Array.isArray(bp?.containers) &&
    Array.isArray(bp?.elements) &&
    typeof bp?.summary === "object"
  );
}

function isAlternativesResult(data: unknown): data is AlternativesResult {
  const res = data as AlternativesResult | null;
  return (
    typeof res?.element_id === "string" &&
    Array.isArray(res?.alternatives) &&
    Array.isArray(res?.comparison)
  );
}

export function generateBlueprint(
  request: string,
  projectName: string,
  items: ReviewedItem[],
  collisions: BlueprintCollision[],
  signal: AbortSignal,
) {
  return post(
    "/api/blueprint/generate",
    { request, project_name: projectName, items, collisions },
    isGeneratedBlueprint,
    signal,
  );
}

export function refreshBlueprint(
  request: string,
  projectName: string,
  items: ReviewedItem[],
  collisions: BlueprintCollision[],
  signal: AbortSignal,
) {
  return post(
    "/api/blueprint/refresh",
    { request, project_name: projectName, items, collisions },
    isGeneratedBlueprint,
    signal,
  );
}

export function fetchAlternatives(
  input: {
    request: string;
    element_id: string;
    title: string;
    description: string;
    category: string;
    source_text: string | null;
    project_category: ProjectCategory;
    use_ai?: boolean;
  },
  signal: AbortSignal,
) {
  return post("/api/blueprint/alternatives", input, isAlternativesResult, signal);
}
