import type { Metadata } from "next";

import { LabStep } from "@/components/lab/lab-step";

export const metadata: Metadata = { title: "Interpretation Lab" };

export default function Page() {
  return <LabStep />;
}
