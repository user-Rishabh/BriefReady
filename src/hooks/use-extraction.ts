import { useCallback, useEffect, useRef, useState } from "react";

import { AnalysisApiError, extractRequirements } from "@/lib/analysis-api";
import type { ExtractionResult } from "@/types/extraction";

export interface AnalysedRequest {
  projectName: string;
  request: string;
}

export type ExtractionState =
  | { status: "idle" }
  | { status: "loading"; input: AnalysedRequest }
  | { status: "error"; input: AnalysedRequest; message: string; retryable: boolean }
  | { status: "success"; input: AnalysedRequest; result: ExtractionResult };

export function useExtraction() {
  const [state, setState] = useState<ExtractionState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const analyse = useCallback(async (input: AnalysedRequest) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ status: "loading", input });

    try {
      const result = await extractRequirements(input.request, controller.signal);
      if (!controller.signal.aborted) setState({ status: "success", input, result });
    } catch (error) {
      if (controller.signal.aborted) return;
      const known = error instanceof AnalysisApiError;
      setState({
        status: "error",
        input,
        message: known ? error.message : "The analysis failed. Try again.",
        retryable: known ? error.retryable : true,
      });
    }
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setState({ status: "idle" });
  }, []);

  return { state, analyse, reset };
}
