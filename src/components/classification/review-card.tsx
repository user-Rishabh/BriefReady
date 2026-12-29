"use client";

import { type Dispatch, useState } from "react";
import { ChevronDown, PencilLine, TriangleAlert } from "lucide-react";

import { ReviewForm } from "@/components/classification/review-form";
import { SourceQuote } from "@/components/results/source-quote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCategory } from "@/lib/format";
import { currentValues, type ReviewAction, type ReviewItem } from "@/lib/review";
import { cn } from "@/lib/utils";

const cardStyles = {
  confirmed: "border-foreground bg-card",
  unclear: "border-unclear bg-card",
  missing: "border-dashed border-missing bg-card",
} as const;

interface ReviewCardProps {
  item: ReviewItem;
  message: string;
  dispatch: Dispatch<ReviewAction>;
}

export function ReviewCard({ item, message, dispatch }: ReviewCardProps) {
  const [editing, setEditing] = useState(false);
  const { original, edits, checked } = item;
  const { classification, description, question } = currentValues(item);
  const id = original.id;
  const moved = classification !== original.classification;
  const flagged = original.needs_review && !checked && !edits;
  // Missing means that the client wrote nothing about it, so no quote may stand beside it.
  const quote = classification === "missing" ? null : original.source_text;
  const options = question === (original.question ?? "") ? original.options : [];

  return (
    <details className={cn("group rounded-lg border px-4 sm:px-5", cardStyles[classification])}>
      <summary className="flex cursor-pointer list-none items-start gap-3 py-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words">{original.title}</span>
          <span className="mt-1 block leading-relaxed break-words text-muted-foreground group-open:hidden">
            {quote ? `“${quote}”` : classification === "missing" ? original.reason : "No quote from the client"}
          </span>
          {(edits || flagged || (original.needs_review && checked)) && (
            <span className="mt-2 flex flex-wrap gap-2">
              {edits && (
                <Badge>
                  <PencilLine aria-hidden="true" />
                  Edited by you
                </Badge>
              )}
              {flagged && (
                <Badge variant="unclear">
                  <TriangleAlert aria-hidden="true" />
                  Needs review
                </Badge>
              )}
              {!edits && original.needs_review && checked && <Badge>Checked by you</Badge>}
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="space-y-4 border-t py-4">
        <Field label={edits && description !== original.description ? "Description, edited by you" : "Description"}>
          <p className="whitespace-pre-line">{description}</p>
        </Field>

        {quote && (
          <Field label="In the client's words">
            <SourceQuote message={message} sourceText={quote} />
          </Field>
        )}

        {moved ? (
          <Field label={`Why it is ${classification}`}>
            <p>
              You moved this from {formatCategory(original.classification)}.
              {classification === "confirmed" &&
                !quote &&
                " The client's message does not say it, so keep the client's answer as proof."}
            </p>
          </Field>
        ) : (
          <Field label={classification === "missing" ? "Why it matters" : `Why it is ${classification}`}>
            <p>{original.reason}</p>
          </Field>
        )}

        {classification !== "confirmed" && question && (
          <Field
            label={
              question === (original.question ?? "")
                ? "Suggested question"
                : "Question for the client, edited by you"
            }
          >
            <p>{question}</p>
            {options.length > 0 && (
              <ul className="mt-1.5 list-disc pl-5 text-muted-foreground">
                {options.map((option) => (
                  <li key={option}>{option}</li>
                ))}
              </ul>
            )}
          </Field>
        )}

        {editing ? (
          <ReviewForm
            itemId={id}
            values={{ classification, description, question }}
            onCancel={() => setEditing(false)}
            onSave={(values) => {
              dispatch({ type: "save", id, edits: values });
              setEditing(false);
            }}
          />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {formatCategory(original.category)}. AI confidence: {original.confidence}.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                Edit
              </Button>
              {flagged && (
                <Button type="button" size="sm" variant="outline" onClick={() => dispatch({ type: "check", id })}>
                  Mark as checked
                </Button>
              )}
              {edits && (
                <Button type="button" size="sm" variant="ghost" onClick={() => dispatch({ type: "undo", id })}>
                  Undo my changes
                </Button>
              )}
              {original.classification === "missing" && (
                <Button type="button" size="sm" variant="ghost" onClick={() => dispatch({ type: "remove", id })}>
                  Remove suggestion
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </details>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="leading-relaxed break-words">
      <p className="mb-0.5 text-sm font-semibold">{label}</p>
      {children}
    </div>
  );
}
