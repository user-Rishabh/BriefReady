import { Suspense } from "react";
import type { Metadata } from "next";

import { Workspace, WorkspaceLoading } from "@/components/workspace/workspace";

export const metadata: Metadata = { title: "New Project Analysis" };

export default function WorkspacePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">New Project Analysis</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
        Paste the client&apos;s message exactly as you received it. The text is sent to Google Gemini
        for analysis, with emails and phone numbers hidden first. The project is saved in this browser
        only, until you delete it on the dashboard. Leave out anything confidential.
      </p>
      <Suspense fallback={<WorkspaceLoading />}>
        <Workspace />
      </Suspense>
    </div>
  );
}
