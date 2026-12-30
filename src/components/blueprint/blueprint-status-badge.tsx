import { Check, CircleDashed, CircleHelp, Lightbulb } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ElementStatus, Provenance } from "@/types/blueprint";

const STATUS_META: Record<ElementStatus, { label: string; className: string; Icon: typeof Check }> = {
  confirmed: {
    label: "Confirmed",
    className: "border border-emerald-700/25 bg-emerald-50 text-emerald-900",
    Icon: Check,
  },
  unclear: {
    label: "Unclear",
    className: "border border-amber-700/25 bg-unclear-surface text-unclear",
    Icon: CircleHelp,
  },
  missing: {
    label: "Missing",
    className: "border border-dashed border-input bg-muted text-muted-foreground",
    Icon: CircleDashed,
  },
  proposed: {
    label: "Proposed",
    className: "border border-primary/30 bg-primary-surface text-primary",
    Icon: Lightbulb,
  },
};

const PROVENANCE_LABELS: Record<Provenance, string> = {
  client_confirmed: "Client confirmed",
  user_approved: "User approved",
  user_proposed: "User proposed",
  ai_suggested: "AI suggested",
};

export function BlueprintStatusBadge({ status, className }: { status: ElementStatus; className?: string }) {
  const { label, className: style, Icon } = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        style,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

export function ProvenanceBadge({ provenance, className }: { provenance: Provenance; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-sm bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground whitespace-nowrap",
        className,
      )}
    >
      {PROVENANCE_LABELS[provenance]}
    </span>
  );
}
