"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { ClassificationReview } from "@/components/classification/classification-review";
import { BriefGenerationFeedback } from "@/components/project/brief-generation-feedback";
import { useOpenProject } from "@/components/project/project-shell";
import { StageFooter, StagePage } from "@/components/project/stage-layout";
import { ExtractionResults } from "@/components/results/extraction-results";
import { Button } from "@/components/ui/button";
import { useBriefGeneration } from "@/hooks/use-brief-generation";
import { changeReview, isOutdated } from "@/lib/brief";
import { updateProject } from "@/lib/project-store";
import { reviewReducer } from "@/lib/review";
import { stagePath } from "@/lib/stages";
import { extractionSections } from "@/types/extraction";

export function AnalysisStage() {
  const router = useRouter();
  const project = useOpenProject();
  const briefPath = stagePath(project.id, "brief");
  const generation = useBriefGeneration(project, () => router.push(briefPath));
  const { extraction, brief } = project;
  const outdated = isOutdated(project);
  const pointCount = extractionSections.reduce((total, { key }) => total + extraction[key].length, 0);

  return (
    <StagePage
      title="Review Analysis"
      description="AI can misread a message. Open each point, compare it with the client's words and correct anything that is wrong."
    >
      <ClassificationReview
        message={project.request}
        result={project.classification}
        items={project.review}
        dispatch={(action) =>
          updateProject(project.id, (current) => changeReview(current, reviewReducer(current.review, action)))
        }
      />

      <details className="group/all mt-10 border-t pt-6">
        <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <h3 className="flex-1 text-lg font-semibold">Everything found in the message ({pointCount})</h3>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 text-muted-foreground transition-transform group-open/all:rotate-180"
          />
        </summary>
        <ExtractionResults message={project.request} result={extraction} />
      </details>

      <StageFooter
        stage="analysis"
        hint={
          !brief
            ? "When the points are right, create the brief. Only confirmed points become agreed scope. Everything else stays open."
            : outdated
              ? "Your review has changed since the brief was made. Update the brief to use it. You decide what happens to your own edits."
              : "The brief uses your latest review."
        }
      >
        {brief && !outdated ? (
          <Button asChild size="lg">
            <Link href={briefPath}>Continue to Brief</Link>
          </Button>
        ) : (
          <Button type="button" size="lg" disabled={generation.busy} onClick={() => void generation.generate()}>
            {generation.busy ? (brief ? "Updating" : "Creating the brief") : brief ? "Update Brief" : "Create Brief"}
          </Button>
        )}
      </StageFooter>
      <BriefGenerationFeedback generation={generation} hasBrief={brief !== null} />
    </StagePage>
  );
}
