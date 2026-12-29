import type { Metadata } from "next";

import { CheckStep } from "@/components/project/check-step";

export const metadata: Metadata = { title: "Check" };

export default function Page() {
  return <CheckStep />;
}
