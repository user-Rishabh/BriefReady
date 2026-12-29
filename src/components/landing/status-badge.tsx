import { Check, CircleDashed, CircleHelp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { RequirementStatus } from "@/types/requirement";

const statusDetails = {
  confirmed: { label: "Confirmed", Icon: Check },
  unclear: { label: "Unclear", Icon: CircleHelp },
  missing: { label: "Missing", Icon: CircleDashed },
} as const;

export function StatusBadge({ status }: { status: RequirementStatus }) {
  const { label, Icon } = statusDetails[status];

  return (
    <Badge variant={status}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}
