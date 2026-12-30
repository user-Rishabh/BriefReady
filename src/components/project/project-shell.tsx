"use client";

import { createContext, use, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSelectedLayoutSegment } from "next/navigation";
import { ArrowLeft, Check, LayoutGrid, MessageSquareQuote, Pencil } from "lucide-react";

import { AppPage } from "@/components/layout/app-page";
import { ProjectStatusBadge } from "@/components/project/project-status-badge";
import { StageProgress } from "@/components/project/stage-progress";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsSaved, useProject } from "@/hooks/use-projects";
import { projectTitle, renameProject } from "@/lib/brief";
import { formatDateTime } from "@/lib/format";
import { updateProject } from "@/lib/project-store";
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
    <AppPage>
      <p role="status" className="text-muted-foreground">
        Opening the project
      </p>
    </AppPage>
  );
}

/** One small bar for the name, the steps and the client's message. The step gets the rest of the window. */
export function ProjectShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const segment = useSelectedLayoutSegment();
  const project = useProject(id);
  const saved = useIsSaved(id);
  const [open, setOpen] = useState<"name" | "message" | null>(null);

  if (project === undefined) return <ProjectLoading />;
  if (project === null) {
    return (
      <AppPage>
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
      </AppPage>
    );
  }

  const title = projectTitle(project);
  return (
    <ProjectContext value={project}>
      {/* On phones the back button replaces the application header, which leaves more room for the step. */}
      <div data-project="" className="flex h-dvh min-h-[30rem] flex-col">
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b bg-card px-5 py-2.5 sm:px-8 xl:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="flex min-w-0 items-center gap-1">
            <Button asChild variant="ghost" size="icon" className="-ml-3">
              <Link href={PROJECTS_PATH} aria-label="Back to All Projects">
                <ArrowLeft aria-hidden="true" />
              </Link>
            </Button>
            <h1 className="min-w-0 truncate text-lg font-bold" title={title}>
              {title}
            </h1>
            <Button variant="ghost" size="icon" aria-label="Rename project" onClick={() => setOpen("name")}>
              <Pencil aria-hidden="true" />
            </Button>
            <div className="flex shrink-0 items-center gap-2 max-sm:hidden">
              <ProjectStatusBadge project={project} />
              {saved && (
                <span
                  className="flex items-center gap-1 text-sm text-muted-foreground"
                  title={`Saved in this browser, ${formatDateTime(project.updatedAt)}`}
                >
                  <Check aria-hidden="true" className="size-4" />
                  <span className="xl:max-2xl:sr-only">Saved</span>
                </span>
              )}
            </div>
          </div>
          <div className="max-xl:col-span-2 max-xl:row-start-2">
            <StageProgress project={project} />
          </div>
          <div className="flex items-center gap-2 xl:ml-2">
            <Button
              asChild
              variant={segment === "blueprint" ? "default" : "outline"}
              size="sm"
            >
              <Link href={`/projects/${project.id}/blueprint`}>
                <LayoutGrid aria-hidden="true" />
                <span className="max-sm:sr-only">Visual Blueprint</span>
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setOpen("message")}>
              <MessageSquareQuote aria-hidden="true" />
              <span className="max-sm:sr-only xl:max-2xl:inline-block xl:max-2xl:first-letter:uppercase">
                <span className="xl:max-2xl:sr-only">Client </span>message
              </span>
            </Button>
          </div>
        </div>
        {!saved && (
          <p role="alert" className="shrink-0 bg-unclear-surface px-5 py-3 text-unclear sm:px-8">
            This browser did not allow BriefReady to save. Copy what you need before you close or refresh the page.
          </p>
        )}
        {children}
      </div>
      {open === "name" && <RenameDialog project={project} onClose={() => setOpen(null)} />}
      {open === "message" && <MessageDialog project={project} onClose={() => setOpen(null)} />}
    </ProjectContext>
  );
}

interface DialogProps {
  project: Project;
  onClose: () => void;
}

function RenameDialog({ project, onClose }: DialogProps) {
  return (
    <ConfirmDialog title="Rename project" closeLabel="Done" onClose={onClose}>
      <div className="p-1">
        <Label htmlFor="project-name" className="text-foreground">
          Project name
        </Label>
        <Input
          id="project-name"
          autoComplete="off"
          maxLength={80}
          placeholder={projectTitle(project)}
          value={project.brief?.title ?? project.name}
          onChange={(event) => {
            const name = event.target.value;
            updateProject(project.id, (current) => renameProject(current, name));
          }}
          className="mt-2 text-foreground"
        />
        <p className="mt-2 text-sm">
          Saved as you type.{project.brief?.approval && " Renaming the project removes your approval."}
        </p>
      </div>
    </ConfirmDialog>
  );
}

function MessageDialog({ project, onClose }: DialogProps) {
  const router = useRouter();

  return (
    <ConfirmDialog
      wide
      title="What the client wrote"
      closeLabel="Close"
      actions={[{ label: "Edit or re-analyse", onSelect: () => router.push(`/projects/${project.id}/request`) }]}
      onClose={onClose}
    >
      <blockquote className="text-lg leading-relaxed whitespace-pre-line text-foreground">{project.request}</blockquote>
    </ConfirmDialog>
  );
}
