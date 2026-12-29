import { typeLabels } from "@/components/lab/decision-view";
import { progressOf } from "@/components/lab/run-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { formatDateTime } from "@/lib/format";
import { labQuestionsAsText, statuses } from "@/lib/lab";
import type { LabSession } from "@/types/lab";

interface HistoryDialogProps {
  sessions: LabSession[];
  shownId: string | undefined;
  onShow: (id: string) => void;
  /** Left out while a test is running. */
  onRunAgain?: () => void;
  onClose: () => void;
}

/** Every session with its settings and the separate answers. Failed ones stay in the list. */
export function HistoryDialog({ sessions, shownId, onShow, onRunAgain, onClose }: HistoryDialogProps) {
  const shown = sessions.find(({ id }) => id === shownId);
  const score = shown?.comparison.result?.score;

  return (
    <ConfirmDialog wide title="More details" closeLabel="Close" onClose={onClose}>
      {score && shown && (
        <div className="text-foreground">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-[auto_auto_1fr]">
            {statuses.map(({ key, label, help }) => (
              <div key={key} className="contents">
                <dt>{label}</dt>
                <dd className="font-semibold tabular-nums">{score[key]}</dd>
                <dd className="text-sm text-muted-foreground max-sm:hidden">{help}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">
            “{score.consistent} of {score.comparable}” counts Agree and Same guess, out of all decisions with a clear
            result. Cannot determine is not counted. It is not a quality score, and it does not predict success.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton label="Copy questions" getText={() => labQuestionsAsText(shown)} />
            {onRunAgain && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  onRunAgain();
                  onClose();
                }}
              >
                Run again
              </Button>
            )}
          </div>
        </div>
      )}
      <h3 className="pt-3 text-lg font-semibold text-foreground">All tests</h3>
      <ol className="space-y-3 text-foreground">
        {sessions.map((session) => {
          const settings = session.runs.find(({ result }) => result)?.result?.settings;
          const result = session.comparison.result;
          return (
            <li key={session.id}>
              <details className="rounded-lg border px-4">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 py-3">
                  <span className="font-semibold">{formatDateTime(session.startedAt)}</span>
                  <span className="text-sm text-muted-foreground">
                    {result
                      ? `${result.score.consistent} of ${result.score.comparable} understood the same way`
                      : "No comparison"}
                  </span>
                  {session.id === shownId && <Badge>Shown now</Badge>}
                </summary>
                <div className="space-y-4 border-t py-4 text-[0.9375rem]">
                  {settings && (
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                      {[
                        ["Model", `${settings.provider}, ${settings.model}`],
                        ["Thinking", settings.thinking_level],
                        ["Temperature", settings.temperature],
                        ["Prompt version", settings.prompt_version],
                        [
                          "Same input for all readings",
                          `Message ${settings.request_hash}, instructions ${settings.instructions_hash}, format ${settings.schema_hash}`,
                        ],
                        ...(result
                          ? [["Comparison", `${result.info.model}, ${result.info.prompt_version}, ${formatDateTime(result.info.compared_at)}`]]
                          : []),
                      ].map(([label, value]) => (
                        <div key={label} className="contents">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className="min-w-0 break-words">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {session.runs.map((run) => (
                    <div key={run.number}>
                      <p className="font-semibold">
                        Reading {run.number}: {progressOf(session).runs[run.number - 1].status}
                      </p>
                      <ul className="text-sm text-muted-foreground">
                        {run.attempts.map((attempt) => (
                          <li key={attempt.startedAt}>
                            Started {formatDateTime(attempt.startedAt)}
                            {attempt.finishedAt && `, ended ${formatDateTime(attempt.finishedAt)}`}
                            {attempt.error && `. Failed: ${attempt.error}`}
                          </li>
                        ))}
                      </ul>
                      {run.result && run.result.items.length > 0 && (
                        <details className="mt-1">
                          <summary className="w-fit cursor-pointer underline underline-offset-4">
                            Read its {run.result.items.length} interpretations
                          </summary>
                          <ul className="mt-2 space-y-2">
                            {run.result.items.map((item) => (
                              <li key={item.id}>
                                <span className="font-medium">{item.title}: </span>
                                {item.description}{" "}
                                <span className="text-sm text-muted-foreground">
                                  ({typeLabels[item.interpretation_type]}
                                  {item.source_text && `, “${item.source_text}”`})
                                </span>
                              </li>
                            ))}
                          </ul>
                          {run.result.warnings.length > 0 && (
                            <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                              {run.result.warnings.map((warning, index) => (
                                <li key={index}>{warning.message}</li>
                              ))}
                            </ul>
                          )}
                        </details>
                      )}
                      {run.result?.items.length === 0 && (
                        <p className="text-sm text-muted-foreground">The full answer was removed to save space.</p>
                      )}
                    </div>
                  ))}
                  {result?.identical_runs && (
                    <p className="text-muted-foreground">Two readings came back with exactly the same text.</p>
                  )}
                  {result && session.id !== shownId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onShow(session.id);
                        onClose();
                      }}
                    >
                      Show this result
                    </Button>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </ConfirmDialog>
  );
}
