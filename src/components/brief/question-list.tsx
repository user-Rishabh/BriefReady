"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, PencilLine } from "lucide-react";

import { RemovedList } from "@/components/brief/removed-list";
import { TextForm } from "@/components/brief/text-form";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  CONCISE_QUESTIONS,
  editQuestion,
  isQuestionEdited,
  moveQuestion,
  setQuestionRemoved,
  visibleQuestions,
} from "@/lib/brief";
import { questionsAsText } from "@/lib/brief-text";
import { cn } from "@/lib/utils";
import type { Brief, BriefQuestion } from "@/types/brief";

const priorityLabels = { high: "High", medium: "Medium", low: "Low" } as const;

interface QuestionListProps {
  brief: Brief;
  onChange: (change: (brief: Brief) => Brief) => void;
}

/** A short numbered list. Only the opened question shows its details and buttons. */
export function QuestionList({ brief, onChange }: QuestionListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const questions = visibleQuestions(brief);
  const parts = [
    { title: "In both messages", items: questions.slice(0, CONCISE_QUESTIONS), start: 1 },
    {
      title: "Only in the detailed message",
      items: questions.slice(CONCISE_QUESTIONS),
      start: CONCISE_QUESTIONS + 1,
    },
  ].filter(({ items }) => items.length > 0);

  return (
    <div>
      {questions.length === 0 && <p>There are no open questions.</p>}
      {parts.map(({ title, items, start }) => (
        <section key={title} className="mt-5 first:mt-0">
          {parts.length > 1 && <h4 className="mb-2 text-sm text-muted-foreground">{title}</h4>}
          <ol start={start} className="divide-y overflow-hidden rounded-lg border bg-card">
            {items.map((item, index) => (
              <QuestionRow
                key={item.id}
                item={item}
                number={start + index}
                // Questions change places only with others of the same priority.
                canMoveUp={questions[start + index - 2]?.priority === item.priority}
                canMoveDown={questions[start + index]?.priority === item.priority}
                open={openId === item.id}
                onToggle={() => setOpenId((current) => (current === item.id ? null : item.id))}
                onChange={onChange}
              />
            ))}
          </ol>
        </section>
      ))}
      <RemovedList
        items={brief.questions.filter((item) => item.removed).map(({ id, question }) => ({ id, text: question }))}
        onRestore={(id) => onChange((current) => setQuestionRemoved(current, id, false))}
      />
      {questions.length > 0 && (
        <div className="mt-4">
          <CopyButton label="Copy questions" getText={() => questionsAsText(brief)} />
        </div>
      )}
    </div>
  );
}

interface QuestionRowProps extends Pick<QuestionListProps, "onChange"> {
  item: BriefQuestion;
  number: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  open: boolean;
  onToggle: () => void;
}

function QuestionRow({ item, number, canMoveUp, canMoveDown, open, onToggle, onChange }: QuestionRowProps) {
  const [editing, setEditing] = useState(false);
  const detailsId = `question-${item.id}`;

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => {
          setEditing(false);
          onToggle();
        }}
        className={cn(
          "flex min-h-12 w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent",
          open && "bg-primary-surface hover:bg-primary-surface",
        )}
      >
        <span aria-hidden="true" className="w-5 shrink-0 font-semibold text-primary tabular-nums">
          {number}
        </span>
        <span className={cn("min-w-0 flex-1 break-words", open && "font-semibold")}>{item.question}</span>
        {isQuestionEdited(item) && (
          <PencilLine aria-label="Edited by you" className="mt-1 size-4 shrink-0 text-muted-foreground" />
        )}
        <ChevronDown
          aria-hidden="true"
          className={cn("mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>
      <div id={detailsId} hidden={!open} className="py-4 pr-4 pl-12">
        {editing ? (
          <TextForm
            label="Question for the client"
            initial={item.question}
            onCancel={() => setEditing(false)}
            onSave={(text) => {
              onChange((current) => editQuestion(current, item.id, text));
              setEditing(false);
            }}
          />
        ) : (
          <>
            {item.options.length > 0 && (
              <>
                <p className="text-sm text-muted-foreground">Answers you suggest</p>
                <ul className="mt-1.5 mb-4 flex flex-wrap gap-1.5">
                  {item.options.map((option) => (
                    <li key={option} className="rounded-md bg-secondary px-2.5 py-1 text-[0.9375rem]">
                      {option}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="text-sm text-muted-foreground">{priorityLabels[item.priority]} priority</p>
            <p className="mt-0.5">{item.priority_reason}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                Edit<span className="sr-only"> question: {item.question}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onChange((current) => setQuestionRemoved(current, item.id, true))}
              >
                Remove<span className="sr-only"> question: {item.question}</span>
              </Button>
              {canMoveUp && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange((current) => moveQuestion(current, item.id, -1))}
                >
                  <ArrowUp aria-hidden="true" />
                  Move up
                </Button>
              )}
              {canMoveDown && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange((current) => moveQuestion(current, item.id, 1))}
                >
                  <ArrowDown aria-hidden="true" />
                  Move down
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </li>
  );
}
