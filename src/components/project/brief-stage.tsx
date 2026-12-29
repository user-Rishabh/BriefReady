"use client";

import { useRouter } from "next/navigation";

import { BriefDocument } from "@/components/brief/brief-document";
import { DeliverablesChecklist } from "@/components/brief/deliverables-checklist";
import { StageFooter, StagePage, StageSection } from "@/components/project/stage-layout";
import { WithBrief } from "@/components/project/with-brief";
import { Button } from "@/components/ui/button";
import { changeContent, changeWorkingState, isOutdated, markChecked, summarise } from "@/lib/brief";
import { updateProject } from "@/lib/project-store";
import { stagePath } from "@/lib/stages";
import type { Brief } from "@/types/brief";

export function BriefStage() {
  const router = useRouter();

  return (
    <StagePage
      title="Project Brief"
      description="What is agreed and what is still open. Edit anything that is wrong. Your changes are saved right away."
    >
      <WithBrief>
        {(project) => {
          const { id, brief } = project;
          const { included, toBeConfirmed, notSpecified, open } = summarise(brief);
          const onContent = (change: (brief: Brief) => Brief) =>
            updateProject(id, (current) => changeContent(current, change));
          const onWorkingState = (change: (brief: Brief) => Brief) =>
            updateProject(id, (current) => changeWorkingState(current, change));

          return (
            <>
              <p id="brief-totals" className="mt-5">
                <span className="font-semibold">
                  {included.length} included, {toBeConfirmed.length} to be confirmed, {notSpecified.length} not yet
                  specified.
                </span>
                {open > 0 && " Open points are not commitments."}
              </p>
              <BriefDocument brief={brief} onChange={onContent} />
              <StageSection
                id="deliverables"
                title="Project Deliverables"
                description="The agreed work. Tick an item when you have delivered it."
              >
                <DeliverablesChecklist brief={brief} onChange={onContent} onProgress={onWorkingState} />
              </StageSection>
              <StageFooter
                stage="brief"
                hint={
                  isOutdated(project)
                    ? "Update the brief at the top of this page before you continue."
                    : "Continue when you have checked the brief. This marks the step as done."
                }
              >
                <Button
                  type="button"
                  size="lg"
                  disabled={isOutdated(project)}
                  onClick={() => {
                    onWorkingState(markChecked);
                    router.push(stagePath(id, "communication"));
                  }}
                >
                  Continue to Communication
                </Button>
              </StageFooter>
            </>
          );
        }}
      </WithBrief>
    </StagePage>
  );
}
