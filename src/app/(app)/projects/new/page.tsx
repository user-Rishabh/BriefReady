import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { RequestForm } from "@/components/project/request-form";

export const metadata: Metadata = { title: "New Analysis" };

export default function NewAnalysisPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="New Analysis"
        description="Paste your client's message. BriefReady sorts it into what is confirmed, unclear and missing, and saves it as a new project."
      />
      <RequestForm project={null} />
    </div>
  );
}
