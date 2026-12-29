import type { Metadata } from "next";

import { RequestForm } from "@/components/workspace/request-form";

export const metadata: Metadata = { title: "New Project Analysis" };

export default function WorkspacePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">New Project Analysis</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
        Paste the client&apos;s message exactly as you received it. Your text stays in this browser
        tab and is not sent or saved.
      </p>
      <RequestForm />
    </div>
  );
}
