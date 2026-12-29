import { EXAMPLE_REQUEST, exampleRequirements } from "@/lib/example-request";
import { cn } from "@/lib/utils";
import type { QuotedRequirement } from "@/types/requirement";

interface Segment {
  text: string;
  requirement?: QuotedRequirement;
  /** Kept on the same line as the phrase before it. */
  punctuation?: string;
}

/** Splits the message at each quoted phrase, in the order the phrases appear. */
function splitByQuotes(message: string): Segment[] {
  const quoted = exampleRequirements
    .filter((item): item is QuotedRequirement => item.status !== "missing")
    .map((requirement) => ({ requirement, start: message.indexOf(requirement.quote) }))
    .filter(({ start }) => start >= 0)
    .sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;

  for (const { requirement, start } of quoted) {
    segments.push({ text: message.slice(cursor, start) });
    cursor = start + requirement.quote.length;
    const punctuation = /^[.,!?]/.exec(message.slice(cursor))?.[0] ?? "";
    segments.push({ text: requirement.quote, requirement, punctuation });
    cursor += punctuation.length;
  }

  segments.push({ text: message.slice(cursor) });
  return segments;
}

const segments = splitByQuotes(EXAMPLE_REQUEST);

interface MarkedMessageProps {
  activeId: string;
  onSelect: (id: string) => void;
}

export function MarkedMessage({ activeId, onSelect }: MarkedMessageProps) {
  return (
    <p className="mt-4 text-xl leading-[1.9] sm:text-2xl sm:leading-[1.85]">
      {segments.map(({ text, requirement, punctuation }, index) =>
        requirement ? (
          <span key={requirement.id} className="whitespace-nowrap">
            <button
              type="button"
              aria-pressed={activeId === requirement.id}
              onClick={() => onSelect(requirement.id)}
              className={cn(
                "rounded-sm px-1 text-left leading-[1.35] whitespace-normal transition-shadow",
                requirement.status === "confirmed"
                  ? "bg-highlight"
                  : "bg-unclear-surface underline decoration-unclear decoration-dashed decoration-2 underline-offset-4",
                activeId === requirement.id && "ring-2 ring-foreground",
              )}
            >
              {text}
            </button>
            {punctuation}
          </span>
        ) : (
          <span key={index}>{text}</span>
        ),
      )}
    </p>
  );
}
