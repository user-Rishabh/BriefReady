import Link from "next/link";

import { Button } from "@/components/ui/button";
import { approve, describeStatus, isOutdated, withdrawApproval } from "@/lib/brief";
import { COMMITMENT_WARNING } from "@/lib/brief-text";
import { formatDateTime } from "@/lib/format";
import { stagePath } from "@/lib/stages";
import type { Brief } from "@/types/brief";
import type { Project } from "@/types/project";

interface ApprovalPanelProps {
  project: Project & { brief: Brief };
  onChange: (change: (project: Project) => Project) => void;
}

export function ApprovalPanel({ project, onChange }: ApprovalPanelProps) {
  const { approval, approvalRemoved } = project.brief;
  const { open, final } = describeStatus(project);
  const outdated = isOutdated(project);

  return (
    <div className="mt-5 rounded-lg border border-foreground bg-card p-5">
      <div role="status">
        {approvalRemoved && (
          <p className="mb-4 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
            Your approval was removed because the brief changed. Check it and approve it again.
          </p>
        )}
        {approval && (
          <p className="text-lg font-semibold">
            {final
              ? "You approved this brief"
              : `You approved this as a preliminary brief with ${open} open ${open === 1 ? "point" : "points"}`}
          </p>
        )}
      </div>
      {approval ? (
        <p className="mt-1 text-muted-foreground">
          {formatDateTime(approval.at)}. This is your approval, not the client&apos;s.{" "}
          {!final && COMMITMENT_WARNING}
        </p>
      ) : (
        <p className="leading-relaxed">
          {open > 0
            ? `${open} ${open === 1 ? "point is" : "points are"} still open. You can approve this as a preliminary brief, but it is not a final agreement, and approving it does not settle the open points.`
            : "Every point is settled. Check each section before you approve the brief."}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {approval ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onChange(withdrawApproval)}>
            Withdraw approval
          </Button>
        ) : (
          <Button type="button" disabled={outdated} onClick={() => onChange(approve)}>
            {open > 0 ? "Approve as preliminary brief" : "Approve brief"}
          </Button>
        )}
        {open > 0 && (
          <Button asChild variant="ghost" size={approval ? "sm" : "default"}>
            <Link href={stagePath(project.id, "communication")}>Go to open questions</Link>
          </Button>
        )}
      </div>
      {outdated && <p className="mt-3 text-unclear">Update the brief first. Your review has changed.</p>}
    </div>
  );
}
