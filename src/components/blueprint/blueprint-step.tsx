"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, RefreshCw } from "lucide-react";

import { BlueprintCanvas } from "@/components/blueprint/blueprint-canvas";
import { ElementDetails } from "@/components/blueprint/element-details";
import { useOpenProject } from "@/components/project/project-shell";
import { StepLayout } from "@/components/project/step-layout";
import { Button } from "@/components/ui/button";
import {
  AnalysisApiError,
  fetchAlternatives,
  generateBlueprint,
  refreshBlueprint,
} from "@/lib/analysis-api";
import {
  blueprintBasis,
  cacheAlternatives,
  createBlueprintState,
  extractLabCollisions,
  isBlueprintOutdated,
  mergeBlueprintState,
  selectProposal,
  updateElementUserState,
  userStateOf,
} from "@/lib/blueprint";
import { toReviewedItems } from "@/lib/brief";
import { formatDateTime } from "@/lib/format";
import { updateProject } from "@/lib/project-store";
import { stagePath } from "@/lib/stages";
import type { AlternativePreview } from "@/types/blueprint";

export function BlueprintStep() {
  const project = useOpenProject();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingAltFor, setLoadingAltFor] = useState<string | null>(null);
  const [altError, setAltError] = useState<string | null>(null);
  const [activeContainerId, setActiveContainerId] = useState<string>("");
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const blueprint = project.blueprint ?? null;
  const outdated = isBlueprintOutdated(project);

  const runBuild = useCallback(
    async (mode: "generate" | "refresh") => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);

      try {
        const items = toReviewedItems(project.review);
        const collisions = extractLabCollisions(project);
        const basis = blueprintBasis(project);
        const fn = mode === "refresh" ? refreshBlueprint : generateBlueprint;
        const generated = await fn(project.request, project.name, items, collisions, controller.signal);

        const now = new Date().toISOString();
        updateProject(project.id, (current) => ({
          ...current,
          blueprint: current.blueprint
            ? mergeBlueprintState(current.blueprint, generated, basis, now)
            : createBlueprintState(generated, basis, now),
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof AnalysisApiError ? err.message : "Could not build the visual blueprint. Try again.",
        );
      } finally {
        setLoading(false);
      }
    },
    [project],
  );

  // Auto-generate deterministic blueprint on first visit if none exists yet.
  useEffect(() => {
    if (!blueprint && !loading && !error) {
      void runBuild("generate");
    }
  }, [blueprint, loading, error, runBuild]);

  // Keep active container and selected element valid.
  useEffect(() => {
    if (!blueprint) return;
    const navContainers = blueprint.generated.containers.filter((c) => c.in_navigation);
    if (navContainers.length > 0 && !navContainers.some((c) => c.id === activeContainerId)) {
      setActiveContainerId(navContainers[0].id);
    }
    if (
      blueprint.generated.elements.length > 0 &&
      (!selectedElementId || !blueprint.generated.elements.some((el) => el.id === selectedElementId))
    ) {
      const firstUnresolved =
        blueprint.generated.elements.find((el) => el.status === "unclear" || el.status === "missing") ??
        blueprint.generated.elements[0];
      setSelectedElementId(firstUnresolved.id);
    }
  }, [blueprint, activeContainerId, selectedElementId]);

  const selectedElement =
    blueprint?.generated.elements.find((el) => el.id === selectedElementId) ?? null;

  const handleLoadAlternatives = async (useAi = false) => {
    if (!blueprint || !selectedElement) return;
    setLoadingAltFor(selectedElement.id);
    setAltError(null);
    const controller = new AbortController();
    try {
      const res = await fetchAlternatives(
        {
          request: project.request,
          element_id: selectedElement.id,
          title: selectedElement.title,
          description: selectedElement.description,
          category: selectedElement.category,
          source_text: selectedElement.source_text,
          project_category: blueprint.generated.project_category,
          use_ai: useAi,
        },
        controller.signal,
      );
      updateProject(project.id, (current) =>
        current.blueprint
          ? { ...current, blueprint: cacheAlternatives(current.blueprint, selectedElement.id, res) }
          : current,
      );
    } catch (err) {
      setAltError(
        err instanceof AnalysisApiError ? err.message : "Could not load visual alternatives. Try again.",
      );
    } finally {
      setLoadingAltFor(null);
    }
  };

  const handleSelectAlternative = (alt: AlternativePreview) => {
    if (!selectedElement) return;
    updateProject(project.id, (current) =>
      current.blueprint
        ? { ...current, blueprint: selectProposal(current.blueprint, selectedElement, alt) }
        : current,
    );
  };

  const handleClearProposal = () => {
    if (!selectedElement) return;
    updateProject(project.id, (current) =>
      current.blueprint
        ? {
            ...current,
            blueprint: updateElementUserState(current.blueprint, selectedElement, { proposal: null }),
          }
        : current,
    );
  };

  const handleAddQuestionToBrief = (questionText: string) => {
    if (!selectedElement) return;
    updateProject(project.id, (current) => {
      if (!current.blueprint) return current;
      const nextBlueprint = updateElementUserState(current.blueprint, selectedElement, {
        customQuestion: questionText,
        addedToMessageAt: new Date().toISOString(),
      });
      if (!current.brief) return { ...current, blueprint: nextBlueprint };

      const qId = `bp-${selectedElement.id}`;
      const existingIdx = current.brief.questions.findIndex((q) => q.id === qId);
      const nextQuestion = {
        id: qId,
        entry_id: selectedElement.id,
        question: questionText,
        options: selectedElement.options,
        priority: "medium" as const,
        priority_reason: "Added from Visual Blueprint",
        generated: questionText,
        removed: false,
      };
      const questions =
        existingIdx >= 0
          ? current.brief.questions.map((q, idx) => (idx === existingIdx ? nextQuestion : q))
          : [...current.brief.questions, nextQuestion];

      return {
        ...current,
        blueprint: nextBlueprint,
        brief: { ...current.brief, questions },
      };
    });
  };

  const nextStage = project.brief ? "brief" : "brief";

  return (
    <StepLayout
      title="Visual Blueprint"
      hint={
        blueprint ? (
          <span>
            Last updated {formatDateTime(blueprint.updatedAt)}
            {outdated ? " · Review changed since this blueprint was built" : ""}
          </span>
        ) : (
          "Inspect confirmed structure and unresolved holes before building."
        )
      }
      action={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => void runBuild(blueprint ? "refresh" : "generate")}
          >
            {loading ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <RefreshCw aria-hidden="true" className="size-4" />
            )}
            {blueprint ? "Refresh preview" : "Build preview"}
          </Button>
          <Button asChild>
            <Link href={stagePath(project.id, nextStage)}>
              Go to Brief
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8">
        {outdated && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-700/30 bg-unclear-surface px-4 py-3 text-sm text-unclear"
          >
            <p>
              Your reviewed requirements or Lab findings have changed since this blueprint was generated. Refresh to
              update the structure without losing your notes or proposals.
            </p>
            <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => void runBuild("refresh")}>
              Refresh preview
            </Button>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-missing/30 bg-card p-4 text-sm text-missing">
            {error}
          </div>
        )}

        {loading && !blueprint && (
          <div role="status" className="flex items-center gap-2 py-12 text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-5 animate-spin" />
            Building Visual Blueprint from your reviewed requirements...
          </div>
        )}

        {blueprint && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <BlueprintCanvas
              state={blueprint}
              activeContainerId={activeContainerId}
              selectedElementId={selectedElementId}
              onSelectContainer={setActiveContainerId}
              onSelectElement={setSelectedElementId}
            />

            <aside className="h-fit rounded-lg border bg-card p-4 lg:sticky lg:top-0">
              {selectedElement ? (
                <ElementDetails
                  element={selectedElement}
                  collisions={blueprint.generated.collisions.filter((c) =>
                    selectedElement.collision_ids.includes(c.decision_id),
                  )}
                  userState={userStateOf(blueprint, selectedElement.id)}
                  alternatives={blueprint.alternativesByElement[selectedElement.id] ?? null}
                  loadingAlternatives={loadingAltFor === selectedElement.id}
                  alternativesError={loadingAltFor === selectedElement.id ? altError : altError}
                  hasBrief={project.brief !== null}
                  onLoadAlternatives={(useAi) => void handleLoadAlternatives(useAi)}
                  onSelectAlternative={handleSelectAlternative}
                  onClearProposal={handleClearProposal}
                  onChangeNotes={(notes) =>
                    updateProject(project.id, (current) =>
                      current.blueprint
                        ? {
                            ...current,
                            blueprint: updateElementUserState(current.blueprint, selectedElement, { notes }),
                          }
                        : current,
                    )
                  }
                  onChangeQuestion={(customQuestion) =>
                    updateProject(project.id, (current) =>
                      current.blueprint
                        ? {
                            ...current,
                            blueprint: updateElementUserState(current.blueprint, selectedElement, { customQuestion }),
                          }
                        : current,
                    )
                  }
                  onAddQuestionToMessage={handleAddQuestionToBrief}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Select any element or placeholder in the blueprint to inspect evidence, add notes, or explore
                  illustrative alternatives.
                </p>
              )}
            </aside>
          </div>
        )}
      </div>
    </StepLayout>
  );
}
