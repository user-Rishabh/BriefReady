import type { Metadata } from "next";
import Link from "next/link";

import { AllProjects } from "@/components/dashboard/all-projects";
import { NewAnalysisButton } from "@/components/dashboard/new-analysis-button";
import { AppPage } from "@/components/layout/app-page";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "All Projects" };

export default function ProjectsPage() {
  return (
    <AppPage>
      <PageHeader
        title="All Projects"
        description="Every project saved in this browser, with the latest change first."
        action={<NewAnalysisButton />}
      />
      <Link className="mb-5 inline-block font-semibold text-primary underline" href="/collaborate">Client reviews and saved scopes →</Link>
      <AllProjects />
    </AppPage>
  );
}
