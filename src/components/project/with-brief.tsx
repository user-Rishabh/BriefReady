"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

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
  const router = useRouter();
  const project = useOpenProject();
  const generation = useBriefGeneration(project, () => router.push(stagePath(project.id, "brief")));
  const { brief } = project;

  if (!brief) {
    return (
      <div className="overflow-y-auto px-5 pb-5 sm:px-8">
      <EmptyState
        as="h3"
        title="There is no brief yet"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="outline">
              <Link href={stagePath(project.id, "check")}>Go to Check</Link>
            </Button>
            <Button type="button" disabled={generation.busy} onClick={() => void generation.generate()}>
              {generation.busy ? "Creating the brief" : "Create Brief"}
            </Button>
          </div>
        }
      >
        <p>It is made from the points in the Check step, so check those first.</p>
      </EmptyState>
      <BriefGenerationFeedback generation={generation} hasBrief={false} />
      </div>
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
    <div className="shrink-0 px-5 pt-4 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-lg bg-unclear-surface px-4 py-3 text-unclear">
        <p>You changed a point after this brief was made. Update the brief to use it. Your own edits are safe.</p>
        <Button
          type="button"
          size="sm"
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
