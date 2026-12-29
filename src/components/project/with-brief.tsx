"use client";

import Link from "next/link";

import { BriefGenerationFeedback } from "@/components/project/brief-generation-feedback";
import { useOpenProject } from "@/components/project/project-shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useBriefGeneration } from "@/hooks/use-brief-generation";
import { isOutdated } from "@/lib/brief";
import { stagePath } from "@/lib/stages";
import type { Brief } from "@/types/brief";
import type { Project } from "@/types/project";

interface WithBriefProps {
  children: (project: Project & { brief: Brief }) => React.ReactNode;
}

/** Shows the content once there is a brief, and says so when the brief is older than the review. */
export function WithBrief({ children }: WithBriefProps) {
  const project = useOpenProject();
  const { brief } = project;

  if (!brief) {
    return (
      <EmptyState
        as="h3"
        title="There is no brief yet"
        action={
          <Button asChild>
            <Link href={stagePath(project.id, "analysis")}>Go to Analysis</Link>
          </Button>
        }
      >
        <p>This step uses the brief. Check the analysis first, then choose Create Brief at the end of that page.</p>
      </EmptyState>
    );
  }
  return (
    <>
      {isOutdated(project) && <OutdatedNotice project={project} />}
      {children({ ...project, brief })}
    </>
  );
}

function OutdatedNotice({ project }: { project: Project }) {
  const generation = useBriefGeneration(project);

  return (
    <div className="mt-6">
      <div className="rounded-lg border border-unclear bg-unclear-surface p-5">
        <p className="font-semibold text-unclear">Your review has changed since this brief was made</p>
        <p className="mt-1 leading-relaxed">
          The brief still shows the older version. Update it to use your latest review. You decide what happens to
          your own edits.
        </p>
        <Button
          type="button"
          size="sm"
          className="mt-3"
          disabled={generation.busy}
          onClick={() => void generation.generate()}
        >
          {generation.busy ? "Updating" : "Update Brief"}
        </Button>
      </div>
      <BriefGenerationFeedback generation={generation} hasBrief />
    </div>
  );
}
