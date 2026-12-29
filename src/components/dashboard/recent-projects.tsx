"use client";

import { useState } from "react";

import { EmptyProjects } from "@/components/dashboard/empty-projects";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useProjectList } from "@/hooks/use-projects";
import { describeStatus, projectTitle } from "@/lib/brief";
import { exampleProjects } from "@/lib/example-projects";
import { deleteProject } from "@/lib/project-store";
import type { Project, ProjectStatus, ProjectSummary } from "@/types/project";

function statusOf(project: Project): ProjectStatus {
  const { brief } = project;
  if (!brief) return "draft";
  return describeStatus({ ...project, brief }).final ? "ready" : "preliminary";
}

const toSummary = (project: Project): ProjectSummary => ({
  id: project.id,
  name: projectTitle(project),
  updatedAt: project.updatedAt,
  status: statusOf(project),
  isExample: false,
});

export function RecentProjects() {
  const projects = useProjectList();
  const [showExamples, setShowExamples] = useState(false);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);

  return (
    <section aria-labelledby="recent-projects" className="mt-12">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <h2 id="recent-projects" className="text-xl font-semibold">
          Recent Projects
        </h2>
        {projects?.length === 0 && (
          <Button variant="outline" size="sm" onClick={() => setShowExamples((value) => !value)}>
            {showExamples ? "Hide examples" : "Show examples"}
          </Button>
        )}
      </div>

      {projects === undefined ? (
        <p role="status" className="mt-5 text-muted-foreground">
          Opening your projects
        </p>
      ) : projects.length > 0 ? (
        <>
          <ProjectGrid projects={projects.map(toSummary)} onDelete={setDeleting} />
          <p className="mt-4 text-muted-foreground">
            Projects are saved in this browser only. Clearing your browser data removes them.
          </p>
        </>
      ) : (
        <>
          <EmptyProjects />
          {showExamples && (
            <div className="mt-10">
              <h3 className="text-lg font-semibold">Example projects</h3>
              <p className="mt-1 text-muted-foreground">
                Sample cards that show how your projects will look. They are not saved projects.
              </p>
              <ProjectGrid projects={exampleProjects} />
            </div>
          )}
        </>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete “${deleting.name}”?`}
          actions={[{ label: "Delete project", onSelect: () => deleteProject(deleting.id) }]}
          onClose={() => setDeleting(null)}
        >
          <p>
            This removes the client&apos;s message, your review, the brief and the client message from this
            browser. It cannot be undone.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

interface ProjectGridProps {
  projects: ProjectSummary[];
  onDelete?: (project: ProjectSummary) => void;
}

function ProjectGrid({ projects, onDelete }: ProjectGridProps) {
  return (
    <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} onDelete={onDelete && (() => onDelete(project))} />
        </li>
      ))}
    </ul>
  );
}
