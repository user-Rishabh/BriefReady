import { describeStatus, isOutdated, messageBasis } from "@/lib/brief";
import type { Project } from "@/types/project";

export const stages = [
  { key: "check", label: "Check", instruction: "Go through the points one by one. Unclear ones come first." },
  { key: "brief", label: "Brief", instruction: "Read the brief and change anything that is wrong." },
  { key: "send", label: "Send", instruction: "Copy a ready message for your client and approve the brief." },
] as const;

export type StageKey = (typeof stages)[number]["key"];
/** "update" means that the work was done, but something it depends on has changed since. */
export type StageState = "done" | "update" | "todo";

/** Reads the state from saved work. Opening a page never completes a stage. */
export function stageStates(project: Project): Record<StageKey, StageState> {
  const { brief } = project;
  if (!brief) return { check: "todo", brief: "todo", send: "todo" };

  const outdated = isOutdated(project);
  const copyIsCurrent = brief.copied?.basis === (brief.copied && messageBasis(brief, brief.copied.length));
  const wasFinished = brief.approvalRemoved || (brief.copied !== undefined && (outdated || !copyIsCurrent));
  return {
    check: "done",
    brief: outdated ? "update" : brief.checkedAt ? "done" : "todo",
    send: wasFinished ? "update" : brief.copied && brief.approval ? "done" : "todo",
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
