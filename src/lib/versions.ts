import { projectTitle } from "@/lib/brief";
import type { Project } from "@/types/project";

const VERSION = / \(version (\d+)\)$/;

/** "Bakery" becomes "Bakery (version 2)", then "Bakery (version 3)". */
export function nextVersionName(project: Project, all: Project[]) {
  const base = projectTitle(project).replace(VERSION, "");
  const versions = all
    .map(projectTitle)
    .filter((title) => title.replace(VERSION, "") === base)
    .map((title) => Number(VERSION.exec(title)?.[1] ?? 1));
  const suffix = ` (version ${Math.max(1, ...versions) + 1})`;
  // Project names are limited to 80 characters.
  return base.slice(0, 80 - suffix.length) + suffix;
}
