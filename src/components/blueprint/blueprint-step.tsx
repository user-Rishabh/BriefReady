"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, RefreshCw, Share2 } from "lucide-react";

import { AlternativePreviewsDialog } from "@/components/blueprint/alternative-previews-dialog";
import { BlueprintCanvas } from "@/components/blueprint/blueprint-canvas";
import { ElementDetails } from "@/components/blueprint/element-details";
import { SharePreviewDialog } from "@/components/blueprint/share-preview-dialog";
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
  const [altDialogOpen, setAltDialogOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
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

  useEffect(() => {
    if (!blueprint && !loading && !error) {
      void runBuild("generate");
    }
  }, [blueprint, loading, error, runBuild]);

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

  const selectedAlternatives =
    blueprint && selectedElement ? (blueprint.alternativesByElement[selectedElement.id] ?? null) : null;

  const handleExploreAlternatives = async () => {
    if (!blueprint || !selectedElement) return;
    if (selectedAlternatives) {
      setAltDialogOpen(true);
      return;
    }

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
          use_ai: false,
        },
        controller.signal,
      );
      updateProject(project.id, (current) =>
        current.blueprint
          ? { ...current, blueprint: cacheAlternatives(current.blueprint, selectedElement.id, res) }
          : current,
      );
      setAltDialogOpen(true);
    } catch (err) {
      setAltError(
        err instanceof AnalysisApiError ? err.message : "Could not load possible solutions. Try again.",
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

  return (
    <StepLayout
      title="Visual Blueprint"
      hint={
        blueprint ? (
          <span>
            Last updated {formatDateTime(blueprint.updatedAt)}
            {outdated ? " · Requirements changed since this preview was built" : ""}
          </span>
        ) : (
          "See what is confirmed, what is unclear, and what is missing."
        )
      }
      action={
        <>
          {blueprint && (
            <Button type="button" variant="outline" onClick={() => setShareOpen(true)}>
              <Share2 aria-hidden="true" className="size-4" />
              Share preview
            </Button>
          )}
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
            <Link href={stagePath(project.id, "brief")}>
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
              Your reviewed requirements changed since this blueprint was built. Refresh to update it without losing
              your notes or proposals.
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
            Building Visual Blueprint...
          </div>
        )}

        {blueprint && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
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
                  alternatives={selectedAlternatives}
                  loadingAlternatives={loadingAltFor === selectedElement.id}
                  alternativesError={loadingAltFor === selectedElement.id ? altError : null}
                  hasBrief={project.brief !== null}
                  onExploreAlternatives={() => void handleExploreAlternatives()}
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
                  Select any block or placeholder in the blueprint to see its details.
                </p>
              )}
            </aside>
          </div>
        )}
      </div>

      {altDialogOpen && selectedElement && selectedAlternatives && blueprint && (
        <AlternativePreviewsDialog
          title={selectedElement.title}
          result={selectedAlternatives}
          selectedProposal={userStateOf(blueprint, selectedElement.id).proposal}
          onSelect={handleSelectAlternative}
          onClose={() => setAltDialogOpen(false)}
        />
      )}
      {shareOpen && <SharePreviewDialog project={project} onClose={() => setShareOpen(false)} />}
    </StepLayout>
  );
}
