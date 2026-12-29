import Link from "next/link";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NEW_ANALYSIS_PATH } from "@/lib/site";

export function NewAnalysisButton() {
  return (
    <Button asChild size="lg">
      <Link href={NEW_ANALYSIS_PATH}>
        <Plus aria-hidden="true" />
        New Analysis
      </Link>
    </Button>
  );
}
