"use client";

import { Fragment } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Check, RefreshCw } from "lucide-react";

import { stagePath, stages, stageStates, type StageState } from "@/lib/stages";
import { cn } from "@/lib/utils";
import type { Project } from "@/types/project";

const stateLabels: Record<StageState, string> = { done: "done", update: "needs update", todo: "not done yet" };

/** Shows the three steps of a project and links to each one. */
export function StageProgress({ project }: { project: Project }) {
  const open = useSelectedLayoutSegment();
  const states = stageStates(project);

  return (
    <nav aria-label="Project steps">
      <ol className="flex items-center">
        {stages.map(({ key, label }, index) => {
          const state = states[key];
          const active = key === open;
          return (
            <Fragment key={key}>
              {index > 0 && (
                <li
                  aria-hidden="true"
                  className={cn(
                    "h-0.5 min-w-3 flex-1 bg-border transition-colors duration-500 sm:w-8 sm:flex-none",
                    states[stages[index - 1].key] === "done" && "bg-primary",
                  )}
                />
              )}
              <li>
                <Link
                  href={stagePath(project.id, key)}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-md px-2.5 transition-colors hover:bg-accent",
                    active && "bg-primary-surface font-semibold text-primary hover:bg-primary-surface",
                  )}
                >
                  <span
                    key={state}
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full border border-input text-sm font-semibold",
                      active && "border-primary",
                      state === "done" && "animate-pop border-primary bg-primary text-primary-foreground",
                      state === "update" && "border-unclear bg-unclear-surface text-unclear",
                    )}
                  >
                    {state === "done" ? (
                      <Check className="size-4" />
                    ) : state === "update" ? (
                      <RefreshCw className="size-3.5" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  {label}
                  <span className="sr-only">, {stateLabels[state]}</span>
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
