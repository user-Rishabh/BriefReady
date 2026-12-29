"use client";

import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";

import { ClassificationReview } from "@/components/classification/classification-review";
import { ExtractionResults } from "@/components/results/extraction-results";
import { AnalysisError, AnalysisLoading } from "@/components/workspace/analysis-notice";
import type { AnalysedRequest, ClassificationState } from "@/hooks/use-extraction";
import { extractionSections, type ExtractionResult } from "@/types/extraction";

interface AnalysisResultsProps {
  input: AnalysedRequest;
  extraction: ExtractionResult;
  classification: ClassificationState;
  /** True when the text box no longer matches the analysed request. */
  outdated: boolean;
  onRetryClassification: () => void;
}

export function AnalysisResults({
  input,
  extraction,
  classification,
  outdated,
  onRetryClassification,
}: AnalysisResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const projectName = input.projectName.trim();
  const pointCount = extractionSections.reduce((total, { key }) => total + extraction[key].length, 0);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }, [extraction]);

  return (
    <section aria-labelledby="results-heading" className="mt-12 border-t pt-10">
      <h2
        id="results-heading"
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-24 text-2xl font-bold tracking-tight break-words outline-none sm:text-3xl"
      >
        {projectName ? `Review of ${projectName}` : "Review of the request"}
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
            onRetry={onRetryClassification}
          />
        )}
      </div>
      {classification.status === "success" && (
        <ClassificationReview
          message={input.request}
          result={classification.result}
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
        <ExtractionResults message={input.request} result={extraction} />
      </details>
    </section>
  );
}
