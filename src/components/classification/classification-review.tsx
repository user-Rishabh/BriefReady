"use client";

import { useReducer } from "react";

import { ReviewCard } from "@/components/classification/review-card";
import { StatusBadge } from "@/components/landing/status-badge";
import { WarningList } from "@/components/results/warning-list";
import { Button } from "@/components/ui/button";
import { currentValues, reviewReducer, startReview } from "@/lib/review";
import type { ClassificationResult } from "@/types/classification";
import type { RequirementStatus } from "@/types/requirement";

const sections: { status: RequirementStatus; description: string; empty: string }[] = [
  {
    status: "confirmed",
    description: "The client said this clearly.",
    empty: "Nothing is confirmed yet.",
  },
  {
    status: "unclear",
    description: "The client mentioned this, but it can mean different things.",
    empty: "Nothing is unclear.",
  },
  {
    status: "missing",
    description: "The client did not mention this, and it may affect the work.",
    empty: "No relevant gaps were found.",
  },
];

interface ClassificationReviewProps {
  message: string;
  result: ClassificationResult;
}

export function ClassificationReview({ message, result }: ClassificationReviewProps) {
  const [items, dispatch] = useReducer(reviewReducer, result, startReview);
  const visible = items.filter((item) => !item.removed);
  const removed = items.filter((item) => item.removed);
  const withStatus = (status: RequirementStatus) =>
    visible.filter((item) => currentValues(item).classification === status);
  const needsReview = visible.filter(
    (item) => item.original.needs_review && !item.checked && !item.edits,
  ).length;

  return (
    <>
      <ul aria-label="Totals" className="mt-7 grid grid-cols-3 divide-x rounded-lg border bg-card">
        {sections.map(({ status }) => (
          <li key={status}>
            <a
              href={`#${status}`}
              className="flex h-full flex-col items-start gap-1.5 rounded-lg px-2.5 py-4 max-sm:[&_svg]:hidden sm:px-5"
            >
              <span className="text-3xl leading-none font-bold">{withStatus(status).length}</span>
              <StatusBadge status={status} />
            </a>
          </li>
        ))}
      </ul>
      {needsReview > 0 && (
        <p className="mt-3 text-unclear">
          {needsReview === 1 ? "1 point needs" : `${needsReview} points need`} your review, because a
          rule did not accept the AI&apos;s answer.
        </p>
      )}
      <p className="mt-3 text-muted-foreground">
        Your changes stay on this page until you analyse again or refresh.
      </p>

      {sections.map(({ status, description, empty }) => {
        const group = withStatus(status);
        return (
          <section key={status} id={status} aria-labelledby={`${status}-heading`} className="mt-10 scroll-mt-24">
            <h3 id={`${status}-heading`} className="flex items-center gap-3 text-xl font-semibold">
              <span className="capitalize">{status}</span>
              <span className="text-muted-foreground">{group.length}</span>
            </h3>
            <p className="mt-1 text-muted-foreground">{description}</p>
            {group.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {group.map((item) => (
                  <li key={item.original.id}>
                    <ReviewCard item={item} message={message} dispatch={dispatch} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4">{empty}</p>
            )}
            {status === "missing" && removed.length > 0 && (
              <div className="mt-4">
                <p className="font-semibold">Removed by you</p>
                <ul className="mt-1">
                  {removed.map(({ original }) => (
                    <li key={original.id} className="flex items-center justify-between gap-3 py-1">
                      <span className="min-w-0 break-words text-muted-foreground line-through">
                        {original.title}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => dispatch({ type: "restore", id: original.id })}
                      >
                        Restore<span className="sr-only"> {original.title}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        );
      })}

      <WarningList title="What the rules changed" warnings={result.validation_warnings} />
    </>
  );
}
