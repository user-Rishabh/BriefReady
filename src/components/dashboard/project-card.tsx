import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ProjectStatus, ProjectSummary } from "@/types/project";

const statusLabels: Record<ProjectStatus, string> = {
  draft: "Draft",
  waiting: "Waiting for client",
  ready: "Brief ready",
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function ProjectCard({ project }: { project: ProjectSummary }) {
  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-lg border bg-card p-5",
        project.isExample && "border-dashed border-input",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-lg leading-snug font-semibold">{project.name}</h4>
        {project.isExample && <Badge variant="outline">Example</Badge>}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <Badge>{statusLabels[project.status]}</Badge>
        <time dateTime={project.updatedAt} className="text-sm text-muted-foreground">
          {dateFormatter.format(new Date(project.updatedAt))}
        </time>
      </div>
    </article>
  );
}
