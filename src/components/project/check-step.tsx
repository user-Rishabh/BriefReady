"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, List } from "lucide-react";

import { PointDetail } from "@/components/classification/point-detail";
import { ReviewForm } from "@/components/classification/review-form";
import { BriefGenerationFeedback } from "@/components/project/brief-generation-feedback";
import { useOpenProject } from "@/components/project/project-shell";
import { StepLayout } from "@/components/project/step-layout";
import { ExtractionResults } from "@/components/results/extraction-results";
import { WarningList } from "@/components/results/warning-list";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useBriefGeneration } from "@/hooks/use-brief-generation";
import { changeReview, isOutdated } from "@/lib/brief";
import { updateProject } from "@/lib/project-store";
import { currentValues, isReviewed, type ReviewAction, reviewReducer } from "@/lib/review";
import { stagePath } from "@/lib/stages";
import { cn } from "@/lib/utils";
import type { RequirementStatus } from "@/types/requirement";

/** The points that need the user most come first. */
const groups: { status: RequirementStatus; label: string; help: string }[] = [
  { status: "unclear", label: "Unclear", help: "Mentioned, but it can mean different things." },
  { status: "missing", label: "Missing", help: "Not mentioned, and it may affect the work." },
  { status: "confirmed", label: "Confirmed", help: "The client said this clearly." },
];

