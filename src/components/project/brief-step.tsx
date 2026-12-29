"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { BriefSection, type BriefSectionConfig } from "@/components/brief/brief-section";
import { DeliverablesChecklist } from "@/components/brief/deliverables-checklist";
import { ScopeSummary } from "@/components/brief/scope-summary";
import { LabAnswers } from "@/components/lab/lab-answers";
import { useOpenProject } from "@/components/project/project-shell";
import { StepLayout } from "@/components/project/step-layout";
import { WithBrief } from "@/components/project/with-brief";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  changeContent,
  changeWorkingState,
  isOutdated,
  markChecked,
  summarise,
  visibleDeliverables,
} from "@/lib/brief";
import { briefAsText, COMMITMENT_WARNING, finalNotes } from "@/lib/brief-text";
import { updateProject } from "@/lib/project-store";
import { stagePath } from "@/lib/stages";
import { cn } from "@/lib/utils";
import type { Brief, BriefSection as SectionKey } from "@/types/brief";
import type { Project } from "@/types/project";

const parts = {
  scope: [
    {
      title: "Confirmed scope",
      groups: [
        { key: "scope", empty: "Nothing is confirmed yet." },
        { key: "exclusions", title: "Not included, as the client asked" },
      ],
      add: { label: "Add agreed requirement", section: "scope" },
    },
    {
      title: "Project overview",
      groups: [{ key: "overview", empty: "The client did not describe the project itself." }],
      add: { label: "Add to overview", section: "overview" },
    },
  ],
  open: [{ title: "Open points", groups: [{ key: "unresolved", empty: "Nothing is open." }] }],
  responsibilities: [
    {
      title: "Responsibilities",
      groups: [
        { key: "client_responsibilities", title: "Client", empty: "Nothing is agreed." },
        { key: "developer_responsibilities", title: "Developer", empty: "Nothing is agreed." },
        { key: "undecided_responsibilities", title: "Not yet decided", empty: "Nothing is waiting for a decision." },
      ],
      add: { label: "Add agreed responsibility", section: "client_responsibilities", chooseSide: true },
    },
  ],
  limits: [
    {
      title: "Limits",
      groups: [{ key: "constraints", empty: "No budget, date or other limit is known." }],
      add: { label: "Add agreed limit", section: "constraints" },
    },
  ],
} satisfies Record<string, BriefSectionConfig[]>;

type Tab = "summary" | keyof typeof parts | "deliverables" | "notes";

const sectionsOf: Record<keyof typeof parts, SectionKey[]> = {
  scope: ["scope", "exclusions", "overview"],
  open: ["unresolved"],
  responsibilities: ["client_responsibilities", "developer_responsibilities", "undecided_responsibilities"],
  limits: ["constraints"],
};

export function BriefStep() {
  const router = useRouter();
  const project = useOpenProject();
  const { id, brief } = project;
  const outdated = isOutdated(project);
  const open = brief ? summarise(brief).open : 0;

  return (
    <StepLayout
      title="Read and edit the brief"
      hint={
        !brief
          ? "The brief is made from the points you have checked."
          : outdated
            ? "Update the brief before you continue."
            : open > 0
              ? `Changes are saved right away. ${open} open ${open === 1 ? "point is" : "points are"} not agreed yet, so ask your client next.`
              : "Changes are saved right away."
      }
      action={
        <Button
          type="button"
          disabled={!brief || outdated}
          onClick={() => {
            updateProject(id, (current) => changeWorkingState(current, markChecked));
            router.push(stagePath(id, "send"));
          }}
        >
          Continue to Send
        </Button>
      }
    >
      <WithBrief>
        {(ready) => (
          <>
            <LabAnswers project={ready} />
            <BriefTabs project={ready} />
          </>
        )}
      </WithBrief>
    </StepLayout>
  );
}

function BriefTabs({ project }: { project: Project & { brief: Brief } }) {
  const [tab, setTab] = useState<Tab>("summary");
  const { id, brief } = project;
  const onContent = (change: (brief: Brief) => Brief) =>
    updateProject(id, (current) => changeContent(current, change));
  const onWorkingState = (change: (brief: Brief) => Brief) =>
    updateProject(id, (current) => changeWorkingState(current, change));
  const count = (key: keyof typeof parts) =>
    brief.entries.filter((entry) => !entry.removed && sectionsOf[key].includes(entry.section)).length;

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: "summary", label: "Summary" },
    { key: "scope", label: "Scope", count: count("scope") },
    { key: "open", label: "Open points", count: count("open") },
    { key: "responsibilities", label: "Responsibilities", count: count("responsibilities") },
    { key: "limits", label: "Limits", count: count("limits") },
    {
      key: "deliverables",
      label: "Deliverables",
      count: visibleDeliverables(brief).filter((item) => !item.removed).length,
    },
    { key: "notes", label: "Notes" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col px-5 pt-4 pb-5 sm:px-8 md:grid md:grid-rows-[minmax(0,1fr)] md:grid-cols-[13rem_minmax(0,1fr)]">
      <nav
        aria-label="Parts of the brief"
        className="flex shrink-0 gap-1 overflow-x-auto pb-3 max-md:-mx-5 max-md:px-5 md:flex-col md:overflow-y-auto md:pr-4 md:pb-0"
      >
        {tabs.map(({ key, label, count }) => (
          <button
            key={key}
            type="button"
            id={`part-${key}`}
            aria-current={tab === key ? "true" : undefined}
            onClick={(event) => {
              setTab(key);
              event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
            }}
            className={cn(
              "flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-md px-3 text-left whitespace-nowrap transition-colors hover:bg-accent",
              tab === key && "bg-primary-surface font-semibold text-primary hover:bg-primary-surface",
            )}
          >
            {label}
            {count !== undefined && <span className="text-sm tabular-nums">{count}</span>}
          </button>
        ))}
      </nav>

      <div key={tab} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto rounded-lg border bg-card">
        <div id="part" className="max-w-3xl animate-point p-5 sm:p-7">
          {tab === "summary" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">Summary</h3>
                <CopyButton label="Copy Brief" getText={() => briefAsText(project)} />
              </div>
              <ScopeSummary brief={brief} />
              {summarise(brief).open > 0 && (
                <p className="mt-4 rounded-md bg-unclear-surface px-4 py-3 text-unclear">{COMMITMENT_WARNING}</p>
              )}
            </>
          ) : tab === "deliverables" ? (
            <>
              <h3 className="text-lg font-semibold">Deliverables</h3>
              <p className="mt-1 mb-4 text-muted-foreground">The agreed work. Tick an item when you have delivered it.</p>
              <DeliverablesChecklist brief={brief} onChange={onContent} onProgress={onWorkingState} />
            </>
          ) : tab === "notes" ? (
            <>
              <h3 className="text-lg font-semibold">Notes</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
                {finalNotes(project).map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
              <Label htmlFor="own-notes" className="mt-5 block">
                Your notes
              </Label>
              <Textarea
                id="own-notes"
                rows={4}
                maxLength={2000}
                value={brief.notes}
                aria-describedby="own-notes-help"
                onChange={(event) => {
                  const notes = event.target.value;
                  onContent((latest) => ({ ...latest, notes }));
                }}
                className="mt-2"
              />
              <p id="own-notes-help" className="mt-2 text-sm text-muted-foreground">
                Notes are part of the brief. Changing them removes your approval.
              </p>
            </>
          ) : (
            parts[tab].map((config) => (
              <BriefSection key={config.title} brief={brief} config={config as BriefSectionConfig} onChange={onContent} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
