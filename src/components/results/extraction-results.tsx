"use client";

import { useEffect, useRef } from "react";

import { RequirementItem } from "@/components/results/requirement-item";
import type { AnalysedRequest } from "@/hooks/use-extraction";
import { extractionSections, type ExtractionResult } from "@/types/extraction";

interface ExtractionResultsProps {
  input: AnalysedRequest;
  result: ExtractionResult;
  /** True when the text box no longer matches the analysed request. */
  outdated: boolean;
}

export function ExtractionResults({ input, result, outdated }: ExtractionResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const projectName = input.projectName.trim();
  const warnings = result.extraction_warnings;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }, [result]);

  return (
    <section aria-labelledby="results-heading" className="mt-12 border-t pt-10">
      <h2
        id="results-heading"
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-24 text-2xl font-bold tracking-tight break-words outline-none sm:text-3xl"
      >
        {projectName ? `What ${projectName} asks for` : "What the client asked for"}
      </h2>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        Select any point to see the exact words it came from. AI can misread a message, so check the
        points before you rely on them.
      </p>
      {outdated && (
        <p className="mt-4 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
          You have changed the request since this analysis. Analyse it again to update the results.
        </p>
      )}

      {extractionSections.map(({ key, title }) => (
        <section key={key} aria-labelledby={`section-${key}`} className="mt-9">
          <h3 id={`section-${key}`} className="text-lg font-semibold">
            {title}
          </h3>
          {result[key].length > 0 ? (
            <ul className="mt-3 divide-y rounded-lg border bg-card px-4 sm:px-5">
              {result[key].map((item) => (
                <li key={item.id}>
                  <RequirementItem item={item} message={input.request} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted-foreground">Nothing found in this message.</p>
          )}
        </section>
      ))}

      {warnings.length > 0 && (
        <section aria-labelledby="warnings-heading" className="mt-9">
          <h3 id="warnings-heading" className="text-lg font-semibold">
            Extraction warnings
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
            {warnings.map((warning, index) => (
              <li key={`${warning.code}-${index}`}>{warning.message}</li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
