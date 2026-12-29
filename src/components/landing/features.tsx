import { FileCheck2, Highlighter, ListChecks, MessageCircleQuestion, Quote, SearchCheck } from "lucide-react";

const features = [
  {
    name: "Requirement Analysis",
    description: "Finds the pages, features, dates, limits and responsibilities in a message.",
    Icon: SearchCheck,
  },
  {
    name: "Confirmed, Unclear or Missing",
    description: "Sorts each point by what the client actually said. Nothing unclear is treated as agreed.",
    Icon: Highlighter,
  },
  {
    name: "Original Message Evidence",
    description: "Shows the client's exact words beside each point they wrote, so you can check it.",
    Icon: Quote,
  },
  {
    name: "Project Brief",
    description: "Puts the scope, limits, responsibilities and open points in one place you can edit.",
    Icon: FileCheck2,
  },
  {
    name: "Project Deliverables",
    description: "Lists the confirmed work as a checklist. Unclear work waits for an answer.",
    Icon: ListChecks,
  },
  {
    name: "Client Communication",
    description: "Turns the open points into questions and a short or detailed message for your client.",
    Icon: MessageCircleQuestion,
  },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-heading" className="border-t bg-card">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <h2 id="features-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
          Features
        </h2>
        <ul className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ name, description, Icon }) => (
            <li key={name}>
              <Icon aria-hidden="true" className="size-6" />
              <h3 className="mt-3 text-lg font-semibold">{name}</h3>
              <p className="mt-1.5 leading-relaxed text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
