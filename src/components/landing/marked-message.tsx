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
  activeId: string | null;
  /** Points that are clear, from the start or after an answer. */
  clear: ReadonlySet<string>;
  onSelect: (id: string) => void;
}

export function MarkedMessage({ activeId, clear, onSelect }: MarkedMessageProps) {
  return (
    <p className="text-lg leading-[1.85] sm:text-xl sm:leading-[1.8]">
      {segments.map(({ text, requirement, punctuation }, index) =>
        requirement ? (
          <span key={requirement.id} className="whitespace-nowrap">
            <button
              type="button"
              aria-pressed={activeId === requirement.id}
              onClick={() => onSelect(requirement.id)}
              // The highlighter marks one phrase after another when the page opens.
              style={{ animationDelay: `${250 + index * 110}ms` }}
              className={cn(
                "animate-mark rounded-sm bg-size-[100%_100%] bg-no-repeat px-1 text-left leading-[1.35] whitespace-normal transition-shadow",
                clear.has(requirement.id)
                  ? "bg-[linear-gradient(var(--highlight),var(--highlight))]"
                  : "bg-[linear-gradient(var(--unclear-surface),var(--unclear-surface))] underline decoration-unclear decoration-dashed decoration-2 underline-offset-4",
                activeId === requirement.id && "ring-2 ring-primary",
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
