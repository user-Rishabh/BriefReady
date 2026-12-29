import { useCallback, useEffect, useRef, useState } from "react";

import { AnalysisApiError, classifyRequirements, extractRequirements } from "@/lib/analysis-api";
import type { ClassificationResult } from "@/types/classification";
import type { ExtractionResult } from "@/types/extraction";

export interface AnalysedRequest {
  projectName: string;
  request: string;
}

export type ExtractionState =
  | { status: "idle" }
  | { status: "loading"; input: AnalysedRequest }
  | { status: "error"; input: AnalysedRequest; message: string; retryable: boolean }
  | {
      status: "success";
      input: AnalysedRequest;
      result: ExtractionResult;
      classification: ClassificationState;
    };

export type ClassificationState =
  | { status: "loading" }
  | { status: "error"; message: string; retryable: boolean };

type OnClassified = (
  input: AnalysedRequest,
  extraction: ExtractionResult,
  classification: ClassificationResult,
) => void;

function describeError(error: unknown) {
  return error instanceof AnalysisApiError
    ? { message: error.message, retryable: error.retryable }
    : { message: "The analysis failed. Try again.", retryable: true };
}

/** Runs both analysis steps. onClassified must leave the page. Until then, the analysis still shows as running. */
export function useExtraction(onClassified: OnClassified) {
  const [state, setState] = useState<ExtractionState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  // Next.js keeps a page's state after the user leaves it, so a stopped analysis must not stay "loading".
  useEffect(
    () => () => {
      controllerRef.current?.abort();
      setState({ status: "idle" });
    },
    [],
  );

  const startRequest = useCallback(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    return controller;
  }, []);

  /** Runs on its own as well, so that a failed classification does not repeat the extraction. */
  const classify = useCallback(
    async (input: AnalysedRequest, result: ExtractionResult) => {
      const controller = startRequest();
      const show = (classification: ClassificationState) =>
        setState({ status: "success", input, result, classification });
      show({ status: "loading" });

      try {
        const classified = await classifyRequirements(input.request, result, controller.signal);
        if (controller.signal.aborted) return;
        onClassified(input, result, classified);
      } catch (error) {
        if (!controller.signal.aborted) show({ status: "error", ...describeError(error) });
      }
    },
    [onClassified, startRequest],
  );

  const analyse = useCallback(async (input: AnalysedRequest) => {
    const controller = startRequest();
    setState({ status: "loading", input });

    try {
      const result = await extractRequirements(input.request, controller.signal);
      if (!controller.signal.aborted) await classify(input, result);
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({ status: "error", input, ...describeError(error) });
    }
  }, [classify, startRequest]);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState({ status: "idle" });
  }, []);

  return { state, analyse, classify, reset };
}
