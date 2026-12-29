"use client";

import { useState } from "react";

import { MarkedMessage } from "@/components/landing/marked-message";
import { StatusBadge } from "@/components/ui/status-badge";
import { exampleRequirements } from "@/lib/example-request";
import { cn } from "@/lib/utils";

const groups = [
  { status: "confirmed", title: "Included scope" },
  { status: "unclear", title: "To be confirmed" },
  { status: "missing", title: "Not yet specified" },
] as const;

export function BriefPreview() {
  const [activeId, setActiveId] = useState("ordering");
  const active = exampleRequirements.find((item) => item.id === activeId) ?? exampleRequirements[0];

  return (
    <section aria-labelledby="preview-heading" className="border-t">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <h2 id="preview-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
          From a message to a brief
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Select a marked phrase or a line of the brief to see how they belong together.
        </p>
        <figure className="mt-9">
          <div className="grid overflow-hidden rounded-lg border border-input bg-card lg:grid-cols-2">
            <div className="flex flex-col border-b p-5 sm:p-8 lg:border-r lg:border-b-0">
              <h3 className="font-semibold">What the client wrote</h3>
              <MarkedMessage activeId={active.id} onSelect={setActiveId} />
              <div aria-live="polite" className="mt-8 border-t pt-5 lg:mt-auto lg:min-h-36">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-lg font-semibold">{active.title}</p>
                  <StatusBadge status={active.status} />
                </div>
                <p className="mt-2 leading-relaxed text-muted-foreground">{active.explanation}</p>
              </div>
            </div>
            <div className="p-5 sm:p-8">
              <h3 className="font-semibold">What goes into the brief</h3>
              {groups.map(({ status, title }) => (
                <div key={status} className="mt-5">
                  <h4 className="text-sm text-muted-foreground">{title}</h4>
                  <ul className="mt-1 divide-y">
                    {exampleRequirements
                      .filter((item) => item.status === status)
                      .map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            aria-pressed={active.id === item.id}
                            onClick={() => setActiveId(item.id)}
                            className={cn(
                              "flex min-h-11 w-full items-center rounded-md px-3 py-2 text-left transition-colors hover:bg-accent",
                              active.id === item.id && "bg-secondary font-semibold",
                            )}
                          >
                            {item.title}
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <figcaption className="mt-3 text-sm text-muted-foreground">
            An example written by hand, not a live AI result.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
