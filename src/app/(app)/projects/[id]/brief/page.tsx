import type { Metadata } from "next";

import { BriefStage } from "@/components/project/brief-stage";

export const metadata: Metadata = { title: "Project Brief" };

export default function Page() {
  return <BriefStage />;
}
