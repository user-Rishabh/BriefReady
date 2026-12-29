import type { Metadata } from "next";

import { OpenCurrentStage } from "@/components/project/open-current-stage";

export const metadata: Metadata = { title: "Project" };

export default function ProjectPage() {
  return <OpenCurrentStage />;
}
