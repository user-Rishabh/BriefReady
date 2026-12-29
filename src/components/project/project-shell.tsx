"use client";

import { createContext, use } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, ChevronRight } from "lucide-react";

import { ProjectStatusBadge } from "@/components/project/project-status-badge";
import { StageProgress } from "@/components/project/stage-progress";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useIsSaved, useProject } from "@/hooks/use-projects";
import { projectTitle } from "@/lib/brief";
import { formatDateTime } from "@/lib/format";
import { PROJECTS_PATH } from "@/lib/site";
import type { Project } from "@/types/project";

const ProjectContext = createContext<Project | null>(null);

/** The open project. Only for components inside a project page. */
export function useOpenProject(): Project {
  const project = use(ProjectContext);
  if (!project) throw new Error("useOpenProject must be used inside ProjectShell");
  return project;
}

export function ProjectLoading() {
  return (
    <p role="status" className="text-muted-foreground">
      Opening the project
    </p>
  );
}

/** What every page of a project shares: where you are, the name, the save state and the five steps. */
export function ProjectShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const project = useProject(id);

  if (project === undefined) return <ProjectLoading />;
  if (project === null) {
    return (
      <EmptyState
        as="h1"
        title="This project is not in this browser"
        action={
          <Button asChild variant="outline">
            <Link href={PROJECTS_PATH}>Go to All Projects</Link>
          </Button>
        }
      >
        <p>It may have been deleted, or it was saved in another browser or on another computer.</p>
      </EmptyState>
    );
  }

  const title = projectTitle(project);
  return (
    <ProjectContext value={project}>
      <nav aria-label="Breadcrumb">
        <ol className="flex min-w-0 items-center gap-1.5 text-[0.9375rem] text-muted-foreground">
          <li className="shrink-0">
            <Link href={PROJECTS_PATH} className="underline underline-offset-4 hover:text-foreground">
              All Projects
            </Link>
          </li>
          <li aria-current="page" className="flex min-w-0 items-center gap-1.5">
            <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{title}</span>
          </li>
        </ol>
      </nav>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="min-w-0 text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
        <ProjectStatusBadge project={project} />
      </div>
      <SaveState project={project} />
      <StageProgress project={project} />
      {children}
    </ProjectContext>
  );
}

function SaveState({ project }: { project: Project }) {
  if (!useIsSaved(project.id)) {
    return (
      <p role="alert" className="mt-4 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
        This browser did not allow BriefReady to save. Copy what you need before you close or refresh the page.
      </p>
    );
  }
  return (
    <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
      <Check aria-hidden="true" className="size-4 shrink-0" />
      Saved in this browser, {formatDateTime(project.updatedAt)}
    </p>
  );
}
