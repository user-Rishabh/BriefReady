import type { ProjectSummary } from "@/types/project";

/** Sample cards for the dashboard. They are never mixed with saved projects. */
export const exampleProjects: ProjectSummary[] = [
  { id: "example-bakery", name: "Bakery website", updatedAt: "2026-12-22", status: "preliminary", isExample: true },
  { id: "example-clinic", name: "Clinic appointment page", updatedAt: "2026-12-18", status: "ready", isExample: true },
  { id: "example-portfolio", name: "Photographer portfolio", updatedAt: "2026-12-11", status: "draft", isExample: true },
];
