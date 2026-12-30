"use client";

import { AlertTriangle, Globe, LayoutDashboard, Layers, Monitor, Smartphone } from "lucide-react";

import { BlueprintStatusBadge, ProvenanceBadge } from "@/components/blueprint/blueprint-status-badge";
import { orphanedUserStates, userStateOf } from "@/lib/blueprint";
import { cn } from "@/lib/utils";
import type {
  BlueprintContainer,
  BlueprintElement,
  BlueprintState,
  ProjectCategory,
} from "@/types/blueprint";

interface BlueprintCanvasProps {
  state: BlueprintState;
  activeContainerId: string;
  selectedElementId: string | null;
  onSelectContainer: (id: string) => void;
  onSelectElement: (id: string) => void;
}

const CATEGORY_META: Record<ProjectCategory, { label: string; Icon: typeof Globe }> = {
  business_website: { label: "Business Website", Icon: Globe },
  ecommerce_website: { label: "E-Commerce Website", Icon: Globe },
  web_app: { label: "Web Application", Icon: Monitor },
  mobile_app: { label: "Mobile Application", Icon: Smartphone },
  dashboard: { label: "Dashboard System", Icon: LayoutDashboard },
  other: { label: "Structured Overview", Icon: Layers },
};

export function BlueprintCanvas({
  state,
  activeContainerId,
  selectedElementId,
  onSelectContainer,
  onSelectElement,
}: BlueprintCanvasProps) {
  const { generated } = state;
  const navContainers = generated.containers.filter((c) => c.in_navigation);
  const groupContainers = generated.containers.filter((c) => !c.in_navigation);
  const activeContainer =
    navContainers.find((c) => c.id === activeContainerId) ?? navContainers[0] ?? null;

  const elementsById = new Map(generated.elements.map((el) => [el.id, el]));
  const { label: categoryLabel, Icon: CategoryIcon } = CATEGORY_META[generated.project_category];
  const orphaned = orphanedUserStates(state);

  return (
    <div className="space-y-6">
      {/* Project Strategy Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3">
        <div className="flex items-center gap-2.5">
          <CategoryIcon aria-hidden="true" className="size-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">{categoryLabel} Blueprint</p>
            <p className="text-xs text-muted-foreground">{generated.project_category_reason}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-sm bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900">
            {generated.summary.confirmed_count} Confirmed
          </span>
          <span className="rounded-sm bg-unclear-surface px-2 py-0.5 font-medium text-unclear">
            {generated.summary.unclear_count} Unclear
          </span>
          <span className="rounded-sm border border-dashed border-input bg-muted px-2 py-0.5 font-medium text-muted-foreground">
            {generated.summary.missing_count} Missing
          </span>
        </div>
      </div>

      {/* Interactive Frame for Page / Screen / Panel Navigation */}
      {navContainers.length > 0 && activeContainer && (
        <div
          className={cn(
            "overflow-hidden rounded-xl border bg-card shadow-xs",
            generated.project_category === "mobile_app" && "mx-auto max-w-md",
          )}
        >
          {/* Top / Navigation Bar */}
          <div className="border-b bg-muted/50 px-4 py-2.5">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium uppercase tracking-wider">
                {generated.project_category === "mobile_app"
                  ? "Mobile Screens"
                  : generated.project_category === "dashboard"
                    ? "Dashboard Panels"
                    : "Navigation Preview"}
              </span>
              <span>{navContainers.length} {navContainers.length === 1 ? "view" : "views"}</span>
            </div>
            <nav aria-label="Blueprint navigation" className="flex flex-wrap gap-1.5">
              {navContainers.map((container) => {
                const isActive = container.id === activeContainer.id;
                return (
                  <button
                    key={container.id}
                    type="button"
                    onClick={() => onSelectContainer(container.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      isActive
                        ? "border-primary bg-primary-surface text-primary"
                        : "border-border bg-background text-foreground hover:bg-accent",
                      container.status === "missing" && !isActive && "border-dashed",
                    )}
                  >
                    <span>{container.title}</span>
                    {container.status !== "confirmed" && (
                      <span className="text-[10px] uppercase opacity-75">({container.status})</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Active Container Body */}
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold">{activeContainer.title}</h3>
                  <BlueprintStatusBadge status={activeContainer.status} />
                  <ProvenanceBadge provenance={activeContainer.provenance} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{activeContainer.description}</p>
              </div>
            </div>

            <ElementList
              container={activeContainer}
              elementsById={elementsById}
              state={state}
              selectedElementId={selectedElementId}
              onSelectElement={onSelectElement}
            />
          </div>
        </div>
      )}

      {/* Overview Groups (Features, Constraints, Responsibilities, or Fallback Overview) */}
      {groupContainers.map((group) => (
        <section key={group.id} className="space-y-3 rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">{group.title}</h3>
              <p className="text-xs text-muted-foreground">{group.description}</p>
            </div>
            <BlueprintStatusBadge status={group.status} />
          </div>
          <ElementList
            container={group}
            elementsById={elementsById}
            state={state}
            selectedElementId={selectedElementId}
            onSelectElement={onSelectElement}
          />
        </section>
      ))}

      {/* Phase 5 Unresolved Collisions */}
      {generated.collisions.length > 0 && (
        <section className="space-y-2.5 rounded-lg border border-amber-700/25 bg-unclear-surface/40 p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-unclear">
            <AlertTriangle aria-hidden="true" className="size-4" />
            Unresolved Phase 5 Interpretation Collisions ({generated.collisions.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Different readings disagreed on these points. They remain unresolved until clarified with the client.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {generated.collisions.map((col) => (
              <div key={col.decision_id} className="rounded-md border border-amber-700/20 bg-card p-3 text-xs">
                <p className="font-semibold text-foreground">{col.title}</p>
                {col.explanation && <p className="mt-1 text-muted-foreground">{col.explanation}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Preserved Orphaned User Notes/Proposals from previous blueprint versions */}
      {orphaned.length > 0 && (
        <section className="space-y-2 rounded-lg border border-dashed bg-muted/40 p-4 text-xs">
          <h3 className="font-semibold text-foreground">
            Preserved Notes & Proposals from Previous Versions ({orphaned.length})
          </h3>
          <p className="text-muted-foreground">
            These items were removed or changed during a refresh, so your saved notes and proposals were kept here.
          </p>
          <ul className="space-y-1.5">
            {orphaned.map(([id, userState]) => (
              <li key={id} className="rounded border bg-card p-2.5">
                <p className="font-medium">{userState.elementTitleSnapshot ?? id}</p>
                {userState.proposal && <p className="text-primary">Proposal: {userState.proposal.title}</p>}
                {userState.notes && <p className="text-muted-foreground">Notes: {userState.notes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ElementList({
  container,
  elementsById,
  state,
  selectedElementId,
  onSelectElement,
}: {
  container: BlueprintContainer;
  elementsById: Map<string, BlueprintElement>;
  state: BlueprintState;
  selectedElementId: string | null;
  onSelectElement: (id: string) => void;
}) {
  const items = container.element_ids
    .map((id) => elementsById.get(id))
    .filter((el): el is BlueprintElement => el !== undefined);

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">No items in this section yet.</p>;
  }

  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {items.map((el) => {
        const uState = userStateOf(state, el.id);
        const isSelected = el.id === selectedElementId;
        const effectiveStatus = uState.proposal ? "proposed" : el.status;
        const effectiveProvenance = uState.proposal ? uState.proposal.provenance : el.provenance;

        return (
          <button
            key={el.id}
            type="button"
            onClick={() => onSelectElement(el.id)}
            aria-pressed={isSelected}
            className={cn(
              "flex flex-col items-start gap-2 rounded-lg border p-3 text-left transition-colors",
              isSelected && "ring-2 ring-primary",
              effectiveStatus === "confirmed" && "border-emerald-700/25 bg-emerald-50/40 hover:bg-emerald-50/70",
              effectiveStatus === "unclear" && "border-amber-700/30 bg-unclear-surface/50 hover:bg-unclear-surface",
              effectiveStatus === "missing" && "border-dashed border-input bg-muted/40 hover:bg-muted/70",
              effectiveStatus === "proposed" && "border-primary/40 bg-primary-surface/50 hover:bg-primary-surface",
            )}
          >
            <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
              <BlueprintStatusBadge status={effectiveStatus} />
              <ProvenanceBadge provenance={effectiveProvenance} />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">{el.title}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{el.description}</p>
            </div>

            {uState.proposal && (
              <p className="text-xs font-medium text-primary">
                Proposed: {uState.proposal.title} (awaiting confirmation)
              </p>
            )}

            {el.collision_ids.length > 0 && (
              <p className="inline-flex items-center gap-1 text-xs font-medium text-unclear">
                <AlertTriangle aria-hidden="true" className="size-3.5" />
                Phase 5 disagreement
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}
