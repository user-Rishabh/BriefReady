"use client";

import { useState } from "react";

import { guesses } from "@/lib/example-demo";
import { cn } from "@/lib/utils";

const people = ["The client means", "The designer draws", "The developer builds"];

export function Problem() {
  const [active, setActive] = useState(guesses[0]);

  return (
    <section aria-labelledby="problem-heading">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-16">
        <h2 id="problem-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
          One vague message, three different projects
        </h2>
        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
            Everyone fills the gaps with their own guess, and nobody notices until the work is done. Pick a phrase to
            see it happen.
          </p>
          <div role="group" aria-label="Phrases from the message" className="flex flex-wrap gap-2">
            {guesses.map((guess) => (
              <button
                key={guess.phrase}
                type="button"
                aria-pressed={guess === active}
                onClick={() => setActive(guess)}
                className={cn(
                  "min-h-11 rounded-md border border-input bg-card px-4 text-lg transition-colors hover:bg-accent",
                  guess === active && "border-highlight bg-highlight font-semibold hover:bg-highlight",
                )}
              >
                “{guess.phrase}”
              </button>
            ))}
          </div>
        </div>
        <dl aria-live="polite" className="mt-7 grid gap-3 md:grid-cols-3">
          {people.map((person, index) => (
            <div key={person} className="overflow-hidden rounded-lg border bg-card p-5">
              <dt className="text-muted-foreground">{person}</dt>
              <dd
                key={active.phrase}
                style={{ animationDelay: `${index * 90}ms`, animationFillMode: "backwards" }}
                className="mt-2 animate-point text-xl leading-snug font-semibold"
              >
                {active.readings[index]}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 max-w-3xl leading-relaxed text-muted-foreground">
          You can test this with your own message. In the{" "}
          <span className="font-semibold text-foreground">Interpretation Lab</span>, the AI reads it three separate
          times and shows where the readings differ.
        </p>
      </div>
    </section>
  );
}
