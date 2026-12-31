"use client";

import { ChevronDown, Globe, LayoutDashboard, Layers, Monitor, Smartphone } from "lucide-react";

import { BlueprintStatusBadge } from "@/components/blueprint/blueprint-status-badge";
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
  business_website: { label: "Website blueprint", Icon: Globe },
  ecommerce_website: { label: "Online store blueprint", Icon: Globe },
  web_app: { label: "Web app blueprint", Icon: Monitor },
  mobile_app: { label: "Mobile app blueprint", Icon: Smartphone },
  dashboard: { label: "Dashboard blueprint", Icon: LayoutDashboard },
  other: { label: "Requirements overview", Icon: Layers },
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
  const featuresGroup = generated.containers.find((c) => c.id === "container-features") ?? null;
  const constraintsGroup = generated.containers.find((c) => c.id === "container-constraints") ?? null;
  const overviewGroups = generated.containers.filter(
    (c) => !c.in_navigation && c.id !== "container-features" && c.id !== "container-constraints",
  );

  const activeContainer =
    navContainers.find((c) => c.id === activeContainerId) ?? navContainers[0] ?? null;

  const elementsById = new Map(generated.elements.map((el) => [el.id, el]));
  const { label: categoryLabel, Icon: CategoryIcon } = CATEGORY_META[generated.project_category];
  const orphaned = orphanedUserStates(state);

  const hasBackgroundItems =
    (constraintsGroup?.element_ids.length ?? 0) > 0 ||
    generated.collisions.length > 0 ||
    orphaned.length > 0;

  return (
    <div className="space-y-5">
      {/* Compact Top Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CategoryIcon aria-hidden="true" className="size-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">{categoryLabel}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-sm bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900">
            {generated.summary.confirmed_count} Confirmed
          </span>
          <span className="rounded-sm bg-unclear-surface px-2 py-0.5 font-medium text-unclear">
            {generated.summary.unclear_count} Needs clarification
          </span>
          <span className="rounded-sm border border-dashed border-input bg-muted px-2 py-0.5 font-medium text-muted-foreground">
            {generated.summary.missing_count} Missing
          </span>
        </div>
      </div>

      {/* Visual Blueprint Frame by Project Type */}
      {generated.project_category === "other" ? (
        <div className="space-y-4">
          {overviewGroups.map((group) => (
            <section key={group.id} className="space-y-2.5 rounded-lg border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">{group.title}</h4>
                <BlueprintStatusBadge status={group.status} />
              </div>
              <VisualBlockGrid
                elementIds={group.element_ids}
                elementsById={elementsById}
                state={state}
                selectedElementId={selectedElementId}
                onSelectElement={onSelectElement}
              />
            </section>
          ))}
        </div>
      ) : (
        activeContainer && (
          <VisualProductFrame
            category={generated.project_category}
            title={generated.title}
            navContainers={navContainers}
            activeContainer={activeContainer}
            elementsById={elementsById}
            state={state}
            selectedElementId={selectedElementId}
            onSelectContainer={onSelectContainer}
            onSelectElement={onSelectElement}
          />
        )
      )}

      {/* Site-wide / App-wide Features Strip (when not tied to a single page) */}
      {featuresGroup && featuresGroup.element_ids.length > 0 && (
        <section className="space-y-2.5 rounded-lg border bg-card p-4">
          <h4 className="text-sm font-semibold">Shared features across the project</h4>
          <VisualBlockGrid
            elementIds={featuresGroup.element_ids}
            elementsById={elementsById}
            state={state}
            selectedElementId={selectedElementId}
            onSelectElement={onSelectElement}
          />
        </section>
      )}

      {/* Secondary Project Details (Collapsed by default so the blueprint stays primary) */}
      {hasBackgroundItems && (
        <details className="rounded-lg border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground">
            <span>Project constraints, ownership &amp; background</span>
            <ChevronDown aria-hidden="true" className="size-4" />
          </summary>
          <div className="space-y-4 border-t px-4 py-4">
            {constraintsGroup && constraintsGroup.element_ids.length > 0 && (
              <VisualBlockGrid
                elementIds={constraintsGroup.element_ids}
                elementsById={elementsById}
                state={state}
                selectedElementId={selectedElementId}
                onSelectElement={onSelectElement}
              />
            )}

            {generated.collisions.length > 0 && (
              <div className="space-y-2 rounded-md border border-amber-700/20 bg-unclear-surface/40 p-3 text-xs">
                <p className="font-semibold text-unclear">
                  Points where different readings disagreed ({generated.collisions.length})
                </p>
                <ul className="space-y-1 text-muted-foreground">
                  {generated.collisions.map((col) => (
                    <li key={col.decision_id}>
                      <span className="font-medium text-foreground">{col.title}:</span>{" "}
                      {col.explanation || "Needs client confirmation."}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {orphaned.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-dashed bg-muted/40 p-3 text-xs">
                <p className="font-semibold text-foreground">Saved notes from earlier versions</p>
                <ul className="space-y-1 text-muted-foreground">
                  {orphaned.map(([id, uState]) => (
                    <li key={id}>
                      <span className="font-medium text-foreground">{uState.elementTitleSnapshot ?? id}</span>
                      {uState.proposal ? ` — Proposed: ${uState.proposal.title}` : ""}
                      {uState.notes ? ` (${uState.notes})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

function VisualProductFrame({
  category,
  title,
  navContainers,
  activeContainer,
  elementsById,
  state,
  selectedElementId,
  onSelectContainer,
  onSelectElement,
}: {
  category: ProjectCategory;
  title: string;
  navContainers: BlueprintContainer[];
  activeContainer: BlueprintContainer;
  elementsById: Map<string, BlueprintElement>;
  state: BlueprintState;
  selectedElementId: string | null;
  onSelectContainer: (id: string) => void;
  onSelectElement: (id: string) => void;
}) {
  if (category === "mobile_app") {
    return (
      <div className="mx-auto max-w-sm overflow-hidden rounded-[2rem] border-4 border-foreground/15 bg-card shadow-sm">
        <div className="flex items-center justify-between border-b bg-muted/60 px-5 py-2 text-[11px] font-medium text-muted-foreground">
          <span>{title}</span>
          <span>Mobile preview</span>
        </div>

        <div className="min-h-64 space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold">{activeContainer.title}</h4>
            <BlueprintStatusBadge status={activeContainer.status} />
          </div>
          <VisualBlockGrid
            elementIds={activeContainer.element_ids}
            elementsById={elementsById}
            state={state}
            selectedElementId={selectedElementId}
            onSelectElement={onSelectElement}
            columns={1}
          />
        </div>

        <nav aria-label="Blueprint screens" className="flex border-t bg-muted/40 p-1.5">
          {navContainers.map((container) => {
            const isActive = container.id === activeContainer.id;
            return (
              <button
                key={container.id}
                type="button"
                onClick={() => onSelectContainer(container.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex-1 truncate rounded-md px-2 py-2 text-center text-xs font-medium transition-colors",
                  isActive ? "bg-primary-surface text-primary" : "text-muted-foreground hover:bg-accent",
                )}
              >
                {container.title}
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  if (category === "web_app") {
    return (
      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{title}</span>
          <span>Web application</span>
        </div>
        <div className="grid min-h-64 md:grid-cols-[12rem_minmax(0,1fr)]">
          <nav aria-label="Blueprint screens" className="space-y-1 border-b bg-muted/25 p-2.5 md:border-r md:border-b-0">
            {navContainers.map((container) => {
              const isActive = container.id === activeContainer.id;
              return (
                <button
                  key={container.id}
                  type="button"
                  onClick={() => onSelectContainer(container.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors",
                    isActive ? "bg-primary-surface text-primary" : "text-foreground hover:bg-accent",
                  )}
                >
                  <span className="truncate">{container.title}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
              <h4 className="text-base font-bold">{activeContainer.title}</h4>
              <BlueprintStatusBadge status={activeContainer.status} />
            </div>
            <VisualBlockGrid
              elementIds={activeContainer.element_ids}
              elementsById={elementsById}
              state={state}
              selectedElementId={selectedElementId}
              onSelectElement={onSelectElement}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="border-b bg-muted/50 px-4 py-2.5">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <span className="truncate rounded border bg-background px-3 py-0.5 text-xs text-muted-foreground">
            {title}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {category === "dashboard" ? "Panels" : "Pages"}: {navContainers.length}
          </span>
        </div>

        <nav aria-label="Blueprint navigation" className="flex flex-wrap items-center gap-1.5">
          {navContainers.map((container) => {
            const isActive = container.id === activeContainer.id;
            return (
              <button
                key={container.id}
                type="button"
                onClick={() => onSelectContainer(container.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "border-primary bg-primary-surface text-primary"
                    : "border-border bg-background text-foreground hover:bg-accent",
                  container.status === "missing" && !isActive && "border-dashed text-muted-foreground",
                )}
              >
                {container.title}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h4 className="text-base font-bold">{activeContainer.title}</h4>
          <BlueprintStatusBadge status={activeContainer.status} />
        </div>

        <VisualBlockGrid
          elementIds={activeContainer.element_ids}
          elementsById={elementsById}
          state={state}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
        />
      </div>

      <div className="border-t bg-muted/30 px-4 py-2 text-center text-[11px] text-muted-foreground">
        Select any block or placeholder above to inspect details
      </div>
    </div>
  );
}

function VisualBlockGrid({
  elementIds,
  elementsById,
  state,
  selectedElementId,
  onSelectElement,
  columns = 2,
}: {
  elementIds: string[];
  elementsById: Map<string, BlueprintElement>;
  state: BlueprintState;
  selectedElementId: string | null;
  onSelectElement: (id: string) => void;
  columns?: 1 | 2;
}) {
  const items = elementIds
    .map((id) => elementsById.get(id))
    .filter((el): el is BlueprintElement => el !== undefined);

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-muted/30 p-5 text-center text-sm text-muted-foreground">
        No details specified for this section yet.
      </div>
    );
  }

  return (
    <div className={cn("grid gap-3", columns === 2 && "sm:grid-cols-2")}>
      {items.map((el) => {
        const uState = userStateOf(state, el.id);
        const isSelected = el.id === selectedElementId;
        const effectiveStatus = uState.proposal ? "proposed" : el.status;

        return (
          <button
            key={el.id}
            type="button"
            onClick={() => onSelectElement(el.id)}
            aria-pressed={isSelected}
            className={cn(
              "flex flex-col items-start justify-between gap-2 rounded-lg border p-3.5 text-left transition-all",
              isSelected && "ring-2 ring-primary",
              effectiveStatus === "confirmed" && "border-emerald-700/25 bg-emerald-50/35 hover:bg-emerald-50/65",
              effectiveStatus === "unclear" && "border-amber-700/30 bg-unclear-surface/45 hover:bg-unclear-surface/80",
              effectiveStatus === "missing" && "border-dashed border-input bg-muted/35 hover:bg-muted/65",
              effectiveStatus === "proposed" && "border-primary/40 bg-primary-surface/45 hover:bg-primary-surface/80",
            )}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">{el.title}</span>
              <BlueprintStatusBadge status={effectiveStatus} />
            </div>

            {uState.proposal ? (
              <p className="text-xs font-medium text-primary">
                Proposed: {uState.proposal.title}
              </p>
            ) : effectiveStatus !== "confirmed" ? (
              <p className="text-xs text-muted-foreground">
                {effectiveStatus === "missing" ? "Placeholder — details not supplied" : "Click to explore options"}
              </p>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
