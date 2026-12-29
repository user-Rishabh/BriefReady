import type { Metadata } from "next";

import { ReviewStage } from "@/components/project/review-stage";

export const metadata: Metadata = { title: "Final Review" };

export default function Page() {
  return <ReviewStage />;
}
