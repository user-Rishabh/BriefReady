import { toReviewedItems } from "@/lib/brief";
import { findingOf, latestResult } from "@/lib/lab";
import type {
  AlternativePreview,
  AlternativesResult,
  BlueprintCollision,
  BlueprintElement,
  BlueprintState,
  ElementUserState,
  GeneratedBlueprint,
} from "@/types/blueprint";
import type { Project } from "@/types/project";

export function extractLabCollisions(project: Project): BlueprintCollision[] {
  const session = latestResult(project);
  if (!session?.comparison.result) return [];

  return session.comparison.result.decisions
    .filter((decision) => {
      const finding = findingOf(session, decision.id);
      return decision.status !== "agree" && !finding.resolution;
    })
    .map((decision) => {
      const finding = findingOf(session, decision.id);
      return {
        decision_id: decision.id,
        title: decision.title,
        status: decision.status,
        explanation: decision.explanation,
        question: finding.question ?? decision.question,
        evidence: decision.evidence,
      };
    });
}

export function blueprintBasis(project: Project): string {
  return JSON.stringify({
    items: toReviewedItems(project.review),
    collisions: extractLabCollisions(project),
    name: project.brief?.title ?? project.name,
  });
}

export function isBlueprintOutdated(project: Project): boolean {
  if (!project.blueprint) return false;
  return project.blueprint.basis !== blueprintBasis(project);
}

export function createBlueprintState(
  generated: GeneratedBlueprint,
  basis: string,
  now: string = new Date().toISOString(),
): BlueprintState {
  return {
    version: 1,
    basis,
    updatedAt: now,
    generated,
    userStates: {},
    alternativesByElement: {},
  };
}

/**
 * Non-destructive refresh: preserves all user notes, selected proposals, custom questions,
 * and cached alternatives—even if an element ID is no longer present in the new blueprint.
 */
export function mergeBlueprintState(
  existing: BlueprintState,
  generated: GeneratedBlueprint,
  basis: string,
  now: string = new Date().toISOString(),
): BlueprintState {
  return {
    version: existing.version + 1,
    basis,
    updatedAt: now,
    generated,
    userStates: { ...existing.userStates },
    alternativesByElement: { ...existing.alternativesByElement },
  };
}

const EMPTY_USER_STATE: ElementUserState = {
  notes: "",
  customQuestion: "",
  proposal: null,
};

export function userStateOf(state: BlueprintState, elementId: string): ElementUserState {
  return state.userStates[elementId] ?? EMPTY_USER_STATE;
}

export function updateElementUserState(
  state: BlueprintState,
  element: BlueprintElement,
  change: Partial<ElementUserState>,
  now: string = new Date().toISOString(),
): BlueprintState {
  const current = userStateOf(state, element.id);
  return {
    ...state,
    updatedAt: now,
    userStates: {
      ...state.userStates,
      [element.id]: {
        ...current,
        elementTitleSnapshot: element.title,
        ...change,
      },
    },
  };
}

export function selectProposal(
  state: BlueprintState,
  element: BlueprintElement,
  alternative: AlternativePreview,
  now: string = new Date().toISOString(),
): BlueprintState {
  return updateElementUserState(
    state,
    element,
    {
      proposal: {
        alternativeId: alternative.id,
        title: alternative.title,
        summary: alternative.summary,
        status: "Proposed — awaiting client confirmation",
        provenance: "user_proposed",
        selectedAt: now,
      },
    },
    now,
  );
}

export function cacheAlternatives(
  state: BlueprintState,
  elementId: string,
  result: AlternativesResult,
): BlueprintState {
  return {
    ...state,
    alternativesByElement: {
      ...state.alternativesByElement,
      [elementId]: result,
    },
  };
}

/**
 * Returns userStates whose element IDs are no longer in the active blueprint,
 * so the user can still inspect preserved notes/proposals after a refresh.
 */
export function orphanedUserStates(state: BlueprintState): [string, ElementUserState][] {
  const activeIds = new Set(state.generated.elements.map((el) => el.id));
  return Object.entries(state.userStates).filter(
    ([id, userState]) =>
      !activeIds.has(id) &&
      (userState.notes.trim() !== "" || userState.customQuestion.trim() !== "" || userState.proposal !== null),
  );
}
