"use client";

import { useState } from "react";

import { Branches, readingColours } from "@/components/lab/branches";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

const steps = [
  {
    title: "Check",
    description: "Paste the message. Go through each point and see if it is clear, unclear or missing.",
    picture: (
      <>
        <StatusBadge status="unclear" />
        <p className="mt-3 text-2xl font-bold tracking-tight">Cake ordering</p>
        <p className="mt-4 text-sm text-muted-foreground">The client wrote</p>
        <p className="mt-1">
          People should be able to <mark className="rounded-sm bg-highlight px-1 text-foreground">order cakes</mark>.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">Question for your client</p>
        <p className="mt-1 text-lg font-semibold">How would you like customers to place orders?</p>
      </>
    ),
  },
  {
    title: "Interpretation Lab",
    description: "Let three separate AI readings show how differently one message can be understood.",
    picture: (
      <>
        <p className="text-center text-lg">
          <mark className="rounded-sm bg-highlight px-1.5 text-foreground">“order cakes”</mark>
        </p>
        <Branches />
        <ol className="grid gap-2 sm:grid-cols-3">
          {["Order form", "WhatsApp", "Online checkout"].map((text, index) => (
            <li key={text} className={cn("rounded-lg border p-3", readingColours[index])}>
              <span className="block text-sm text-muted-foreground">Reading {index + 1}</span>
              <span className="font-semibold">{text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-center font-semibold">3 readings, 3 different results</p>
      </>
    ),
  },
  {
    title: "Brief",
    description: "Get a brief you can edit. Only clear points become agreed work. The rest stays visibly open.",
    picture: (
      <dl className="space-y-4">
        {[
          { status: "confirmed" as const, text: "Home, menu and contact page. The client sends photos." },
          { status: "unclear" as const, text: "Cake ordering, launch date, budget and style." },
          { status: "missing" as const, text: "Who writes the page text." },
        ].map(({ status, text }) => (
          <div key={status} className="border-b pb-4 last:border-0">
            <dt>
              <StatusBadge status={status} />
            </dt>
            <dd className="mt-2 text-lg">{text}</dd>
          </div>
        ))}
      </dl>
    ),
  },
  {
    title: "Send",
    description: "Copy a ready message with your questions, send it yourself and approve the brief.",
    picture: (
      <div className="max-w-md space-y-3 rounded-lg rounded-bl-none bg-primary-surface p-5 text-lg leading-relaxed">
        <p>Hi! Thanks for your message. Before we start, I have a few questions:</p>
        <ol className="list-decimal space-y-1 pl-6">
          <li>How would you like customers to place orders?</li>
          <li>What date should the website be ready by?</li>
          <li>Which currency is the 25k in?</li>
        </ol>
      </div>
    ),
  },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);

  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="border-y bg-card">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-16">
        <h2 id="how-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
          Four steps, one thing at a time
        </h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-[5fr_6fr] lg:gap-12">
          <ol className="space-y-2">
            {steps.map(({ title, description }, index) => (
              <li key={title}>
                <button
                  type="button"
                  aria-pressed={index === active}
                  onClick={() => setActive(index)}
                  className={cn(
                    "grid w-full grid-cols-[2.5rem_1fr] gap-x-3 rounded-lg p-4 text-left transition-colors hover:bg-accent",
                    index === active && "bg-primary-surface hover:bg-primary-surface",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full border border-input font-semibold transition-colors",
                      index === active && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-xl font-semibold">{title}</span>
                    <span className="mt-1 block leading-relaxed text-muted-foreground">{description}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <figure className="flex min-h-80 flex-col justify-center overflow-hidden rounded-lg border bg-background p-6 sm:p-8">
            <div key={active} aria-live="polite" className="animate-point">
              {steps[active].picture}
            </div>
            <figcaption className="sr-only">Example of the {steps[active].title} step, written by hand</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
