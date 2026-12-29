"use client";

import { useId } from "react";

import { BriefSection, type BriefSectionConfig } from "@/components/brief/brief-section";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { briefAsText, finalNotes } from "@/lib/brief-text";
import type { Brief } from "@/types/brief";
import type { Project } from "@/types/project";

const sections: BriefSectionConfig[] = [
  {
    title: "Project overview",
    groups: [{ key: "overview", empty: "The client did not describe the project itself." }],
    add: { label: "Add to overview", section: "overview" },
  },
  {
    title: "Confirmed scope",
    groups: [
      { key: "scope", empty: "Nothing is confirmed yet." },
      { key: "exclusions", title: "Not included, as the client asked" },
    ],
    add: { label: "Add agreed requirement", section: "scope" },
  },
  {
    title: "Unresolved requirements",
    groups: [{ key: "unresolved", empty: "Nothing is open." }],
  },
  {
    title: "Project constraints",
    groups: [{ key: "constraints", empty: "No constraints are known." }],
    add: { label: "Add agreed constraint", section: "constraints" },
  },
  {
    title: "Responsibilities",
    groups: [
      { key: "client_responsibilities", title: "Client", empty: "Nothing is agreed." },
      { key: "developer_responsibilities", title: "Developer", empty: "Nothing is agreed." },
      { key: "undecided_responsibilities", title: "Not yet decided", empty: "Nothing is waiting for a decision." },
    ],
    add: { label: "Add agreed responsibility", section: "client_responsibilities", chooseSide: true },
  },
];

interface BriefDocumentProps {
  project: Project & { brief: Brief };
  onChange: (change: (brief: Brief) => Brief) => void;
}

export function BriefDocument({ project, onChange }: BriefDocumentProps) {
  const id = useId();
  const { brief } = project;

  return (
    <div className="mt-6 rounded-lg border bg-card px-4 pt-5 pb-2 sm:px-6">
      <div className="pb-6">
        <Label htmlFor={`${id}-title`}>Project title</Label>
        <Input
          id={`${id}-title`}
          autoComplete="off"
          maxLength={80}
          value={brief.title}
          onChange={(event) => {
            const title = event.target.value;
            onChange((current) => ({ ...current, title }));
          }}
          className="mt-2 font-semibold"
        />
      </div>

      {sections.map((config) => (
        <BriefSection key={config.title} brief={brief} config={config} onChange={onChange} />
      ))}

      <section className="border-t py-6">
        <h4 className="text-lg font-semibold">Final notes</h4>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
          {finalNotes(project).map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <Label htmlFor={`${id}-notes`} className="mt-5 block">
          Your notes
        </Label>
        <Textarea
          id={`${id}-notes`}
          rows={3}
          maxLength={2000}
          value={brief.notes}
          onChange={(event) => {
            const notes = event.target.value;
            onChange((current) => ({ ...current, notes }));
          }}
          className="mt-2"
        />
        <div className="mt-4">
          <CopyButton label="Copy brief" getText={() => briefAsText(project)} />
        </div>
      </section>
    </div>
  );
}
