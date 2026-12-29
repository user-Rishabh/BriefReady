import type { Metadata } from "next";

import { CommunicationStage } from "@/components/project/communication-stage";

export const metadata: Metadata = { title: "Communication" };

export default function Page() {
  return <CommunicationStage />;
}
