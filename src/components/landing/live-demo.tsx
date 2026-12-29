"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CircleDashed, CircleHelp, RotateCcw } from "lucide-react";

import { MarkedMessage } from "@/components/landing/marked-message";
import { Button } from "@/components/ui/button";
import { exampleQuestions, questionOrder } from "@/lib/example-demo";
import { exampleRequirements } from "@/lib/example-request";
import { NEW_ANALYSIS_PATH } from "@/lib/site";
import { cn } from "@/lib/utils";

const confirmed = exampleRequirements.filter(({ status }) => status === "confirmed").map(({ id }) => id);

/** The visitor answers as the client, and each answer makes one more point clear. */
export function LiveDemo() {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeId, setActiveId] = useState<string | null>(questionOrder[0]);
  const clear = new Set([...confirmed, ...Object.keys(answers)]);
  const total = exampleRequirements.length;
  const active = exampleRequirements.find(({ id }) => id === activeId);
  const ask = activeId ? exampleQuestions[activeId] : undefined;
  const finished = clear.size === total;

  function answer(id: string, value: string) {
    const next = { ...answers, [id]: value };
    setAnswers(next);
    setActiveId(questionOrder.find((key) => !(key in next)) ?? null);
  }

  return (
    <div className="overflow-hidden rounded-xl bg-card text-foreground">
      <div className="p-5 sm:p-6">
        <h2 className="mb-2 text-sm text-muted-foreground">Try it: you are the client. Your message says</h2>
        <MarkedMessage activeId={activeId} clear={clear} onSelect={setActiveId} />
      </div>

      <div className="flex min-h-44 flex-col justify-center border-y bg-primary-surface px-5 py-4 sm:px-6" aria-live="polite">
        <div key={activeId ?? "end"} className="animate-point">
          {active ? (
            <>
              <p className="text-lg font-semibold">{ask?.question ?? active.title}</p>
              {ask && !(active.id in answers) ? (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ask.answers.map((value) => (
                      <Button key={value} type="button" variant="outline" onClick={() => answer(active.id, value)}>
                        {value}
                      </Button>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {active.status === "missing" ? "The message says nothing about this." : active.explanation}
                  </p>
                </>
              ) : (
                <p className="mt-1.5">
                  {ask ? `You answered: ${answers[active.id]}. Now it can go into the brief.` : active.explanation}
                </p>
              )}
            </>
          ) : finished ? (
            <>
              <p className="text-lg font-semibold">All clear. Nobody has to guess now.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href={NEW_ANALYSIS_PATH}>Try it with a real message</Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setAnswers({});
                    setActiveId(questionOrder[0]);
                  }}
                >
                  <RotateCcw aria-hidden="true" />
                  Start again
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <p className="shrink-0 font-semibold">
            Brief: {clear.size} of {total} clear
          </p>
          <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${(clear.size / total) * 100}%` }}
            />
          </div>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {exampleRequirements.map(({ id, title, status }) => {
            const isClear = clear.has(id);
            const Icon = isClear ? Check : status === "missing" ? CircleDashed : CircleHelp;
            return (
              <li key={id}>
                <button
                  key={String(isClear)}
                  type="button"
                  aria-pressed={activeId === id}
                  onClick={() => setActiveId(id)}
                  className={cn(
                    "flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 text-[0.9375rem] transition-shadow",
                    isClear
                      ? "border-transparent bg-highlight"
                      : status === "missing"
                        ? "border-dashed border-missing text-missing"
                        : "border-transparent bg-unclear-surface text-unclear",
                    id in answers && "animate-pop",
                    activeId === id && "ring-2 ring-primary",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span>
                    {title}
                    {answers[id] && `: ${answers[id]}`}
                  </span>
                  <span className="sr-only">, {isClear ? "clear" : status}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
