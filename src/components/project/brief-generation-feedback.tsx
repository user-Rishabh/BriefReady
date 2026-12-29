import { AnalysisError } from "@/components/project/analysis-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { useBriefGeneration } from "@/hooks/use-brief-generation";

interface BriefGenerationFeedbackProps {
  generation: ReturnType<typeof useBriefGeneration>;
  hasBrief: boolean;
}

/** Shows an error, or asks what should happen to the user's edits. */
export function BriefGenerationFeedback({ generation, hasBrief }: BriefGenerationFeedbackProps) {
  const { failure, decision, generate } = generation;

  return (
    <>
      <div role="alert">
        {failure && (
          <AnalysisError
            title={hasBrief ? "The brief was not updated" : "The brief was not made"}
            message={failure.message}
            retryable={failure.retryable}
            onRetry={() => void generate()}
          />
        )}
      </div>
      {decision && (
        <ConfirmDialog
          title="Update the brief?"
          actions={[
            { label: "Keep my edits and update", onSelect: decision.keepEdits },
            { label: "Replace my edits", onSelect: decision.replaceEdits },
          ]}
          onClose={decision.close}
        >
          <p>You have edited this brief yourself. Choose what happens to those edits.</p>
          {decision.conflicts.competing.length > 0 && (
            <ConflictList
              title="Also changed in your review. If you keep your edits, this wording stays:"
              items={decision.conflicts.competing}
            />
          )}
          {decision.conflicts.dropped.length > 0 && (
            <ConflictList
              title="Will go in either case, because the point has moved or is no longer in your review:"
              items={decision.conflicts.dropped}
            />
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function ConflictList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="font-semibold text-foreground">{title}</p>
      <ul className="mt-1 list-disc pl-5">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
