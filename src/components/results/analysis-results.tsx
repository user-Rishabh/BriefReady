"use client";

import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";

import { ClassificationReview } from "@/components/classification/classification-review";
import { ExtractionResults } from "@/components/results/extraction-results";
import { AnalysisError, AnalysisLoading } from "@/components/workspace/analysis-notice";
import type { ClassificationState } from "@/hooks/use-extraction";
import type { ReviewAction, ReviewItem } from "@/lib/review";
import type { ClassificationResult } from "@/types/classification";
import { extractionSections, type ExtractionResult } from "@/types/extraction";

interface AnalysisResultsProps {
  projectName: string;
  /** The client's message as it was analysed. */
  message: string;
  extraction: ExtractionResult;
  classification:
    | ClassificationState
    | {
        status: "success";
        result: ClassificationResult;
        items: ReviewItem[];
        dispatch: (action: ReviewAction) => void;
      };
  /** True when the text box no longer matches the analysed request. */
  outdated: boolean;
  /** Moves to the results when they have just arrived. */
  focusOnOpen: boolean;
  onRetryClassification?: () => void;
}

export function AnalysisResults({
  projectName,
  message,
  extraction,
  classification,
  outdated,
  focusOnOpen,
  onRetryClassification,
}: AnalysisResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pointCount = extractionSections.reduce((total, { key }) => total + extraction[key].length, 0);

  useEffect(() => {
    if (!focusOnOpen) return;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }, [focusOnOpen]);

  return (
    <section id="review" aria-labelledby="results-heading" className="mt-12 scroll-mt-24 border-t pt-10">
      <h2
        id="results-heading"
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-24 text-2xl font-bold tracking-tight break-words outline-none sm:text-3xl"
      >
        {projectName.trim() ? `Review of ${projectName.trim()}` : "Review of the request"}
      </h2>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        AI can misread a message. Open each point, compare it with the client&apos;s words and
        correct anything that is wrong.
      </p>
      {outdated && (
        <p className="mt-4 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
          You have changed the request since this analysis. Analyse it again to update the results.
        </p>
      )}

      <div role="status">
        {classification.status === "loading" && (
          <AnalysisLoading
            title="Sorting what is confirmed, unclear and missing"
            description="Each answer is checked against fixed rules before it is shown."
          />
        )}
      </div>
      <div role="alert">
        {classification.status === "error" && (
          <AnalysisError
            title="The points were found, but not sorted"
            message={classification.message}
            retryable={classification.retryable}
            onRetry={() => onRetryClassification?.()}
          />
        )}
      </div>
      {classification.status === "success" && (
        <ClassificationReview
          message={message}
          result={classification.result}
          items={classification.items}
          dispatch={classification.dispatch}
        />
      )}

      <details className="group/all mt-12 border-t pt-6" open={classification.status === "error" || undefined}>
        <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <h3 className="flex-1 text-xl font-semibold">
            All extracted points ({pointCount})
          </h3>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 text-muted-foreground transition-transform group-open/all:rotate-180"
          />
        </summary>
        <ExtractionResults message={message} result={extraction} />
      </details>
    </section>
  );
}
