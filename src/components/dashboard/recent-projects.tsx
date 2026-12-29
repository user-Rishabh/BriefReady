"use client";

import { useState } from "react";

import { EmptyProjects } from "@/components/dashboard/empty-projects";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Button } from "@/components/ui/button";
import { exampleProjects } from "@/lib/example-projects";
import type { ProjectSummary } from "@/types/project";

interface RecentProjectsProps {
  /** Saved projects. Empty until project storage is added. */
  projects?: ProjectSummary[];
}

export function RecentProjects({ projects = [] }: RecentProjectsProps) {
  const [showExamples, setShowExamples] = useState(false);

  return (
    <section aria-labelledby="recent-projects" className="mt-12">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <h2 id="recent-projects" className="text-xl font-semibold">
          Recent Projects
        </h2>
        {projects.length === 0 && (
          <Button variant="outline" size="sm" onClick={() => setShowExamples((value) => !value)}>
            {showExamples ? "Hide examples" : "Show examples"}
          </Button>
        )}
      </div>

      {projects.length > 0 ? (
        <ProjectGrid projects={projects} />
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
    </section>
  );
}

function ProjectGrid({ projects }: { projects: ProjectSummary[] }) {
  return (
    <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
}
