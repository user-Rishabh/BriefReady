"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { RequestForm } from "@/components/workspace/request-form";
import { Button } from "@/components/ui/button";
import { useProject } from "@/hooks/use-projects";

/** Opens the project named in the address, or an empty form. */
export function Workspace() {
  const id = useSearchParams().get("project");
  const project = useProject(id);

  if (project === undefined) return <WorkspaceLoading />;
  if (id && project === null) {
    return (
      <div className="mt-10 rounded-lg border-2 border-dashed px-6 py-12 text-center">
        <h2 className="text-xl font-semibold">This project is not in this browser</h2>
        <p className="mx-auto mt-2 max-w-md leading-relaxed text-muted-foreground">
          It may have been deleted, or it was saved in another browser or on another computer.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/workspace">Start a new analysis</Link>
        </Button>
      </div>
    );
  }
  // The key gives every project its own form, so nothing carries over from one to another.
  return <RequestForm key={id ?? "new"} project={project} />;
}

export function WorkspaceLoading() {
  return (
    <p role="status" className="mt-10 text-muted-foreground">
      Opening the workspace
    </p>
  );
}
