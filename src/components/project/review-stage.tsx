"use client";

import { ApprovalPanel } from "@/components/brief/approval-panel";
import { ScopeSummary } from "@/components/brief/scope-summary";
import { StageFooter, StagePage, StageSection } from "@/components/project/stage-layout";
import { WithBrief } from "@/components/project/with-brief";
import { CopyButton } from "@/components/ui/copy-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changeContent, describeStatus } from "@/lib/brief";
import { briefAsText, COMMITMENT_WARNING, finalNotes } from "@/lib/brief-text";
import { updateProject } from "@/lib/project-store";

export function ReviewStage() {
  return (
    <StagePage
      title="Final Review"
      description="Check what is included and what is still open, then approve the brief."
    >
      <WithBrief>
        {(project) => {
          const { id, brief } = project;
          const { open, final } = describeStatus(project);

          return (
            <>
              <ScopeSummary brief={brief} />
              {open > 0 && (
                <p className="mt-4 rounded-md bg-unclear-surface px-4 py-3 font-medium text-unclear">
                  {COMMITMENT_WARNING}
                </p>
              )}

              <StageSection id="notes" title="Final Notes">
                <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
                  {finalNotes(project).map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                <Label htmlFor="own-notes" className="mt-5 block">
                  Your notes
                </Label>
                <Textarea
                  id="own-notes"
                  rows={3}
                  maxLength={2000}
                  value={brief.notes}
                  aria-describedby="own-notes-help"
                  onChange={(event) => {
                    const notes = event.target.value;
                    updateProject(id, (current) => changeContent(current, (latest) => ({ ...latest, notes })));
                  }}
                  className="mt-2"
                />
                <p id="own-notes-help" className="mt-2 text-sm text-muted-foreground">
                  Notes are part of the brief. Changing them removes your approval.
                </p>
              </StageSection>

              <StageSection id="approve" title="Approval">
                <ApprovalPanel project={project} onChange={(change) => updateProject(id, change)} />
              </StageSection>

              <StageFooter
                stage="review"
                hint={
                  final
                    ? "This brief is approved. Copy it to share it with your client."
                    : "You can copy the brief at any time. The copy says that it is preliminary."
                }
              >
                <CopyButton label="Copy Brief" getText={() => briefAsText(project)} />
              </StageFooter>
            </>
          );
        }}
      </WithBrief>
    </StagePage>
  );
}
