import Link from "next/link";

import { Button } from "@/components/ui/button";
import { NEW_ANALYSIS_PATH } from "@/lib/site";
import { stages } from "@/lib/stages";

const instructions = {
  request: "Paste the message your client sent you.",
  analysis: "Check what is confirmed, unclear and missing.",
  brief: "Create the brief and the list of deliverables.",
  communication: "Copy a ready message with your questions and send it to the client.",
  review: "Read everything once more and approve the brief.",
};

export function GettingStarted() {
  return (
    <section aria-labelledby="getting-started" className="mt-8 rounded-lg border bg-card p-5 sm:p-8">
      <h2 id="getting-started" className="text-xl font-semibold">
        Start your first project
      </h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">
        Each project goes through five steps. You can stop at any time and continue later in this browser.
      </p>
      <ol className="mt-5 divide-y">
        {stages.map(({ key, label }, index) => (
          <li key={key} className="grid grid-cols-[2rem_1fr] py-3 sm:grid-cols-[2rem_10rem_1fr]">
            <span aria-hidden="true" className="font-bold">
              {index + 1}
            </span>
            <span className="font-semibold">{label}</span>
            <span className="col-start-2 text-muted-foreground sm:col-start-3">{instructions[key]}</span>
          </li>
        ))}
      </ol>
      <Button asChild className="mt-5">
        <Link href={NEW_ANALYSIS_PATH}>Paste a client request</Link>
      </Button>
      <p className="mt-3 text-sm text-muted-foreground">No message at hand? An example is ready on the next page.</p>
    </section>
  );
}
