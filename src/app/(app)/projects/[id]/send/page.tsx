import type { Metadata } from "next";

import { SendStep } from "@/components/project/send-step";

export const metadata: Metadata = { title: "Send" };

export default function Page() {
  return <SendStep />;
}
