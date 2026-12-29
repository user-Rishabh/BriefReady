import { Suspense } from "react";

import { ProjectLoading, ProjectShell } from "@/components/project/project-shell";

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ProjectLoading />}>
      <ProjectShell>{children}</ProjectShell>
    </Suspense>
  );
}
