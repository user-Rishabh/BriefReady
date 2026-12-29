"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Check, RefreshCw } from "lucide-react";

import { stagePath, stages, stageStates, type StageState } from "@/lib/stages";
import { cn } from "@/lib/utils";
import type { Project } from "@/types/project";

const stateLabels: Record<StageState, string> = { done: "Done", update: "Needs update", todo: "Not done yet" };

/** Shows the five steps of a project and links to each one. */
export function StageProgress({ project }: { project: Project }) {
  const open = useSelectedLayoutSegment();
  const states = stageStates(project);
  const position = stages.findIndex(({ key }) => key === open);
  const current = stages[position];

  return (
    <nav aria-label="Project steps" className="mt-6 rounded-lg border bg-card p-2 sm:p-1.5">
      <ol className="grid grid-cols-5">
        {stages.map(({ key, label }, index) => {
          const state = states[key];
          const active = key === open;
          return (
            <li key={key}>
              <Link
                href={stagePath(project.id, key)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex h-full min-h-12 flex-col items-center justify-center gap-x-2.5 gap-y-1 rounded-md p-1.5 text-center transition-colors hover:bg-accent sm:px-2 sm:py-3",
                  active && "bg-secondary",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full border border-input text-sm font-semibold",
                    state === "done" && "border-primary bg-primary text-primary-foreground",
                    state === "update" && "border-unclear bg-unclear-surface text-unclear",
                    active && "outline-2 outline-offset-2 outline-foreground",
                  )}
                >
                  {state === "done" ? (
                    <Check className="size-4" />
                  ) : state === "update" ? (
                    <RefreshCw className="size-4" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className={cn("text-[0.9375rem] max-sm:sr-only", active && "font-semibold")}>{label}</span>
                <span
                  className={cn(
                    "text-sm text-muted-foreground max-sm:sr-only",
                    state === "update" && "font-medium text-unclear",
                  )}
                >
                  {stateLabels[state]}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {current && (
        <p aria-hidden="true" className="mt-2 border-t pt-2 pb-1 text-center text-[0.9375rem] sm:hidden">
          Step {position + 1} of {stages.length}: <span className="font-semibold">{current.label}</span>
          <span className={cn("text-muted-foreground", states[current.key] === "update" && "text-unclear")}>
            , {stateLabels[states[current.key]].toLowerCase()}
          </span>
        </p>
      )}
    </nav>
  );
}
