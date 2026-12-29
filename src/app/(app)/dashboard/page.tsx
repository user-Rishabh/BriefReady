import type { Metadata } from "next";

import { NewAnalysisButton } from "@/components/dashboard/new-analysis-button";
import { Overview } from "@/components/dashboard/overview";
import { AppPage } from "@/components/layout/app-page";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Overview" };

export default function DashboardPage() {
  return (
    <AppPage>
      <PageHeader
        title="Welcome to BriefReady"
        description="Check a client request before you agree to build it."
        action={<NewAnalysisButton />}
      />
      <Overview />
    </AppPage>
  );
}
