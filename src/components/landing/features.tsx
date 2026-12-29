import {
  FileCheck2,
  GitCompareArrows,
  Highlighter,
  ListChecks,
  MessageCircleQuestion,
  SquareDashed,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";

const features = [
  {
    name: "Requirement Analysis",
    description: "Finds each deliverable, feature, limit, date and responsibility in the request.",
    Icon: ListChecks,
  },
  {
    name: "Confirmed / Unclear / Missing Classification",
    description: "Sorts every point by what the client actually said, with their words as proof.",
    Icon: Highlighter,
  },
  {
    name: "Interpretation Collision Lab",
    description: "Compares three independent readings of a request and shows where they disagree.",
    Icon: GitCompareArrows,
  },
  {
    name: "Website with Holes",
    description: "Draws the website from confirmed details only and leaves everything else empty.",
    Icon: SquareDashed,
  },
  {
    name: "Client Clarification",
    description: "Turns the most important gaps into a short message you can send to the client.",
    Icon: MessageCircleQuestion,
  },
  {
    name: "Final Project Brief",
    description: "Gathers what is agreed, what is excluded and what is still to be confirmed.",
    Icon: FileCheck2,
  },
];

export function Features() {
  return (
    <section id="features" className="border-t">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Features</h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          BriefReady is being built in stages. You can open the workspace and enter a request today.
          The features below are planned and not available yet.
        </p>
        <ul className="mt-10">
          {features.map(({ name, description, Icon }) => (
            <li
              key={name}
              className="grid gap-x-8 gap-y-2 border-t py-6 md:grid-cols-[4fr_5fr_auto] md:items-center"
            >
              <h3 className="flex items-start gap-3 text-lg leading-snug font-semibold">
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                {name}
              </h3>
              <p className="leading-relaxed text-muted-foreground">{description}</p>
              <Badge variant="outline">Planned</Badge>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
