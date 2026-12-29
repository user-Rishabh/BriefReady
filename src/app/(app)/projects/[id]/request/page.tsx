import type { Metadata } from "next";

import { RequestStage } from "@/components/project/request-stage";

export const metadata: Metadata = { title: "Request" };

export default function Page() {
  return <RequestStage />;
}
