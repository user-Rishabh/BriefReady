import { PencilLine, TriangleAlert } from "lucide-react";

import { SourceQuote } from "@/components/results/source-quote";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCategory } from "@/lib/format";
import { currentValues, isReviewed, type ReviewItem } from "@/lib/review";

interface PointDetailProps {
  item: ReviewItem;
  message: string;
  /** The form, while the point is being changed. It takes the place of the text it changes. */
  children?: React.ReactNode;
}

/** Everything needed to judge one point: the client's words, and the question to ask if it is open. */
export function PointDetail({ item, message, children }: PointDetailProps) {
  const { original, edits } = item;
  const { classification, description, question } = currentValues(item);
  const moved = classification !== original.classification;
  // Missing means that the client wrote nothing about it, so no quote may stand beside it.
  const quote = classification === "missing" ? null : original.source_text;
  const options = question === (original.question ?? "") ? original.options : [];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={classification} />
        {edits && (
          <Badge>
            <PencilLine aria-hidden="true" />
            Edited by you
          </Badge>
        )}
        {original.needs_review && !isReviewed(item) && (
          <Badge variant="unclear">
            <TriangleAlert aria-hidden="true" />
            Look closely
          </Badge>
        )}
      </div>
      <h3 className="mt-3 text-2xl leading-snug font-bold tracking-tight break-words">{original.title}</h3>

      <div className="mt-5 space-y-5">
        <Field label="The client wrote">
          {quote ? (
            <SourceQuote message={message} sourceText={quote} />
          ) : (
            <p className="text-muted-foreground">Nothing about this.</p>
          )}
        </Field>

        {children ?? (
          <>
            {description !== original.title && (
              <Field label="What it means">
                <p className="whitespace-pre-line">{description}</p>
              </Field>
            )}
            {classification !== "confirmed" && question && (
              <Field label="Question for your client">
                <p className="text-lg font-semibold">{question}</p>
                {options.length > 0 && (
                  <p className="mt-1 text-muted-foreground">For example: {options.join(", ")}</p>
                )}
              </Field>
            )}
            <details>
              <summary className="w-fit cursor-pointer text-muted-foreground underline-offset-4 hover:underline">
                Why is this {classification}?
              </summary>
              <p className="mt-2">
                {moved
                  ? `You moved this from ${formatCategory(original.classification)}.${
                      classification === "confirmed" && !quote
                        ? " The client's message does not say it, so keep the client's answer as proof."
                        : ""
                    }`
                  : original.reason}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatCategory(original.category)}. AI confidence: {original.confidence}.
              </p>
            </details>
          </>
        )}
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="max-w-2xl leading-relaxed break-words">
      <p className="mb-1 text-sm text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
