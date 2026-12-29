import type { Metadata } from "next";

import { AnalysisStage } from "@/components/project/analysis-stage";

export const metadata: Metadata = { title: "Analysis" };

export default function Page() {
  return <AnalysisStage />;
}
