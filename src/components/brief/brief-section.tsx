"use client";

import { useState } from "react";

import { EntryRow, OpenPointCopy, responsibilityOptions } from "@/components/brief/entry-row";
import { RemovedList } from "@/components/brief/removed-list";
import { TextForm } from "@/components/brief/text-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { addEntry, hasSectionEdits, isCopy, resetSections, setEntryRemoved } from "@/lib/brief";
import type { Brief, BriefSection as SectionKey } from "@/types/brief";

export interface BriefSectionConfig {
  title: string;
  groups: { key: SectionKey; title?: string; empty?: string }[];
  /** Lets the user add something that is agreed. */
  add?: { label: string; section: SectionKey; chooseSide?: boolean };
}

interface BriefSectionProps {
  brief: Brief;
  config: BriefSectionConfig;
  onChange: (change: (brief: Brief) => Brief) => void;
}

export function BriefSection({ brief, config, onChange }: BriefSectionProps) {
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { title, groups, add } = config;
  const keys = groups.map(({ key }) => key);
  const entries = brief.entries.filter((entry) => keys.includes(entry.section));

  return (
    <section className="not-first:mt-8 not-first:border-t not-first:pt-7">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{title}</h3>
        {hasSectionEdits(brief, keys) && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setResetting(true)}>
            Reset section<span className="sr-only"> {title}</span>
          </Button>
        )}
      </div>

      {groups.map((group) => {
        const visible = entries.filter((entry) => entry.section === group.key && !entry.removed);
        if (visible.length === 0 && !group.empty) return null;
        return (
          <div key={group.key} className="mt-3">
            {group.title && <h4 className="font-semibold">{group.title}</h4>}
            {visible.length > 0 ? (
              <ul className="divide-y">
                {visible.map((entry) => (
                  <li key={entry.id} className="py-3">
                    {isCopy(entry) ? <OpenPointCopy entry={entry} /> : <EntryRow entry={entry} onChange={onChange} />}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted-foreground">{group.empty}</p>
            )}
          </div>
        );
      })}

      <RemovedList
        items={entries.filter((entry) => entry.removed)}
        onRestore={(id) => onChange((current) => setEntryRemoved(current, id, false))}
      />

      {add &&
        (adding ? (
          <div className="mt-3">
            <TextForm
              label="What is agreed"
              saveLabel="Add"
              choice={
                add.chooseSide
                  ? { label: "Who is responsible", initial: add.section, options: responsibilityOptions.slice(0, 2) }
                  : undefined
              }
              onCancel={() => setAdding(false)}
              onSave={(text, side) => {
                onChange((current) => addEntry(current, add.chooseSide ? (side as SectionKey) : add.section, text));
                setAdding(false);
              }}
            />
          </div>
        ) : (
          <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setAdding(true)}>
            {add.label}
          </Button>
        ))}

      {resetting && (
        <ConfirmDialog
          title={`Reset “${title}”?`}
          actions={[{ label: "Reset section", onSelect: () => onChange((current) => resetSections(current, keys)) }]}
          onClose={() => setResetting(false)}
        >
          <p>Your edits, additions and removals in this section will be lost. Other sections stay as they are.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
