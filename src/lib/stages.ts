import { latestResult, openDifferences } from "@/lib/lab";
import { describeStatus, isOutdated, messageBasis } from "@/lib/brief";
import type { Project } from "@/types/project";

export const stages = [
  { key: "check", label: "Check", instruction: "Go through the points one by one. Unclear ones come first." },
  {
    key: "lab",
    label: "Interpretation Lab",
    instruction: "See if three separate readings lead to the same project. You can skip this step.",
  },
  { key: "brief", label: "Brief", instruction: "Read the brief and change anything that is wrong." },
  { key: "send", label: "Send", instruction: "Copy a ready message for your client and approve the brief." },
] as const;

export type StageKey = (typeof stages)[number]["key"];
/** "update" means that the work was done, but something it depends on has changed since. */
/** "optional" is for the Interpretation Lab, as long as it has not been used. */
export type StageState = "done" | "update" | "todo" | "optional";

/** Reads the state from saved work. Opening a page never completes a stage. */
export function stageStates(project: Project): Record<StageKey, StageState> {
  const { brief } = project;
  const session = latestResult(project);
  const lab = !project.lab?.length ? "optional" : session && openDifferences(session).length === 0 ? "done" : "todo";
  // Going on to the Lab also finishes the first step.
  const check = brief || project.checkedAt || project.lab?.length ? "done" : "todo";
  if (!brief) return { check, lab, brief: "todo", send: "todo" };

  const outdated = isOutdated(project);
  const copyIsCurrent = brief.copied?.basis === (brief.copied && messageBasis(brief, brief.copied.length));
  const wasFinished = brief.approvalRemoved || (brief.copied !== undefined && (outdated || !copyIsCurrent));
  return {
    check,
    lab,
    brief: outdated ? "update" : brief.checkedAt ? "done" : "todo",
    send: wasFinished ? "update" : brief.copied && brief.approval ? "done" : "todo",
  };
}

/** The first stage that still needs something, or null when everything is done. */
export function currentStage(project: Project) {
  const states = stageStates(project);
  return (
    stages.find(({ key }) =>
      // The Lab never holds up a project that already has a brief.
      key === "lab" ? states.lab === "todo" && !project.brief : states[key] !== "done",
    ) ?? null
  );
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
