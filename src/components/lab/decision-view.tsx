"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, MessageCircleQuestion, PencilLine, TriangleAlert } from "lucide-react";

import { TextForm } from "@/components/brief/text-form";
import { Branches, readingColours } from "@/components/lab/branches";
import { DecisionBadge } from "@/components/lab/decision-badge";
import { ResolveForm } from "@/components/lab/resolve-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  askClient,
  changeFinding,
  changeSession,
  findConfirmedDoubts,
  findCoveringQuestion,
  findingOf,
  meaningGroups,
  questionOf,
  resolutionLabels,
  stopAsking,
  verdictOf,
} from "@/lib/lab";
import { refreshMessages } from "@/lib/message-refresh";
import { updateProject } from "@/lib/project-store";
import { stagePath } from "@/lib/stages";
import { cn } from "@/lib/utils";
import type { Decision, Finding, LabSession } from "@/types/lab";
import type { Project } from "@/types/project";

export const typeLabels = { explicit: "client said it", inferred: "guess", unresolved: "left open" } as const;

interface DecisionViewProps {
  project: Project;
  session: LabSession;
  decision: Decision;
}

/** The client's words, the three readings of them, and the two ways to settle the difference. */
export function DecisionView({ project, session, decision }: DecisionViewProps) {
  const [mode, setMode] = useState<"read" | "question" | "answer">("read");
  const finding = findingOf(session, decision.id);
  const question = questionOf(session, decision);
  const groups = meaningGroups(decision);
  const doubts = findConfirmedDoubts(project, decision);
  const settled = decision.status === "agree";
  const covering = finding.asked && project.brief ? findCoveringQuestion(project.brief, session, decision) : undefined;

  const save = (change: Partial<Finding>) =>
    updateProject(project.id, (current) =>
      changeSession(current, session.id, (latest) => changeFinding(latest, decision.id, change)),
    );
  function changeAsking(change: typeof askClient) {
    updateProject(project.id, (current) => change(current, session.id, decision));
    void refreshMessages(project.id);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          <h3 className="text-xl font-bold tracking-tight break-words">{decision.title}</h3>
          <DecisionBadge status={decision.status} />
        </div>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <span className="text-muted-foreground">
            {decision.evidence.length > 0 ? "The client wrote" : "The client wrote nothing about this"}
          </span>
          {decision.evidence.map((quote) => (
            <mark key={quote} className="rounded-sm bg-highlight px-2 text-lg text-foreground">
              “{quote}”
            </mark>
          ))}
        </p>
      </div>

      <Branches />

      <ol aria-label="Readings" className="grid gap-2 sm:grid-cols-3">
        {decision.positions.map((position, index) => {
          const group = groups[index];
          return (
            <li
              key={position.run_number}
              className={cn(
                "rounded-lg border p-3.5",
                group === null ? "border-dashed text-muted-foreground" : readingColours[group],
              )}
            >
              <p className="text-sm text-muted-foreground">
                Reading {position.run_number}
                {position.interpretation_types.length > 0 &&
                  `, ${[...new Set(position.interpretation_types)].map((type) => typeLabels[type]).join(", ")}`}
              </p>
              {position.descriptions.length > 0 ? (
                position.descriptions.map((text, line) => (
                  <p key={line} className="mt-1 leading-snug font-semibold break-words">
                    {text}
                  </p>
                ))
              ) : (
                <p className="mt-1">Leaves this out</p>
              )}
              {position.same_as.length > 0 && (
                <p className="mt-1.5 text-sm text-muted-foreground">Same as Reading {position.same_as.join(" and ")}</p>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-4 text-center text-lg font-semibold">{verdictOf(decision)}</p>
      <p className="mx-auto mt-0.5 max-w-2xl text-center leading-relaxed text-muted-foreground">{decision.why}</p>

      {!settled && (
        <div className="mt-4 rounded-lg border border-input p-4">
          {mode === "answer" ? (
            <ResolveForm
              onCancel={() => setMode("read")}
              onSave={(kind, answer) => {
                // An answered question no longer has to be asked.
                if (finding.asked) changeAsking(stopAsking);
                save({ resolution: { kind, answer, at: new Date().toISOString(), inBrief: false } });
                setMode("read");
              }}
            />
          ) : mode === "question" ? (
            <TextForm
              label="Question for your client"
              initial={question}
              onCancel={() => setMode("read")}
              onSave={(text) => {
                if (finding.asked) changeAsking(stopAsking);
                save({ question: text });
                if (finding.asked) changeAsking(askClient);
                setMode("read");
              }}
            />
          ) : finding.resolution ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={finding.resolution.kind === "my_decision" ? "outline" : "neutral"}>
                  {resolutionLabels[finding.resolution.kind]}
                </Badge>
                {finding.resolution.kind === "my_decision" && (
                  <span className="text-sm text-muted-foreground">Not confirmed by the client</span>
                )}
              </div>
              <p className="mt-2 text-lg font-semibold break-words whitespace-pre-line">{finding.resolution.answer}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-muted-foreground">
                  {finding.resolution.inBrief
                    ? "Added to the brief."
                    : "Waiting in the Brief step. Nothing is added until you say so."}
                </p>
                <Button type="button" size="sm" variant="ghost" onClick={() => save({ resolution: null })}>
                  Reopen
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Question for your client{finding.question !== null && ", in your words"}
              </p>
              <p className="mt-0.5 text-lg font-semibold break-words">{question}</p>
              {finding.asked ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p role="status" className="flex items-center gap-2 font-semibold text-primary">
                    <Check aria-hidden="true" className="size-5 animate-pop" />
                    {covering && covering.question !== question
                      ? "Your client message already asks about this"
                      : "This will be in your client message"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setMode("answer")}>
                      I have the answer
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => changeAsking(stopAsking)}>
                      Don&apos;t ask
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" onClick={() => changeAsking(askClient)}>
                    <MessageCircleQuestion aria-hidden="true" />
                    Ask my client
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setMode("answer")}>
                    I know the answer
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {doubts.length > 0 && (
        <p className="mt-3 flex gap-2.5 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
          <TriangleAlert aria-hidden="true" className="mt-1 size-4 shrink-0" />
          <span>
            In Check, {doubts.map((title) => `“${title}”`).join(", ")} {doubts.length === 1 ? "is" : "are"} confirmed.{" "}
            <Link href={stagePath(project.id, "check")} className="underline underline-offset-4">
              Look at it again
            </Link>
          </span>
        </p>
      )}

      <details className="mt-3">
        <summary className="w-fit cursor-pointer text-muted-foreground underline-offset-4 hover:underline">
          More about this point{finding.notes && ", with your notes"}
        </summary>
        <div className="mt-3 space-y-4">
          <p className="leading-relaxed">{decision.explanation}</p>
          {!settled && mode === "read" && !finding.resolution && (
            <Button type="button" size="sm" variant="outline" onClick={() => setMode("question")}>
              <PencilLine aria-hidden="true" />
              Edit question
            </Button>
          )}
          <div>
            <Label htmlFor="lab-notes">Your notes, only for you</Label>
            <Textarea
              id="lab-notes"
              rows={2}
              maxLength={1000}
              value={finding.notes}
              onChange={(event) => save({ notes: event.target.value })}
              className="mt-1"
            />
          </div>
        </div>
      </details>
    </div>
  );
}
