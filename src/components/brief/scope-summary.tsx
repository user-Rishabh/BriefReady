import { StatusBadge } from "@/components/ui/status-badge";
import { summarise } from "@/lib/brief";
import type { Brief, BriefEntry } from "@/types/brief";
import type { RequirementStatus } from "@/types/requirement";

interface GroupProps {
  status: RequirementStatus;
  description: string;
  entries: BriefEntry[];
  className: string;
}

function Group({ status, description, entries, className }: GroupProps) {
  return (
    <div className={`rounded-lg border bg-card p-4 ${className}`}>
      <h3 className="flex items-center justify-between gap-2">
        <StatusBadge status={status} />
        <span className="text-xl font-bold tabular-nums">{entries.length}</span>
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      {entries.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 break-words">
          {entries.map((entry) => (
            <li key={entry.id}>
              {entry.text}
              {entry.decided_by === "user" && <span className="text-muted-foreground"> (my decision)</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3">Nothing here.</p>
      )}
    </div>
  );
}

/** The three groups use the same names as the Check step. */
export function ScopeSummary({ brief }: { brief: Brief }) {
  const { included, toBeConfirmed, notSpecified } = summarise(brief);

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
      <Group
        status="confirmed"
        description="Clearly said by the client, or approved by you."
        entries={included}
        className="border-foreground"
      />
      <Group
        status="unclear"
        description="Mentioned, but it can mean different things."
        entries={toBeConfirmed}
        className="border-unclear"
      />
      <Group
        status="missing"
        description="Not mentioned by the client."
        entries={notSpecified}
        className="border-dashed border-missing"
      />
    </div>
  );
}
