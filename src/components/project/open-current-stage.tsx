"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useOpenProject } from "@/components/project/project-shell";
import { currentStage, stagePath } from "@/lib/stages";

/** Links without a step, such as old workspace links, continue where the user stopped. */
export function OpenCurrentStage() {
  const router = useRouter();
  const project = useOpenProject();
  const path = stagePath(project.id, currentStage(project)?.key ?? "review");

  useEffect(() => router.replace(path), [router, path]);

  return null;
}
