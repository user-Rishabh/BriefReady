"use client";

import { useEffect, useRef, useState } from "react";

import { ApprovalPanel } from "@/components/brief/approval-panel";
import { BriefDocument } from "@/components/brief/brief-document";
import { ClientMessage } from "@/components/brief/client-message";
import { DeliverablesChecklist } from "@/components/brief/deliverables-checklist";
import { QuestionList } from "@/components/brief/question-list";
import { ScopeSummary } from "@/components/brief/scope-summary";
import { AnalysisError } from "@/components/workspace/analysis-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AnalysisApiError, generateBrief } from "@/lib/analysis-api";
import {
  changeContent,
  changeWorkingState,
  createBrief,
  describeStatus,
  findUpdateConflicts,
  hasBriefEdits,
  isOutdated,
  mergeBrief,
  replaceBrief,
  reviewBasis,
  summarise,
  toReviewedItems,
} from "@/lib/brief";
import { updateProject } from "@/lib/project-store";
import type { Brief, GeneratedBrief } from "@/types/brief";
import type { Project } from "@/types/project";

const steps = [
  { href: "#review", label: "Review analysis" },
  { href: "#brief", label: "Project brief" },
  { href: "#scope", label: "Scope summary" },
  { href: "#deliverables", label: "Deliverables" },
  { href: "#questions", label: "Questions" },
  { href: "#message", label: "Client message" },
  { href: "#approve", label: "Approve" },
];

type Pending = { generated: GeneratedBrief; basis: string };

export function BriefWorkspace({ project }: { project: Project }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; retryable: boolean } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const { id, brief } = project;

  useEffect(() => () => controllerRef.current?.abort(), []);

  const changeProject = (change: (project: Project) => Project) => updateProject(id, change);
  const onContent = (change: (brief: Brief) => Brief) =>
    changeProject((current) => changeContent(current, change));
  const onWorkingState = (change: (brief: Brief) => Brief) =>
    changeProject((current) => changeWorkingState(current, change));

  async function generate() {
    const controller = new AbortController();
    controllerRef.current = controller;
    const basis = reviewBasis(project.review);
    setBusy(true);
    setFailure(null);

    try {
      const items = toReviewedItems(project.review);
      const generated = await generateBrief(project.request, project.name, items, controller.signal);
      if (controller.signal.aborted) return;
      if (brief && hasBriefEdits(brief)) setPending({ generated, basis });
      else {
        changeProject((current) => ({
          ...current,
          brief: current.brief ? mergeBrief(current.brief, generated, basis) : createBrief(generated, basis),
        }));
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setFailure(
        error instanceof AnalysisApiError
          ? { message: error.message, retryable: error.retryable }
          : { message: "The brief could not be made. Try again.", retryable: true },
      );
    }
    setBusy(false);
  }

  function applyUpdate({ generated, basis }: Pending, combine: typeof mergeBrief) {
    changeProject((current) => ({
      ...current,
      brief: current.brief ? combine(current.brief, generated, basis) : createBrief(generated, basis),
    }));
  }

  const error = (
    <div role="alert">
      {failure && (
        <AnalysisError
          title={brief ? "The brief was not updated" : "The brief was not made"}
          message={failure.message}
          retryable={failure.retryable}
          onRetry={() => void generate()}
        />
      )}
    </div>
  );

  if (!brief) {
    return (
      <section id="brief" aria-labelledby="brief-heading" className="mt-14 scroll-mt-24 border-t pt-10">
        <h2 id="brief-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
          Project brief
        </h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          When you have checked the points above, turn them into a brief, a checklist, questions and a message
          for the client. Only confirmed points become agreed scope. Everything else stays open.
        </p>
        <Button type="button" size="lg" className="mt-5" disabled={busy} onClick={() => void generate()}>
          {busy ? "Making the brief" : "Generate Project Brief"}
        </Button>
        {error}
      </section>
    );
  }

  const current = { ...project, brief };
  const { label, approved } = describeStatus(current);
  const summary = summarise(brief);
  const outdated = isOutdated(project);
  const conflicts = pending && findUpdateConflicts(brief, pending.generated);

  return (
    <div className="mt-14 border-t pt-10">
      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Brief and client message</h2>
      <nav aria-label="Steps" className="mt-5">
        <ol className="flex flex-wrap gap-x-5 gap-y-2">
          {steps.map((step, index) => (
            <li key={step.href}>
              <a href={step.href} className="underline underline-offset-4">
                {index + 1}. {step.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="sticky top-16 z-10 -mx-5 mt-6 border-y bg-background px-5 py-2.5 text-[0.9375rem] sm:-mx-8 sm:px-8">
        <p>
          <span className="font-semibold">
            {label}
            {approved && label === "Preliminary brief" && ", approved by you"}
          </span>
          <span className="text-muted-foreground">
            {": "}
            {summary.included.length} included, {summary.toBeConfirmed.length} to be confirmed,{" "}
            {summary.notSpecified.length} not yet specified.
            {summary.open > 0 && " Open points are not commitments."}
          </span>
        </p>
      </div>

      {outdated && (
        <div className="mt-6 rounded-lg border border-unclear bg-unclear-surface p-5">
          <p className="font-semibold text-unclear">Your review has changed since this brief was made</p>
          <p className="mt-1 leading-relaxed">
            The brief still shows the older version. Update it to use your latest review. You decide what happens
            to your own edits.
          </p>
          <Button type="button" size="sm" className="mt-3" disabled={busy} onClick={() => void generate()}>
            {busy ? "Updating" : "Update brief"}
          </Button>
        </div>
      )}
      {error}

      <Step id="brief" title="Project brief">
        <BriefDocument project={current} onChange={onContent} />
      </Step>
      <Step id="scope" title="Scope summary">
        <ScopeSummary brief={brief} />
      </Step>
      <Step id="deliverables" title="Confirmed deliverables">
        <DeliverablesChecklist brief={brief} onChange={onContent} onProgress={onWorkingState} />
      </Step>
      <Step id="questions" title="Questions for the client">
        <QuestionList brief={brief} onChange={onWorkingState} />
      </Step>
      <Step id="message" title="Client message">
        <ClientMessage brief={brief} onChange={onWorkingState} />
      </Step>
      <Step id="approve" title="Review and approve">
        <ApprovalPanel project={current} onChange={changeProject} />
      </Step>

      {pending && conflicts && (
        <ConfirmDialog
          title="Update the brief?"
          actions={[
            { label: "Keep my edits and update", onSelect: () => applyUpdate(pending, mergeBrief) },
            { label: "Replace my edits", onSelect: () => applyUpdate(pending, replaceBrief) },
          ]}
          onClose={() => setPending(null)}
        >
          <p>You have edited this brief yourself. Choose what happens to those edits.</p>
          {conflicts.competing.length > 0 && (
            <ConflictList
              title="Also changed in your review. If you keep your edits, this wording stays:"
              items={conflicts.competing}
            />
          )}
          {conflicts.dropped.length > 0 && (
            <ConflictList
              title="Will go in either case, because the point has moved or is no longer in your review:"
              items={conflicts.dropped}
            />
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}

function Step({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-12 scroll-mt-40 sm:scroll-mt-32">
      <h3 id={`${id}-title`} className="text-xl font-semibold sm:text-2xl">
        {title}
      </h3>
      {children}
    </section>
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
