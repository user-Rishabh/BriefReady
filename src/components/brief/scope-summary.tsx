import { summarise } from "@/lib/brief";
import { COMMITMENT_WARNING } from "@/lib/brief-text";
import type { Brief, BriefEntry } from "@/types/brief";

interface GroupProps {
  title: string;
  description: string;
  entries: BriefEntry[];
  className: string;
}

function Group({ title, description, entries, className }: GroupProps) {
  return (
    <div className={`rounded-lg border bg-card p-4 ${className}`}>
      <h4 className="font-semibold">
        {title} <span className="text-muted-foreground">{entries.length}</span>
      </h4>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 break-words">
        {entries.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ul>
    </div>
  );
}

export function ScopeSummary({ brief }: { brief: Brief }) {
  const { included, toBeConfirmed, notSpecified } = summarise(brief);

  return (
    <>
      <p className="mt-4 rounded-md bg-unclear-surface px-4 py-3 font-medium text-unclear">{COMMITMENT_WARNING}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Group
          title="Included"
          description="Confirmed by the client or approved by you."
          entries={included}
          className="border-foreground"
        />
        <Group
          title="To Be Confirmed"
          description="Mentioned, but not clear enough."
          entries={toBeConfirmed}
          className="border-unclear"
        />
        <Group
          title="Not Yet Specified"
          description="Not mentioned by the client."
          entries={notSpecified}
          className="border-dashed border-missing"
        />
      </div>
    </>
  );
}
