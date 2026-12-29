"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import { useOpenProject } from "@/components/project/project-shell";
import { RequestForm } from "@/components/project/request-form";
import { hasProjectEdits } from "@/lib/brief";
import { listProjects } from "@/lib/project-store";
import { nextVersionName } from "@/lib/versions";

/** Not a step. Opened from the client message. */
export function EditRequest() {
  const router = useRouter();
  const project = useOpenProject();
  const close = useCallback(() => router.push(`/projects/${project.id}`), [router, project.id]);
  const version = `“${nextVersionName(project, listProjects())}”`;

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-7 sm:px-8">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-bold tracking-tight">Edit or re-analyse the message</h2>
        <p className="mt-2 rounded-md bg-primary-surface px-4 py-3 leading-relaxed">
          {hasProjectEdits(project)
            ? `This project stays as it is. The new analysis is saved as a separate project, ${version}.`
            : `If you change the message, the new analysis is saved as a separate project, ${version}. If you keep it, only the points of this project are replaced.`}
        </p>
        <RequestForm project={project} onCancel={close} />
      </div>
    </div>
  );
}
