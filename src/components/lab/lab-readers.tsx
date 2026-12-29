import { BookOpen, Check, CircleAlert, LoaderCircle } from "lucide-react";

import { Branches } from "@/components/lab/branches";
import { progressOf } from "@/components/lab/run-progress";
import { cn } from "@/lib/utils";
import type { LabSession } from "@/types/lab";

interface LabReadersProps {
  message: string;
  /** Null before the first run. */
  session: LabSession | null;
}

const statusText = { pending: "Pending", running: "Running", completed: "Completed", failed: "Failed" } as const;

/** The client's message and its three readers. It shows only what has really happened. */
export function LabReaders({ message, session }: LabReadersProps) {
  const { runs, comparison } = progressOf(session);
  const reading = runs.some(({ status }) => status === "running");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="relative mx-auto max-w-xl overflow-hidden rounded-lg border bg-card">
        <p className="px-5 pt-4 text-sm text-muted-foreground">Your client&apos;s message</p>
        <div className="px-5 pt-1 pb-4">
          <p className="line-clamp-4 leading-relaxed break-words whitespace-pre-line">{message}</p>
        </div>
        {reading && (
          <div
            aria-hidden="true"
            style={{ "--reading-height": "9rem" } as React.CSSProperties}
            className="absolute inset-x-0 top-0 h-8 animate-[reading_2.4s_ease-in-out_infinite_alternate] bg-highlight/50 mix-blend-multiply"
          />
        )}
      </div>
      <Branches />
      <ol aria-label="Readings" role="status" className="grid gap-2 sm:grid-cols-3">
        {runs.map(({ number, status, failure }) => (
          <li
            key={number}
            className={cn(
              "flex items-center gap-3 rounded-lg border bg-card px-4 py-3 transition-colors sm:flex-col sm:py-5 sm:text-center",
              status === "running" && "border-primary",
              status === "completed" && "border-primary/40 bg-primary-surface",
              status === "failed" && "border-destructive",
            )}
          >
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full border border-input",
                status === "completed" && "animate-pop border-primary bg-primary text-primary-foreground",
                status === "failed" && "border-destructive text-destructive",
                status === "running" && "border-primary text-primary",
              )}
            >
              {status === "completed" ? (
                <Check aria-hidden="true" className="size-5" />
              ) : status === "failed" ? (
                <CircleAlert aria-hidden="true" className="size-5" />
              ) : status === "running" ? (
                <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
              ) : (
                <BookOpen aria-hidden="true" className="size-5 text-muted-foreground" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">Reading {number}</span>
              <span className="block text-sm text-muted-foreground">
                {session ? statusText[status] : "Sees only the message"}
                {failure && `. ${failure.message}`}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {session && (
        <p role="status" className="mt-4 text-center text-muted-foreground">
          {comparison.status === "running"
            ? "Comparing the three readings"
            : comparison.status === "failed"
              ? `The comparison failed. ${comparison.failure?.message ?? ""}`
              : runs.some(({ status }) => status === "failed")
                ? "The readings are compared when all three are complete."
                : "The readings are compared when all three are complete. You can visit other steps meanwhile."}
        </p>
      )}
    </div>
  );
}
