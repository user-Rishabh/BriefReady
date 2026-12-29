"use client";

import { useState } from "react";

import { ProjectCard } from "@/components/dashboard/project-card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { projectTitle } from "@/lib/brief";
import { deleteProject } from "@/lib/project-store";
import type { Project } from "@/types/project";

export function ProjectsLoading() {
  return (
    <p role="status" className="mt-8 text-muted-foreground">
      Opening your projects
    </p>
  );
}

interface ProjectGridProps {
  projects: Project[];
  headingLevel?: "h2" | "h3";
}

export function ProjectGrid({ projects, headingLevel = "h3" }: ProjectGridProps) {
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [deleted, setDeleted] = useState<string | null>(null);

  return (
    <>
      <p role="status" className="mt-4 rounded-md bg-secondary px-4 py-3 empty:hidden">
        {deleted && `“${deleted}” was deleted.`}
      </p>
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {projects.map((project) => (
          <li key={project.id}>
            <ProjectCard project={project} headingLevel={headingLevel} onDelete={() => setDeleting(project)} />
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDialog
          title={`Delete “${projectTitle(deleting)}”?`}
          actions={[
            {
              label: "Delete project",
              onSelect: () => {
                deleteProject(deleting.id);
                setDeleted(projectTitle(deleting));
              },
            },
          ]}
          onClose={() => setDeleting(null)}
        >
          <p>
            This removes the client&apos;s message, your review, the brief and the client message from this
            browser. It cannot be undone.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
