import { describeStatus, isOutdated, messageBasis } from "@/lib/brief";
import type { Project } from "@/types/project";

export const stages = [
  { key: "request", label: "Request", description: "What the client wrote." },
  { key: "analysis", label: "Analysis", description: "What is clear, unclear and missing." },
  { key: "brief", label: "Brief", description: "What is agreed and what is still open." },
  { key: "communication", label: "Communication", description: "Questions and a message for the client." },
  { key: "review", label: "Final Review", description: "Check everything and approve it." },
] as const;

export type StageKey = (typeof stages)[number]["key"];
/** "update" means that the work was done, but something it depends on has changed since. */
export type StageState = "done" | "update" | "todo";

/** Reads the state from saved work. Opening a page never completes a stage. */
export function stageStates(project: Project): Record<StageKey, StageState> {
  const { brief } = project;
  // A project is saved only after its request has been analysed.
  if (!brief) return { request: "done", analysis: "todo", brief: "todo", communication: "todo", review: "todo" };

  const outdated = isOutdated(project);
  const copyIsCurrent = brief.copied && brief.copied.basis === messageBasis(brief, brief.copied.length);
  return {
    request: "done",
    analysis: "done",
    brief: outdated ? "update" : brief.checkedAt ? "done" : "todo",
    communication: !brief.copied ? "todo" : copyIsCurrent && !outdated ? "done" : "update",
    review: brief.approval ? "done" : brief.approvalRemoved ? "update" : "todo",
  };
}

/** The first stage that still needs something, or null when everything is done. */
export function currentStage(project: Project) {
  const states = stageStates(project);
  return stages.find(({ key }) => states[key] !== "done") ?? null;
}

export const stagePath = (id: string, stage: StageKey) => `/projects/${id}/${stage}`;

export type ProjectStatus = "in_progress" | "preliminary" | "approved";

/** Every project has exactly one of these. */
export function projectStatus(project: Project): ProjectStatus {
  const { brief } = project;
  if (!brief) return "in_progress";
  return describeStatus({ ...project, brief }).final ? "approved" : "preliminary";
}

export function approvalLabel(project: Project) {
  if (!project.brief?.approval) return "Not approved";
  return projectStatus(project) === "approved" ? "Approved" : "Approved with open points";
}
