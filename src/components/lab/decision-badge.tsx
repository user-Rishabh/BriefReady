import { Check, CircleHelp, Copy, GitFork, Split } from "lucide-react";

import { statuses } from "@/lib/lab";
import { cn } from "@/lib/utils";
import type { DecisionStatus } from "@/types/lab";

const styles = {
  disagree: { Icon: GitFork, className: "bg-missing text-card" },
  partially_agree: { Icon: Split, className: "bg-unclear-surface text-unclear" },
  same_guess: { Icon: Copy, className: "border border-dashed border-unclear text-unclear" },
  cannot_determine: { Icon: CircleHelp, className: "border border-dashed border-input text-muted-foreground" },
  agree: { Icon: Check, className: "bg-primary-surface text-primary" },
} as const;

export function DecisionBadge({ status }: { status: DecisionStatus }) {
  const { Icon, className } = styles[status];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-sm px-2 py-0.5 text-sm font-medium", className)}>
      <Icon aria-hidden="true" className="size-3.5" />
      {statuses.find(({ key }) => key === status)?.label}
    </span>
  );
}
