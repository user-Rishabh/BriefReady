import type { Metadata } from "next";

import { AllProjects } from "@/components/dashboard/all-projects";
import { NewAnalysisButton } from "@/components/dashboard/new-analysis-button";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "All Projects" };

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        title="All Projects"
        description="Every project saved in this browser, with the latest change first."
        action={<NewAnalysisButton />}
      />
      <AllProjects />
    </>
  );
}
