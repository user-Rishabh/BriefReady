"use client";

import Link from "next/link";

import { GettingStarted } from "@/components/dashboard/getting-started";
import { ProjectGrid, ProjectsLoading } from "@/components/dashboard/project-grid";
import { useProjectList } from "@/hooks/use-projects";
import { PROJECTS_PATH } from "@/lib/site";
import { projectStatus, type ProjectStatus } from "@/lib/stages";

const RECENT = 4;

export function Overview() {
  const projects = useProjectList();
  if (projects === undefined) return <ProjectsLoading />;
  if (projects.length === 0) return <GettingStarted />;

  const count = (status: ProjectStatus) => projects.filter((project) => projectStatus(project) === status).length;
  const totals = [
    { label: "Total projects", value: projects.length },
    { label: "In progress", value: count("in_progress") },
    { label: "Preliminary briefs", value: count("preliminary") },
    { label: "Approved briefs", value: count("approved") },
  ];

  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        {totals.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-1 bg-card px-5 py-4">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="text-2xl leading-none font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="recent-projects" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="recent-projects" className="text-xl font-semibold">
            Recent Projects
          </h2>
          {projects.length > RECENT && (
            <Link href={PROJECTS_PATH} className="underline underline-offset-4">
              View all {projects.length} projects
            </Link>
          )}
        </div>
        <ProjectGrid projects={projects.slice(0, RECENT)} />
      </section>
    </>
  );
}
