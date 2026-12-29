import type { Metadata } from "next";

import { EditRequest } from "@/components/project/edit-request";

export const metadata: Metadata = { title: "Client Message" };

export default function Page() {
  return <EditRequest />;
}
