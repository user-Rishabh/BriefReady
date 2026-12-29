export type ProjectStatus = "draft" | "waiting" | "ready";

export interface ProjectSummary {
  id: string;
  name: string;
  /** ISO date, for example 2026-12-29 */
  updatedAt: string;
  status: ProjectStatus;
  /** True for sample content that was never saved by the user. */
  isExample: boolean;
}
