import { ChevronDown } from "lucide-react";

import { SourceQuote } from "@/components/results/source-quote";
import { Badge } from "@/components/ui/badge";
import type { ExtractedItem } from "@/types/extraction";

function formatCategory(category: string) {
  if (category === "ui_component") return "UI component";
  const words = category.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

interface RequirementItemProps {
  item: ExtractedItem;
  message: string;
}

export function RequirementItem({ item, message }: RequirementItemProps) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-start gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{item.requirement}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {formatCategory(item.category)}
          </span>
        </span>
        {item.extraction_type === "interpreted" && <Badge variant="outline">Interpretation</Badge>}
        <ChevronDown
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="pb-5">
        <p className="mb-1.5 text-sm font-semibold">In the client&apos;s words</p>
        <SourceQuote message={message} sourceText={item.source_text} />
        {item.notes && (
          <p className="mt-3 leading-relaxed">
            <span className="font-semibold">Note: </span>
            {item.notes}
          </p>
        )}
      </div>
    </details>
  );
}
