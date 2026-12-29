"use client";

import { useState } from "react";
import { CircleDashed, CircleHelp, PencilLine, UserCheck } from "lucide-react";

import { TextForm } from "@/components/brief/text-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { canRemove, editEntry, isEntryEdited, isResponsibility, setEntryRemoved, undoEntry } from "@/lib/brief";
import { statusLabels } from "@/lib/brief-text";
import { formatCategory } from "@/lib/format";
import type { Brief, BriefEntry, BriefSection, EntryStatus } from "@/types/brief";

export const responsibilityOptions: { value: BriefSection; label: string }[] = [
  { value: "client_responsibilities", label: "Client" },
  { value: "developer_responsibilities", label: "Developer" },
  { value: "undecided_responsibilities", label: "Not yet decided" },
];

function OpenBadge({ status }: { status: Exclude<EntryStatus, "confirmed"> }) {
  return (
    <Badge variant={status === "to_be_confirmed" ? "unclear" : "missing"}>
      {status === "to_be_confirmed" ? <CircleHelp aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
      {statusLabels[status]}
    </Badge>
  );
}

/** A short pointer to an open point. Its details, and the way to edit it, are under Unresolved requirements. */
export function OpenPointCopy({ entry }: { entry: BriefEntry }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <p className="min-w-0 break-words">{entry.text}</p>
      {entry.status !== "confirmed" && <OpenBadge status={entry.status} />}
    </div>
  );
}

interface EntryRowProps {
  entry: BriefEntry;
  onChange: (change: (brief: Brief) => Brief) => void;
}

export function EntryRow({ entry, onChange }: EntryRowProps) {
  const [editing, setEditing] = useState(false);
  const { id, text, section, status, generated } = entry;
  const confirmed = status === "confirmed";
  const canChangeSide = confirmed && isResponsibility(section);
  const edited = generated !== null && isEntryEdited(entry);

  if (editing) {
    return (
      <TextForm
        label={confirmed ? "Description" : "Open point"}
        initial={text}
        choice={
          canChangeSide
            ? { label: "Who is responsible", initial: section, options: responsibilityOptions }
            : undefined
        }
        onCancel={() => setEditing(false)}
        onSave={(value, side) => {
          onChange((brief) => editEntry(brief, id, value, canChangeSide ? (side as BriefSection) : undefined));
          setEditing(false);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1 leading-relaxed break-words">
        <p>
          {entry.category !== "added_by_user" && (
            <span className="text-muted-foreground">{formatCategory(entry.category)}: </span>
          )}
          <span className="font-medium">{text}</span>
        </p>
        {entry.source_text && (
          <p className="text-sm text-muted-foreground">Client wrote: “{entry.source_text}”</p>
        )}
        {section === "unresolved" && (
          <>
            <p className="mt-1 text-muted-foreground">{entry.reason}</p>
            {entry.question && (
              <p className="mt-1">
                <span className="font-semibold">Ask: </span>
                {entry.question}
              </p>
            )}
          </>
        )}
        {entry.confirmed_by_user && entry.ai_classification && (
          <p className="text-sm text-muted-foreground">
            The AI marked this as {entry.ai_classification}. You confirmed it.
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap gap-2 empty:hidden">
          {status !== "confirmed" && <OpenBadge status={status} />}
          {entry.confirmed_by_user && (
            <Badge>
              <UserCheck aria-hidden="true" />
              {generated ? "Approved by you" : "Added by you"}
            </Badge>
          )}
          {edited && (
            <Badge>
              <PencilLine aria-hidden="true" />
              Edited by you
            </Badge>
          )}
        </div>
      </div>
      <div className="-ml-3 flex shrink-0 sm:ml-0">
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(true)}>
          Edit<span className="sr-only"> {text}</span>
        </Button>
        {edited && (
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange((brief) => undoEntry(brief, id))}>
            Undo<span className="sr-only"> changes to {text}</span>
          </Button>
        )}
        {canRemove(entry) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange((brief) => setEntryRemoved(brief, id, true))}
          >
            Remove<span className="sr-only"> {text}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
