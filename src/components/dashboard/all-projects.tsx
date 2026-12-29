"use client";

import Link from "next/link";

import { ProjectGrid, ProjectsLoading } from "@/components/dashboard/project-grid";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useProjectList } from "@/hooks/use-projects";
import { NEW_ANALYSIS_PATH } from "@/lib/site";

export function AllProjects() {
  const projects = useProjectList();
  if (projects === undefined) return <ProjectsLoading />;
  if (projects.length === 0) {
    return (
      <EmptyState
        title="No projects yet"
        action={
          <Button asChild variant="outline">
            <Link href={NEW_ANALYSIS_PATH}>Paste a client request</Link>
          </Button>
        }
      >
        <p>Your first project appears here as soon as you have analysed a client request.</p>
      </EmptyState>
    );
  }

  return (
    <>
      <ProjectGrid projects={projects} headingLevel="h2" />
      <p className="mt-5 text-muted-foreground">
        Projects are saved in this browser only. Clearing your browser data removes them.
      </p>
    </>
  );
}
