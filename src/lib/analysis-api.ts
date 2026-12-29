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

function isExtractionResult(data: unknown): data is ExtractionResult {
  if (typeof data !== "object" || data === null) return false;
  const record = data as Record<string, unknown>;
  return (
    Array.isArray(record.extraction_warnings) &&
    extractionSections.every(({ key }) => Array.isArray(record[key]))
  );
}

function toApiError(data: unknown): AnalysisApiError {
  const error = (data as { error?: { message?: unknown; retryable?: unknown } } | null)?.error;
  return typeof error?.message === "string"
    ? new AnalysisApiError(error.message, error.retryable === true)
    : new AnalysisApiError("The analysis failed. Try again.", true);
}

/** Sends the client's text, unchanged, to the backend. Rejects with an AbortError if cancelled. */
export async function extractRequirements(
  request: string,
  signal: AbortSignal,
): Promise<ExtractionResult> {
  let response: Response;
  let data: unknown;

  try {
    response = await fetch(`${API_URL}/api/analysis/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request }),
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
  if (!isExtractionResult(data)) {
    throw new AnalysisApiError("The analysis service sent a result that could not be read. Try again.", true);
  }
  return data;
}
