import type { Metadata } from "next";

import { BlueprintStep } from "@/components/blueprint/blueprint-step";

export const metadata: Metadata = { title: "Visual Blueprint" };

export default function Page() {
  return <BlueprintStep />;
}
