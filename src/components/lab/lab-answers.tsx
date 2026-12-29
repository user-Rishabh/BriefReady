"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { addAnswersToBrief, briefSections, resolutionLabels, suggestSection, waitingAnswers } from "@/lib/lab";
import { refreshMessages } from "@/lib/message-refresh";
import { updateProject } from "@/lib/project-store";
import type { Project } from "@/types/project";

/** Offers the answers from the Interpretation Lab. The brief changes only when the user agrees. */
export function LabAnswers({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  const answers = waitingAnswers(project);
  if (answers.length === 0) return null;
  const amount = answers.length === 1 ? "1 answer" : `${answers.length} answers`;

  return (
    <div className="shrink-0 px-5 pt-4 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-lg bg-primary-surface px-4 py-3">
        <p className="flex items-center gap-2.5">
          <FlaskConical aria-hidden="true" className="size-5 shrink-0 text-primary" />
          {amount} from the Interpretation Lab {answers.length === 1 ? "is" : "are"} not in this brief yet.
        </p>
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          Add to brief
        </Button>
      </div>
      {open && (
        <ConfirmDialog
          title={`Add ${amount} to the brief?`}
          actions={[
            {
              label: `Add ${amount}`,
              onSelect: () => {
                updateProject(project.id, (current) => addAnswersToBrief(current, waitingAnswers(current)));
                void refreshMessages(project.id);
              },
            },
          ]}
          onClose={() => setOpen(false)}
        >
          <ul className="divide-y text-foreground">
            {answers.map(({ sessionId, decision, kind, answer }) => (
              <li key={`${sessionId}-${decision.id}`} className="py-3 first:pt-0">
                <p className="font-semibold">{answer}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <Badge variant={kind === "my_decision" ? "outline" : "neutral"}>{resolutionLabels[kind]}</Badge>
                  Goes to {briefSections.find(({ value }) => value === suggestSection(decision))?.label}
                </p>
              </li>
            ))}
          </ul>
          <p>
            Your own decisions are marked as not confirmed by the client.
            {project.brief?.approval && " Your approval of the brief is removed, because the brief changes."}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
