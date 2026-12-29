import { useEffect, useRef, useState } from "react";

import { AnalysisApiError, generateBrief } from "@/lib/analysis-api";
import {
  createBrief,
  findUpdateConflicts,
  hasBriefEdits,
  mergeBrief,
  replaceBrief,
  reviewBasis,
  toReviewedItems,
} from "@/lib/brief";
import { addAskedQuestions } from "@/lib/lab";
import { refreshMessages } from "@/lib/message-refresh";
import { updateProject } from "@/lib/project-store";
import type { GeneratedBrief } from "@/types/brief";
import type { Project } from "@/types/project";

/** Makes or updates the brief from the latest review. The user's own edits are never replaced without asking. */
export function useBriefGeneration(project: Project, onDone?: () => void) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; retryable: boolean } | null>(null);
  const [pending, setPending] = useState<{ generated: GeneratedBrief; basis: string } | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      setBusy(false);
    },
    [],
  );

  function save(generated: GeneratedBrief, basis: string, combine: typeof mergeBrief) {
    updateProject(project.id, (current) =>
      addAskedQuestions({
        ...current,
        brief: current.brief ? combine(current.brief, generated, basis) : createBrief(generated, basis),
      }),
    );
    void refreshMessages(project.id);
    onDone?.();
  }

  async function generate() {
    const controller = new AbortController();
    controllerRef.current = controller;
    const basis = reviewBasis(project.review);
    setBusy(true);
    setFailure(null);

    try {
      const items = toReviewedItems(project.review);
      const generated = await generateBrief(project.request, project.name, items, controller.signal);
      if (controller.signal.aborted) return;
      if (project.brief && hasBriefEdits(project.brief)) setPending({ generated, basis });
      else save(generated, basis, mergeBrief);
    } catch (error) {
      if (controller.signal.aborted) return;
      setFailure(
        error instanceof AnalysisApiError
          ? { message: error.message, retryable: error.retryable }
          : { message: "The brief could not be made. Try again.", retryable: true },
      );
    }
    setBusy(false);
  }

  return {
    busy,
    failure,
    generate,
    /** Set while the user has to choose what happens to their edits. */
    decision:
      pending && project.brief
        ? {
            conflicts: findUpdateConflicts(project.brief, pending.generated),
            keepEdits: () => save(pending.generated, pending.basis, mergeBrief),
            replaceEdits: () => save(pending.generated, pending.basis, replaceBrief),
            close: () => setPending(null),
          }
        : null,
  };
}
