"use client";

import { useState } from "react";

import { RemovedList } from "@/components/brief/removed-list";
import { TextForm } from "@/components/brief/text-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  addEntry,
  editDeliverable,
  setDeliverableRemoved,
  toggleDeliverable,
  visibleDeliverables,
  waitingDeliverables,
} from "@/lib/brief";
import { checklistAsText } from "@/lib/brief-text";
import { cn } from "@/lib/utils";
import type { Brief } from "@/types/brief";

interface DeliverablesChecklistProps {
  brief: Brief;
  onChange: (change: (brief: Brief) => Brief) => void;
  /** For ticks, which do not change what was agreed. */
  onProgress: (change: (brief: Brief) => Brief) => void;
}

export function DeliverablesChecklist({ brief, onChange, onProgress }: DeliverablesChecklistProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const all = visibleDeliverables(brief);
  const items = all.filter((item) => !item.removed);
  const waiting = waitingDeliverables(brief);
  const done = items.filter((item) => item.done).length;

  return (
    <div>
      {items.length > 0 ? (
        <>
          <p id="deliverables-progress">
            {done} of {items.length} done
          </p>
          <progress
            aria-labelledby="deliverables-progress"
            value={done}
            max={items.length}
            className="mt-2 h-2 w-full appearance-none overflow-hidden rounded-sm bg-secondary [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:transition-all"
          />
          <ul className="mt-4 divide-y rounded-lg border bg-card px-4 sm:px-5">
            {items.map((item) => (
              <li key={item.id} className="py-3">
                {editingId === item.id ? (
                  <TextForm
                    label="Checklist item"
                    initial={item.label}
                    onCancel={() => setEditingId(null)}
                    onSave={(text) => {
                      onChange((current) => editDeliverable(current, item.id, text));
                      setEditingId(null);
                    }}
                  />
                ) : (
                  <div className="flex flex-col gap-x-4 sm:flex-row sm:items-start sm:justify-between">
                    <label className="flex min-w-0 flex-1 items-start gap-3 py-1.5">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => onProgress((current) => toggleDeliverable(current, item.id))}
                        className="mt-1 size-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0 break-words">
                        <span className={cn(item.done && "text-muted-foreground line-through")}>{item.label}</span>
                        {(item.text !== null || item.entry.confirmed_by_user) && (
                          <span className="mt-1 flex flex-wrap gap-2">
                            {item.entry.confirmed_by_user && (
                              <Badge>{item.entry.generated ? "Approved by you" : "Added by you"}</Badge>
                            )}
                            {item.text !== null && <Badge>Edited by you</Badge>}
                          </span>
                        )}
                      </span>
                    </label>
                    <div className="ml-4 flex shrink-0 sm:ml-0">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(item.id)}>
                        Edit<span className="sr-only"> {item.label}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => onChange((current) => setDeliverableRemoved(current, item.id, true))}
                      >
                        Remove<span className="sr-only"> {item.label}</span>
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>No work is confirmed yet. Get answers to the open questions first.</p>
      )}

      <RemovedList
        items={all.filter((item) => item.removed).map(({ id, label }) => ({ id, text: label }))}
        onRestore={(id) => onChange((current) => setDeliverableRemoved(current, id, false))}
      />

      <div className="mt-4">
        {adding ? (
          <TextForm
            label="Agreed deliverable"
            saveLabel="Add"
            onCancel={() => setAdding(false)}
            onSave={(text) => {
              onChange((current) => addEntry(current, "scope", text));
              setAdding(false);
            }}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)}>
              Add agreed deliverable
            </Button>
            <CopyButton label="Copy checklist" getText={() => checklistAsText(brief)} />
          </div>
        )}
      </div>

      {waiting.length > 0 && (
        <div className="mt-6 rounded-lg border border-dashed border-unclear p-4">
          <h4 className="font-semibold">Waiting for an answer</h4>
          <p className="mt-1 text-muted-foreground">
            The client mentioned this work, but how it should behave is not agreed, so it cannot be ticked off.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 break-words">
            {waiting.map((entry) => (
              <li key={entry.id}>{entry.text}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
