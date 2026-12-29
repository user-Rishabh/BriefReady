"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { HistoryDialog } from "@/components/lab/history-dialog";
import { LabReaders } from "@/components/lab/lab-readers";
import { LabResults } from "@/components/lab/lab-results";
import { RunProgress } from "@/components/lab/run-progress";
import { BriefGenerationFeedback } from "@/components/project/brief-generation-feedback";
import { useOpenProject } from "@/components/project/project-shell";
import { StepLayout } from "@/components/project/step-layout";
import { Button } from "@/components/ui/button";
import { useBriefGeneration } from "@/hooks/use-brief-generation";
import { isOutdated } from "@/lib/brief";
import { isDifference, latestResult, openDifferences } from "@/lib/lab";
import { continueLab, isWorkingOn, startLab, wasInterrupted } from "@/lib/lab-runner";
import { stagePath } from "@/lib/stages";

export function LabStep() {
  const router = useRouter();
  const project = useOpenProject();
  const briefPath = stagePath(project.id, "brief");
  const generation = useBriefGeneration(project, () => router.push(briefPath));
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const sessions = project.lab ?? [];
  const latest = sessions.at(0);
  const shown = sessions.find(({ id, comparison }) => id === chosenId && comparison.result) ?? latestResult(project);
  const result = shown?.comparison.result;
  const busy = latest !== undefined && isWorkingOn(latest);
  const unfinished = latest && !latest.comparison.result ? latest : null;
  const failed =
    unfinished !== null &&
    !busy &&
    (wasInterrupted(unfinished) ||
      unfinished.comparison.failure !== null ||
      unfinished.runs.some(({ failure }) => failure !== null));
  // Readings with different settings cannot be compared, so trying again would not help.
  const canContinue = failed && unfinished.comparison.failure?.retryable !== false;

  const start = () => {
    setChosenId(null);
    startLab(project.id);
  };

  const goOn = (label: string, variant: "default" | "outline" | "ghost") =>
    project.brief && !isOutdated(project) ? (
      <Button asChild variant={variant}>
        <Link href={briefPath}>{variant === "ghost" ? label : "Continue to Brief"}</Link>
      </Button>
    ) : (
      <Button type="button" variant={variant} disabled={generation.busy} onClick={() => void generation.generate()}>
        {generation.busy ? "Creating the brief" : variant === "ghost" ? label : project.brief ? "Update Brief" : "Create Brief"}
      </Button>
    );

  const differences = result?.decisions.filter(isDifference).length ?? 0;
  const handled = shown ? differences - openDifferences(shown).length : 0;

  return (
    <StepLayout
      title="Interpretation Lab"
      hint={
        failed
          ? "Readings that worked are kept."
          : busy
            ? "Keep this browser tab open."
            : result
              ? differences > 0
                ? `${handled} of ${differences} handled. You can go on at any time.`
                : "This is not a quality score."
              : "Optional. Uses at least 4 AI calls."
      }
      action={
        <>
          {(!result || failed) && goOn("Skip to brief", "ghost")}
          {failed ? (
            <Button type="button" onClick={() => (canContinue ? continueLab(project.id, unfinished.id) : start())}>
              {canContinue ? "Retry failed part" : "Start all three again"}
            </Button>
          ) : result ? (
            goOn("", handled < differences ? "outline" : "default")
          ) : (
            <Button type="button" disabled={busy} onClick={start}>
              {busy ? "Reading" : "Start three readings"}
            </Button>
          )}
        </>
      }
    >
      {sessions.length > 0 && (
        <div className="absolute top-2 right-3 z-10 max-sm:static max-sm:-mb-2 max-sm:px-3 max-sm:pt-2 max-sm:text-right sm:right-6">
          <Button type="button" size="sm" variant="ghost" onClick={() => setShowHistory(true)}>
            More details
          </Button>
        </div>
      )}
      {result && unfinished && (
        <div className="shrink-0 px-5 pt-4 sm:px-8 sm:pr-40">
          <RunProgress session={unfinished} />
        </div>
      )}

      {result && shown ? (
        <LabResults key={shown.id} project={project} session={shown} result={result} />
      ) : (
        <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <div className="mx-auto mb-6 max-w-2xl text-center">
            <h3 className="text-2xl leading-snug font-bold tracking-tight">Will everyone build the same thing?</h3>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              We independently analyse your client&apos;s request three times to identify where different interpretations
              may lead to different project outcomes.
            </p>
          </div>
          <LabReaders message={project.request} session={unfinished} />
        </div>
      )}

      <div className="max-h-[40%] shrink-0 overflow-y-auto px-5 pb-4 empty:hidden sm:px-8 [&:not(:has(p))]:hidden">
        <BriefGenerationFeedback generation={generation} hasBrief={project.brief !== null} />
      </div>
      {showHistory && (
        <HistoryDialog
          sessions={sessions}
          shownId={shown?.id}
          onShow={setChosenId}
          onRunAgain={busy ? undefined : start}
          onClose={() => setShowHistory(false)}
        />
      )}
    </StepLayout>
  );
}