export function CheckStep() {
  const router = useRouter();
  const project = useOpenProject();
  const briefPath = stagePath(project.id, "brief");
  const generation = useBriefGeneration(project, () => router.push(briefPath));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [showList, setShowList] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const { brief, review } = project;

  const withStatus = (status: RequirementStatus) =>
    review.filter((item) => !item.removed && currentValues(item).classification === status);
  const points = groups.flatMap(({ status }) => withStatus(status));
  const removed = review.filter((item) => item.removed);
  const selected =
    points.find(({ original }) => original.id === selectedId) ??
    points.find((item) => !isReviewed(item)) ??
    points[0];
  const checkedCount = points.filter(isReviewed).length;
  const allChecked = checkedCount === points.length;
  const outdated = isOutdated(project);
  const id = selected?.original.id;

  useEffect(() => {
    listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [id, showList]);

  function select(next: string) {
    setSelectedId(next);
    setEditing(false);
    setShowList(false);
  }
  const dispatch = (action: ReviewAction) =>
    updateProject(project.id, (current) => changeReview(current, reviewReducer(current.review, action)));

  const layout = {
    title: "Check the points",
    compact: true,
    hint: (
      <span className="flex items-center gap-3">
        <progress
          aria-label="Points checked"
          value={checkedCount}
          max={points.length || 1}
          className="h-2 w-24 shrink-0 max-sm:hidden appearance-none overflow-hidden rounded-full bg-secondary [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:transition-all [&::-webkit-progress-value]:duration-300"
        />
        <span className="max-sm:whitespace-nowrap">
          {checkedCount} of {points.length}
            <span className="max-sm:hidden"> checked</span>
          <span className="max-sm:hidden">
            {brief && !outdated
              ? ". The brief uses your latest changes."
              : outdated
                ? ". The brief is older than your changes."
                : allChecked
                  ? ". Next, test how it can be understood."
                  : ". You can go on at any time."}
          </span>
        </span>
      </span>
    ),
    action:
      brief && outdated ? (
        <Button type="button" disabled={generation.busy} onClick={() => void generation.generate()}>
          {generation.busy ? "Updating" : "Update Brief"}
        </Button>
      ) : (
        <>
          {brief ? (
            <Button asChild variant="ghost">
              <Link href={briefPath}>Go to brief</Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={generation.busy}
              onClick={() => void generation.generate()}
            >
              {generation.busy ? "Creating the brief" : "Skip to brief"}
            </Button>
          )}
          <Button
            type="button"
            variant={allChecked ? "default" : "outline"}
            disabled={generation.busy}
            onClick={() => {
              updateProject(project.id, (current) => ({ ...current, checkedAt: new Date().toISOString() }));
              router.push(stagePath(project.id, "lab"));
            }}
          >
            <span>
              Continue to <span className="max-sm:sr-only">Interpretation </span>Lab
            </span>
          </Button>
        </>
      ),
  };

  const detailsDialog = showDetails && (
    <ConfirmDialog wide title="How the message was read" closeLabel="Close" onClose={() => setShowDetails(false)}>
      <WarningList title="Corrected by automatic checks" warnings={project.classification.validation_warnings} />
      <h3 className="pt-3 text-lg font-semibold text-foreground">Everything found in the message</h3>
      <div className="text-foreground">
        <ExtractionResults message={project.request} result={project.extraction} />
      </div>
    </ConfirmDialog>
  );

  if (!selected) {
    return (
      <StepLayout {...layout}>
        <div className="overflow-y-auto px-5 sm:px-8">
          <EmptyState
            as="h3"
            title="No points were found"
            action={
              <Button asChild variant="outline">
                <Link href={`/projects/${project.id}/request`}>Edit the client message</Link>
              </Button>
            }
          >
            <p>The message may be too short or too general. Add more of what the client wrote.</p>
          </EmptyState>
        </div>
      </StepLayout>
    );
  }

  const status = currentValues(selected).classification;
  const position = points.indexOf(selected);
  const reviewed = isReviewed(selected);
  const following = [...points.slice(position + 1), ...points.slice(0, position)];
  const next = following.find((item) => !isReviewed(item));

  function confirmPoint() {
    if (!reviewed) dispatch({ type: "check", id: selected.original.id });
    // Stays here when nothing is left to check.
    select((next ?? selected).original.id);
  }

  return (
    <StepLayout {...layout}>
      <div className="flex shrink-0 items-center gap-2 px-5 pt-4 sm:px-8">
        <div role="group" aria-label="Kinds of points" className="flex min-w-0 gap-1.5 max-sm:flex-1">
          {groups.map((group) => {
            const items = withStatus(group.status);
            const active = status === group.status;
            return (
              <button
                key={group.status}
                type="button"
                id={`tab-${group.status}`}
                aria-pressed={active}
                disabled={items.length === 0}
                title={group.help}
                onClick={() => select((items.find((item) => !isReviewed(item)) ?? items[0]).original.id)}
                className={cn(
                  "min-h-10 rounded-md border border-transparent px-3 text-[0.9375rem] whitespace-nowrap transition-colors hover:bg-accent disabled:opacity-50 max-sm:flex-1 max-sm:px-1.5",
                  active && "border-primary bg-primary-surface font-semibold text-primary hover:bg-primary-surface",
                )}
              >
                {group.label} <span className="tabular-nums">{items.length}</span>
              </button>
            );
          })}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-expanded={showList}
          aria-label={showList ? "Show the point" : "Show the list"}
          onClick={() => setShowList((value) => !value)}
        >
          <List aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="sm" className="ml-auto max-md:hidden" onClick={() => setShowDetails(true)}>
          More details
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] px-5 pt-3 pb-5 sm:px-8 md:grid-cols-[minmax(15rem,2fr)_5fr]">
        <div
          ref={listRef}
          className={cn(
            "relative min-h-0 overflow-y-auto rounded-lg border bg-card md:rounded-r-none md:border-r-0",
            !showList && "max-md:hidden",
          )}
        >
          <ul aria-label={`${status} points`}>
            {withStatus(status).map((item) => {
              const current = item === selected;
              return (
                <li key={item.original.id} className="border-b">
                  <button
                    type="button"
                    aria-current={current ? "true" : undefined}
                    onClick={() => select(item.original.id)}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent",
                      current && "bg-primary-surface font-semibold hover:bg-primary-surface",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border border-input",
                        isReviewed(item) && "animate-pop border-primary bg-primary text-primary-foreground",
                      )}
                    >
                      {isReviewed(item) && <Check aria-hidden="true" className="size-3.5" />}
                    </span>
                    <span className="min-w-0 break-words">{item.original.title}</span>
                    {isReviewed(item) && <span className="sr-only">, checked</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {removed.length > 0 && (
            <div className="p-4">
              <p className="text-sm font-semibold">Removed by you</p>
              <ul>
                {removed.map(({ original }) => (
                  <li key={original.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words text-muted-foreground line-through">{original.title}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => dispatch({ type: "restore", id: original.id })}
                    >
                      Restore<span className="sr-only"> {original.title}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button type="button" variant="ghost" size="sm" className="m-2 md:hidden" onClick={() => setShowDetails(true)}>
            More details
          </Button>
        </div>

        <section
          aria-label="Open point"
          className={cn("flex min-h-0 flex-col rounded-lg border bg-card md:rounded-l-none", showList && "max-md:hidden")}
        >
          <div key={id} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
            <div aria-live="polite" className="animate-point p-5 sm:p-7">
              <PointDetail item={selected} message={project.request}>
                {editing ? (
                  <ReviewForm
                    itemId={selected.original.id}
                    values={currentValues(selected)}
                    onCancel={() => setEditing(false)}
                    onSave={(edits) => {
                      dispatch({ type: "save", id: selected.original.id, edits });
                      dispatch({ type: "check", id: selected.original.id });
                      setSelectedId(selected.original.id);
                      setEditing(false);
                    }}
                  />
                ) : null}
              </PointDetail>
            </div>
          </div>
          {!editing && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-5 py-3 sm:px-7">
              <Button type="button" onClick={confirmPoint} disabled={reviewed && !next}>
                {reviewed ? (next ? "Next unchecked" : "All checked") : next ? "Looks right, next" : "Looks right"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing(true)}>
                Change
              </Button>
              {selected.edits && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    dispatch({ type: "undo", id: selected.original.id });
                    setSelectedId(selected.original.id);
                  }}
                >
                  Undo my changes
                </Button>
              )}
              {selected.original.classification === "missing" && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    dispatch({ type: "remove", id: selected.original.id });
                    if (following[0]) select((next ?? following[0]).original.id);
                  }}
                >
                  Not needed
                </Button>
              )}
              <div className="ml-auto flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Previous point"
                  disabled={position === 0}
                  onClick={() => select(points[position - 1].original.id)}
                >
                  <ArrowLeft aria-hidden="true" />
                </Button>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {position + 1} of {points.length}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Next point"
                  disabled={position === points.length - 1}
                  onClick={() => select(points[position + 1].original.id)}
                >
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
      <div className={cn("max-h-[40%] shrink-0 overflow-y-auto px-5 sm:px-8", generation.failure && "pb-4")}>
        <BriefGenerationFeedback generation={generation} hasBrief={brief !== null} />
      </div>
      {detailsDialog}
    </StepLayout>
  );
}
