"use client";

import { Fragment } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Check, RefreshCw } from "lucide-react";

import { stagePath, stages, stageStates, type StageState } from "@/lib/stages";
import { cn } from "@/lib/utils";
import type { Project } from "@/types/project";

const stateLabels: Record<StageState, string> = { done: "done", update: "needs update", todo: "not done yet", optional: "optional" };

/** Shows the four steps of a project and links to each one. */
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
                    "h-0.5 min-w-1.5 flex-1 bg-border transition-colors duration-500 sm:w-8 sm:flex-none xl:max-2xl:w-4",
                    states[stages[index - 1].key] === "done" && "bg-primary",
                  )}
                />
              )}
              <li>
                <Link
                  href={stagePath(project.id, key)}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-md px-2.5 whitespace-nowrap transition-colors hover:bg-accent max-sm:gap-1 max-sm:px-1 max-sm:text-sm xl:max-2xl:px-2",
                    active && "bg-primary-surface font-semibold text-primary hover:bg-primary-surface",
                  )}
                >
                  <span
                    key={state}
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 shrink-0 max-sm:size-6 items-center justify-center rounded-full border border-input text-sm font-semibold",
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
                  {key === "lab" ? (
                    <span>
                      <span className="max-sm:sr-only">Interpretation </span>Lab
                    </span>
                  ) : (
                    label
                  )}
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
