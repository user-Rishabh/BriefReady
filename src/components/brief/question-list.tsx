"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

import { RemovedList } from "@/components/brief/removed-list";
import { TextForm } from "@/components/brief/text-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { editQuestion, isQuestionEdited, moveQuestion, setQuestionRemoved, visibleQuestions } from "@/lib/brief";
import { questionsAsText } from "@/lib/brief-text";
import type { Brief, Priority } from "@/types/brief";

const levels: { priority: Priority; title: string; description: string }[] = [
  { priority: "high", title: "High priority", description: "Can change the scope, cost or time." },
  { priority: "medium", title: "Medium priority", description: "Affects details or who does what." },
  { priority: "low", title: "Low priority", description: "Improves the result, but does not stop planning." },
];

interface QuestionListProps {
  brief: Brief;
  onChange: (change: (brief: Brief) => Brief) => void;
}

export function QuestionList({ brief, onChange }: QuestionListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const questions = visibleQuestions(brief);

  return (
    <div className="mt-5">
      {questions.length === 0 && <p>There are no open questions.</p>}
      {levels.map(({ priority, title, description }) => {
        const group = questions.filter((item) => item.priority === priority);
        if (group.length === 0) return null;
        return (
          <section key={priority} className="mt-6 first:mt-0">
            <h4 className="font-semibold">{title}</h4>
            <p className="text-muted-foreground">{description}</p>
            <ol className="mt-3 divide-y rounded-lg border bg-card px-4 sm:px-5">
              {group.map((item, index) => (
                <li key={item.id} className="py-3">
                  {editingId === item.id ? (
                    <TextForm
                      label="Question for the client"
                      initial={item.question}
                      onCancel={() => setEditingId(null)}
                      onSave={(text) => {
                        onChange((current) => editQuestion(current, item.id, text));
                        setEditingId(null);
                      }}
                    />
                  ) : (
                    <>
                      <p className="font-medium break-words">{item.question}</p>
                      {item.options.length > 0 && (
                        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                          {item.options.map((option) => (
                            <li key={option}>{option}</li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-1.5 text-sm text-muted-foreground">
                        Why {priority}: {item.priority_reason}
                      </p>
                      {isQuestionEdited(item) && <Badge className="mt-2">Edited by you</Badge>}
                      <div className="mt-1 -ml-3 flex flex-wrap items-center">
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(item.id)}>
                          Edit<span className="sr-only"> question: {item.question}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => onChange((current) => setQuestionRemoved(current, item.id, true))}
                        >
                          Remove<span className="sr-only"> question: {item.question}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={index === 0}
                          aria-label={`Move up: ${item.question}`}
                          onClick={() => onChange((current) => moveQuestion(current, item.id, -1))}
                        >
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={index === group.length - 1}
                          aria-label={`Move down: ${item.question}`}
                          onClick={() => onChange((current) => moveQuestion(current, item.id, 1))}
                        >
                          <ArrowDown aria-hidden="true" />
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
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
