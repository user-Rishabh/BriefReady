import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ProjectStatus, ProjectSummary } from "@/types/project";

const statusLabels: Record<ProjectStatus, string> = {
  draft: "In review",
  preliminary: "Preliminary brief",
  ready: "Approved brief",
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
/** Example dates have no time, so they are read as UTC to show the same day everywhere. */
const exampleDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

interface ProjectCardProps {
  project: ProjectSummary;
  /** Left out for examples, which cannot be deleted. */
  onDelete?: () => void;
}

export function ProjectCard({ project, onDelete }: ProjectCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-lg border bg-card p-5",
        project.isExample && "border-dashed border-input",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="min-w-0 text-lg leading-snug font-semibold break-words">
          {project.isExample ? (
            project.name
          ) : (
            <Link href={`/workspace?project=${project.id}`} className="underline-offset-4 hover:underline">
              {project.name}
            </Link>
          )}
        </h4>
        {project.isExample && <Badge variant="outline">Example</Badge>}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <Badge>{statusLabels[project.status]}</Badge>
        <time dateTime={project.updatedAt} className="text-sm text-muted-foreground">
          {(project.isExample ? exampleDateFormatter : dateFormatter).format(new Date(project.updatedAt))}
        </time>
      </div>
      {onDelete && (
        <Button type="button" size="sm" variant="ghost" className="mt-3 -ml-3 w-fit" onClick={onDelete}>
          Delete<span className="sr-only"> {project.name}</span>
        </Button>
      )}
    </article>
  );
}
