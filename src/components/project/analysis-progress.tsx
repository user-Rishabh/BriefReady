import { Check, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AnalysisProgressProps {
  message: string;
  /** False while the message is read, true while the points are sorted. */
  sorting: boolean;
  onStop: () => void;
}

export function AnalysisProgress({ message, sorting, onStop }: AnalysisProgressProps) {
  const steps = [
    { label: "Reading the message", active: !sorting, done: sorting },
    { label: "Sorting what is confirmed, unclear and missing", active: sorting, done: false },
  ];

  return (
    <div className="mt-6 overflow-hidden rounded-lg border bg-card">
      <div className="relative h-52 overflow-hidden border-b">
        <p className="p-5 text-lg leading-relaxed break-words whitespace-pre-line">{message}</p>
        <div
          aria-hidden="true"
          style={{ "--reading-height": "13rem" } as React.CSSProperties}
          className="absolute inset-x-0 top-0 h-9 animate-[reading_2.4s_ease-in-out_infinite_alternate] bg-highlight/50 mix-blend-multiply"
        />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 p-5">
        <ul role="status" className="space-y-2">
          {steps.map(({ label, active, done }) => (
            <li key={label} className={cn("flex items-center gap-2.5", active ? "font-semibold" : "text-muted-foreground")}>
              {done ? (
                <Check aria-hidden="true" className="size-5 animate-pop text-primary" />
              ) : (
                <LoaderCircle
                  aria-hidden="true"
                  className={cn("size-5", active ? "text-primary motion-safe:animate-spin" : "opacity-40")}
                />
              )}
              {label}
              {done && <span className="sr-only">, done</span>}
            </li>
          ))}
          <li className="text-sm text-muted-foreground">Keep this page open. Your project opens by itself.</li>
        </ul>
        <Button type="button" variant="outline" onClick={onStop}>
          Stop
        </Button>
      </div>
    </div>
  );
}
