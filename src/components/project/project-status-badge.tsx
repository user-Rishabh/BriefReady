import { Badge } from "@/components/ui/badge";
import { projectStatus } from "@/lib/stages";
import type { Project } from "@/types/project";

const labels = {
  in_progress: "In progress",
  preliminary: "Preliminary brief",
  approved: "Approved brief",
} as const;

export function ProjectStatusBadge({ project }: { project: Project }) {
  return <Badge>{labels[projectStatus(project)]}</Badge>;
}
