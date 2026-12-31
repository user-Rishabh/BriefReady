"use client";

import { useState } from "react";
import Link from "next/link";
import { Share2 } from "lucide-react";

import { SharePreviewDialog } from "@/components/blueprint/share-preview-dialog";
import { ClientMessage } from "@/components/brief/client-message";
import { QuestionList } from "@/components/brief/question-list";
import { useOpenProject } from "@/components/project/project-shell";
import { StepLayout } from "@/components/project/step-layout";
import { WithBrief } from "@/components/project/with-brief";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import {
  approve,
  changeWorkingState,
  describeStatus,
  isOutdated,
  messageBasis,
  summarise,
  visibleQuestions,
  withdrawApproval,
} from "@/lib/brief";
import { briefAsText, COMMITMENT_WARNING } from "@/lib/brief-text";
import { selectedProposalsOf } from "@/lib/client-preview-export";
import { formatDateTime } from "@/lib/format";
import { updateProject } from "@/lib/project-store";
import { cn } from "@/lib/utils";
import type { Brief } from "@/types/brief";
import type { Project } from "@/types/project";

export function SendStep() {
  const project = useOpenProject();
  const { id, brief } = project;
  const [part, setPart] = useState<"message" | "questions">("message");
  const [shareOpen, setShareOpen] = useState(false);
  const proposals = selectedProposalsOf(project);
  const onChange = (change: (brief: Brief) => Brief) =>
    updateProject(id, (current) => changeWorkingState(current, change));

  return (
    <StepLayout
      title="Send the message and approve the brief"
      hint={brief ? <ApprovalHint project={{ ...project, brief }} /> : "The message is made from the brief."}
      action={
        brief && (
          <>
            <Button asChild><Link href={`/collaborate?local=${encodeURIComponent(id)}`}>Client review</Link></Button>
            <Button type="button" variant="outline" onClick={() => setShareOpen(true)}>
              <Share2 aria-hidden="true" className="size-4" />
              Share preview
            </Button>
            <ApprovalActions project={{ ...project, brief }} />
          </>
        )
      }
    >
      <WithBrief>
        {({ brief }) => (
          <>
            <div role="group" aria-label="Show" className="flex shrink-0 gap-1.5 px-5 pt-4 sm:px-8 lg:hidden">
              {(["message", "questions"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={part === key}
                  onClick={() => setPart(key)}
                  className={cn(
                    "min-h-10 flex-1 rounded-md border border-transparent px-3 transition-colors hover:bg-accent",
                    part === key && "border-primary bg-primary-surface font-semibold text-primary",
                  )}
                >
                  {key === "message" ? "Message" : `Questions ${visibleQuestions(brief).length}`}
                </button>
              ))}
            </div>
            <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-5 px-5 pt-4 pb-5 sm:px-8 lg:grid-cols-[7fr_5fr]">
              <section
                id="message"
                aria-labelledby="message-title"
                className={cn("relative min-h-0 overflow-y-auto rounded-lg border bg-card p-5", part !== "message" && "max-lg:hidden")}
              >
                <h3 id="message-title" className="sr-only">
                  Message for your client
                </h3>
                <ClientMessage brief={brief} proposals={proposals} onChange={onChange} />
              </section>
              <section
                id="questions"
                aria-labelledby="questions-title"
                className={cn("relative min-h-0 overflow-y-auto rounded-lg border p-5", part !== "questions" && "max-lg:hidden")}
              >
                <h3 id="questions-title" className="text-lg font-semibold">
                  Questions for your client
                </h3>
                <p className="mt-1 mb-4 text-muted-foreground">
                  Most important first. Click a question to see details or change it.
                </p>
                <QuestionList brief={brief} onChange={onChange} />
              </section>
            </div>
          </>
        )}
      </WithBrief>
      {shareOpen && <SharePreviewDialog project={project} onClose={() => setShareOpen(false)} />}
    </StepLayout>
  );
}

type ProjectWithBrief = Project & { brief: Brief };

const isCopied = ({ copied, ...brief }: Brief) =>
  copied !== undefined && copied.basis === messageBasis(brief, copied.length);

function ApprovalHint({ project }: { project: ProjectWithBrief }) {
  const { approval, approvalRemoved } = project.brief;
  const { open, final } = describeStatus(project);
  const copied = isCopied(project.brief);

  if (isOutdated(project)) return <p>Update the brief first. You have changed a point.</p>;
  if (approval) {
    return (
      <p>
        <span className="font-semibold text-foreground">
          {final ? "You approved this brief" : `Approved as a preliminary brief with ${open} open ${open === 1 ? "point" : "points"}`}
        </span>
        , {formatDateTime(approval.at)}. This is your approval, not the client&apos;s.
        {!copied && " Copy the message to finish."}
      </p>
    );
  }
  if (approvalRemoved) {
    return <p className="text-unclear">Your approval was removed because the brief changed. Check it and approve it again.</p>;
  }
  return <p>{copied ? "Message copied. Send it yourself, then approve the brief." : "First copy the message, then approve the brief."}</p>;
}

function ApprovalActions({ project }: { project: ProjectWithBrief }) {
  const [confirming, setConfirming] = useState(false);
  const { id, brief } = project;
  const { included, toBeConfirmed, notSpecified, open } = summarise(brief);
  const label = open > 0 ? "Approve as preliminary brief" : "Approve brief";

  if (brief.approval) {
    return (
      <>
        <Button type="button" size="sm" variant="ghost" onClick={() => updateProject(id, withdrawApproval)}>
          Withdraw approval
        </Button>
        <CopyButton label="Copy Brief" getText={() => briefAsText(project)} />
      </>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant={isCopied(brief) ? "default" : "outline"}
        disabled={isOutdated(project)}
        onClick={() => setConfirming(true)}
      >
        {open > 0 ? "Approve preliminary brief" : "Approve brief"}
      </Button>
      {confirming && (
        <ConfirmDialog
          title="Approve this brief?"
          actions={[{ label, onSelect: () => updateProject(id, approve) }]}
          onClose={() => setConfirming(false)}
        >
          <ul className="list-disc pl-5 text-foreground">
            <li>{included.length} confirmed</li>
            <li>{toBeConfirmed.length} unclear</li>
            <li>{notSpecified.length} missing</li>
          </ul>
          {open > 0 && <p>{COMMITMENT_WARNING} Approving the brief does not settle them.</p>}
          <p>This is your approval, not the client&apos;s. Any later change to the brief removes it.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
