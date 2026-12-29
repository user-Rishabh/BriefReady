import type { Metadata } from "next";

import { BriefStep } from "@/components/project/brief-step";

export const metadata: Metadata = { title: "Brief" };

export default function Page() {
  return <BriefStep />;
}
