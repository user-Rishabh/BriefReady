"use client";

import Link from "next/link";

import { ClientMessage } from "@/components/brief/client-message";
import { QuestionList } from "@/components/brief/question-list";
import { StageFooter, StagePage, StageSection } from "@/components/project/stage-layout";
import { WithBrief } from "@/components/project/with-brief";
import { Button } from "@/components/ui/button";
import { changeWorkingState } from "@/lib/brief";
import { updateProject } from "@/lib/project-store";
import { stagePath, stageStates } from "@/lib/stages";
import type { Brief } from "@/types/brief";

const hints = {
  done: "You have copied the message. Send it yourself, then do the final review.",
  update: "The brief or questions have changed since you copied the message. Copy the latest version.",
  todo: "Copy the message to finish this step. You can also continue and come back later.",
};

export function CommunicationStage() {
  return (
    <StagePage
      title="Communication"
      description="Ask your client about the open points. Choose your questions, then copy the message and send it yourself."
    >
      <WithBrief>
        {(project) => {
          const { id, brief } = project;
          const state = stageStates(project).communication;
          const onChange = (change: (brief: Brief) => Brief) =>
            updateProject(id, (current) => changeWorkingState(current, change));

          return (
            <>
              <StageSection
                id="questions"
                title="Questions for Your Client"
                description="The most important questions come first."
              >
                <QuestionList brief={brief} onChange={onChange} />
              </StageSection>
              <StageSection
                id="message"
                title="Client Message"
                description="The concise version asks up to five questions. The detailed version asks all of them."
              >
                <ClientMessage brief={brief} onChange={onChange} />
              </StageSection>
              <StageFooter stage="communication" hint={hints[state]}>
                <Button asChild size="lg" variant={state === "done" ? "default" : "outline"}>
                  <Link href={stagePath(id, "review")}>Continue to Final Review</Link>
                </Button>
              </StageFooter>
            </>
          );
        }}
      </WithBrief>
    </StagePage>
  );
}
