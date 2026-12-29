"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useProjectList } from "@/hooks/use-projects";
import { checkService, type ServiceHealth } from "@/lib/analysis-api";
import { deleteAllProjects } from "@/lib/project-store";

export function SettingsPanel() {
  return (
    <div className="mt-8 divide-y rounded-lg border bg-card px-5 sm:px-6">
      <ServiceSection />
      <DataSection />
      <section className="py-6">
        <h2 className="text-lg font-semibold">What is sent to the AI</h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          The client&apos;s message goes to Google Gemini for analysis. The points of your brief go there too, but
          only if you choose Reword with AI. The
          optional Interpretation Lab sends the message again, three times, and then compares the results. Email addresses and phone numbers are hidden first. Names and
          addresses are not, so leave out anything confidential.
        </p>
      </section>
    </div>
  );
}

function ServiceSection() {
  // undefined while checking, null when the backend cannot be reached.
  const [health, setHealth] = useState<ServiceHealth | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void checkService(controller.signal).then((result) => {
      if (!controller.signal.aborted) setHealth(result);
    });
    return () => controller.abort();
  }, [attempt]);

  const text =
    health === undefined
      ? "Checking the connection"
      : health === null
        ? "Not connected. Start the backend, then check again. You can still read and edit saved projects."
        : health.aiConfigured
          ? "Connected, and an AI key is set."
          : "Connected, but no AI key is set. Add GEMINI_API_KEY to backend/.env and restart the backend.";

  return (
    <section className="py-6">
      <h2 className="text-lg font-semibold">Analysis service</h2>
      <p role="status" className="mt-2 leading-relaxed text-muted-foreground">
        {text}
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mt-4"
        disabled={health === undefined}
        onClick={() => {
          setHealth(undefined);
          setAttempt((value) => value + 1);
        }}
      >
        Check again
      </Button>
    </section>
  );
}

function DataSection() {
  const projects = useProjectList();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const count = projects?.length ?? 0;
  const amount = `${count} ${count === 1 ? "project" : "projects"}`;

  return (
    <section className="py-6">
      <h2 className="text-lg font-semibold">Your saved projects</h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">
        {projects === undefined ? "Opening your projects." : `${amount} saved in this browser.`} There is no
        account, so projects do not appear in another browser or on another computer. Clearing your browser data
        removes them.
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mt-4"
        disabled={count === 0}
        onClick={() => setConfirming(true)}
      >
        Delete all projects
      </Button>
      <p role="status" className="mt-3 empty:hidden">
        {done && count === 0 && "All projects were deleted."}
      </p>
      {confirming && (
        <ConfirmDialog
          title={`Delete ${amount}?`}
          actions={[
            {
              label: "Delete all projects",
              onSelect: () => {
                deleteAllProjects();
                setDone(true);
              },
            },
          ]}
          onClose={() => setConfirming(false)}
        >
          <p>Every message, review, brief and client message in this browser is removed. It cannot be undone.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
