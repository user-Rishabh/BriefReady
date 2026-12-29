import Link from "next/link";

import { Button } from "@/components/ui/button";

export function EmptyProjects() {
  return (
    <div className="mt-5 rounded-lg border-2 border-dashed px-6 py-14 text-center">
      <h3 className="text-xl font-semibold">No projects yet</h3>
      <p className="mx-auto mt-2 max-w-md leading-relaxed text-muted-foreground">
        Paste a client request to begin. Saving projects is not available yet, so nothing you enter
        will appear here for now.
      </p>
      <Button asChild variant="outline" className="mt-6">
        <Link href="/workspace">Paste a client request</Link>
      </Button>
    </div>
  );
}
