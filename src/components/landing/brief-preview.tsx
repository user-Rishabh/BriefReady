"use client";

import { useState } from "react";

import { MarkedMessage } from "@/components/landing/marked-message";
import { SiteWithHoles } from "@/components/landing/site-with-holes";
import { StatusBadge } from "@/components/landing/status-badge";
import { exampleRequirements } from "@/lib/example-request";

export function BriefPreview() {
  const [activeId, setActiveId] = useState("ordering");
  const active = exampleRequirements.find((item) => item.id === activeId) ?? exampleRequirements[0];

  return (
    <figure className="mt-14">
      <div className="grid overflow-hidden rounded-lg border border-input bg-card lg:grid-cols-[5fr_6fr]">
        <div className="flex flex-col border-b p-5 sm:p-8 lg:border-r lg:border-b-0">
          <h2 className="font-semibold">What the client wrote</h2>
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
          <h2 className="font-semibold">What you can safely build</h2>
          <SiteWithHoles activeId={active.id} onSelect={setActiveId} />
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">
        An illustrated example of the finished product, written by hand. Select any marked phrase or
        dashed box to see why it matters.
      </figcaption>
    </figure>
  );
}
