import Link from "next/link";

import { ProjectStatusBadge } from "@/components/project/project-status-badge";
import { Button } from "@/components/ui/button";
import { projectTitle, projectType } from "@/lib/brief";
import { formatDateTime } from "@/lib/format";
import { approvalLabel, currentStage, stagePath } from "@/lib/stages";
import type { Project } from "@/types/project";

interface ProjectCardProps {
  project: Project;
  headingLevel: "h2" | "h3";
  onDelete: () => void;
}

export function ProjectCard({ project, headingLevel: Heading, onDelete }: ProjectCardProps) {
  const title = projectTitle(project);
  const stage = currentStage(project);
  const details = [
    { label: "Type", value: projectType(project) ?? "Not stated" },
    { label: "Current step", value: stage?.label ?? "All steps done" },
    { label: "Approval", value: approvalLabel(project) },
    { label: "Last updated", value: formatDateTime(project.updatedAt) },
  ];

  return (
    <article className="flex h-full flex-col rounded-lg border bg-card p-5 transition-colors hover:border-input">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <Heading className="min-w-0 text-base leading-snug font-semibold break-words">{title}</Heading>
        <ProjectStatusBadge project={project} />
      </div>
      <dl className="mt-3.5 mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {details.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
        <Button asChild size="sm" variant="default">
          <Link href={stagePath(project.id, stage?.key ?? "send")}>
            {stage ? `Continue: ${stage.label}` : "Open Project"}
            <span className="sr-only"> {title}</span>
          </Link>
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDelete}>
          Delete<span className="sr-only"> {title}</span>
        </Button>
      </div>
    </article>
  );
}
