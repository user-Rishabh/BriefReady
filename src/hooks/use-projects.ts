import { useCallback, useSyncExternalStore } from "react";

import { isSaved, listProjects, readProject, subscribe } from "@/lib/project-store";
import type { Project } from "@/types/project";

const onServer = () => undefined;

/** undefined while the page loads, null if there is no such project in this browser. */
export function useProject(id: string | null): Project | null | undefined {
  const read = useCallback(() => (id ? readProject(id) : null), [id]);
  return useSyncExternalStore<Project | null | undefined>(subscribe, read, onServer);
}

export function useProjectList(): Project[] | undefined {
  return useSyncExternalStore<Project[] | undefined>(subscribe, listProjects, onServer);
}

export function useIsSaved(id: string) {
  const read = useCallback(() => isSaved(id), [id]);
  return useSyncExternalStore(subscribe, read, () => true);
}
