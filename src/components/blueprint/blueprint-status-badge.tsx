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
    label: "Needs clarification",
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

const PROVENANCE_SENTENCE: Record<Provenance, string> = {
  client_confirmed: "From the client's message",
  user_approved: "Approved by you",
  user_proposed: "Proposed by you — awaiting client confirmation",
  ai_suggested: "Needs confirmation before building",
};

export function provenanceText(provenance: Provenance): string {
  return PROVENANCE_SENTENCE[provenance];
}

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
