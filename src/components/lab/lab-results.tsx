"use client";

import { useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";

import { DecisionView } from "@/components/lab/decision-view";
import { Button } from "@/components/ui/button";
import { isDifference, isHandled } from "@/lib/lab";
import { cn } from "@/lib/utils";
import type { ComparisonResult, Decision, LabSession } from "@/types/lab";
import type { Project } from "@/types/project";

interface LabResultsProps {
  project: Project;
  session: LabSession;
  result: ComparisonResult;
}

const groups = [
  {
    status: "same_guess",
    title: "Same guess, not confirmed",
    help: "All three readings assumed the same, but your client did not say it.",
  },
  { status: "cannot_determine", title: "Cannot determine", help: "There was not enough to compare. These are not counted." },
  { status: "agree", title: "Agree", help: "All three readings match, and the client's words support it." },
] as const;

/** Differences first. Everything else waits in closed groups below. */
export function LabResults({ project, session, result }: LabResultsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { decisions, score } = result;
  const differences = decisions.filter(isDifference);
  const open = differences.filter((decision) => !isHandled(session, decision));
  // Chosen once, so that the page does not jump away from a point as soon as it is handled.
  const [selectedId, setSelectedId] = useState(() => (open.at(0) ?? differences.at(0))?.id);
  const selected = decisions.find(({ id }) => id === selectedId);
  const next = selected && isHandled(session, selected) ? open.at(0) : undefined;

  function select({ id }: Decision) {
    setSelectedId(id);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  return (
    <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-6 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <h3 className="text-center text-2xl font-bold tracking-tight">
          {differences.length === 0
            ? "No differences found"
            : differences.length === 1
              ? "1 thing could be built differently"
              : `${differences.length} things could be built differently`}
        </h3>
        <p className="mt-1 text-center text-muted-foreground">
          {score.consistent} of {score.comparable} decisions were understood the same way.
          {differences.length === 0 && " This does not prove that the message is complete."}
        </p>

        {differences.length > 0 && (
          <ul aria-label="Differences" className="mt-3 flex gap-2 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-1 sm:flex-wrap sm:justify-center">
            {differences.map((decision) => {
              const handled = isHandled(session, decision);
              return (
                <li key={decision.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={decision === selected}
                    onClick={() => select(decision)}
                    className={cn(
                      "flex min-h-10 items-center gap-2 rounded-full border border-input bg-card px-4 transition-colors hover:bg-accent",
                      decision === selected && "border-primary bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {handled && <Check aria-hidden="true" className="size-4 shrink-0 animate-pop" />}
                    {decision.title}
                    {handled && <span className="sr-only">, handled</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {selected && (
          <div
            key={selected.id}
            aria-live="polite"
            className="mt-3 animate-point overflow-hidden rounded-lg border bg-card p-4 sm:p-5"
          >
            <DecisionView project={project} session={session} decision={selected} />
            {next && (
              <div className="mt-4 text-center">
                <Button type="button" onClick={() => select(next)}>
                  Next: {next.title}
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 space-y-2">
          {groups.map(({ status, title, help }) => {
            const items = decisions.filter((decision) => decision.status === status);
            if (items.length === 0) return null;
            return (
              <details key={status} className="rounded-lg border bg-card px-4">
                <summary className="cursor-pointer py-3 font-semibold">
                  {title} <span className="font-normal text-muted-foreground tabular-nums">{items.length}</span>
                </summary>
                <p className="text-muted-foreground">{help}</p>
                <ul className="mt-2 mb-3 divide-y border-t">
                  {items.map((decision) => (
                    <li key={decision.id}>
                      <button
                        type="button"
                        onClick={() => select(decision)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left hover:bg-accent"
                      >
                        <span className="min-w-0 break-words">{decision.title}</span>
                        {isHandled(session, decision) ? (
                          <Check aria-label="Handled" className="size-4 shrink-0 text-primary" />
                        ) : (
                          <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}
