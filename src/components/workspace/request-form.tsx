"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";

import { BriefWorkspace } from "@/components/brief/brief-workspace";
import { AnalysisResults } from "@/components/results/analysis-results";
import { AnalysisError, AnalysisLoading } from "@/components/workspace/analysis-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type AnalysedRequest, useExtraction } from "@/hooks/use-extraction";
import { useIsSaved } from "@/hooks/use-projects";
import { changeReview, hasProjectEdits } from "@/lib/brief";
import { EXAMPLE_REQUEST } from "@/lib/example-request";
import { createProject, readProject, updateProject } from "@/lib/project-store";
import { REQUEST_MAX_LENGTH, validateRequest } from "@/lib/request-rules";
import { reviewReducer, startReview } from "@/lib/review";
import { cn } from "@/lib/utils";
import type { ClassificationResult } from "@/types/classification";
import type { ExtractionResult } from "@/types/extraction";
import type { Project } from "@/types/project";

/** The project whose results have just arrived, so that the page can move to them once. */
let justAnalysedId: string | null = null;

export function RequestForm({ project }: { project: Project | null }) {
  const router = useRouter();
  const openId = project?.id;

  /** Saves the results. A project that already has the user's work in it is never replaced. */
  const saveResults = useCallback(
    (input: AnalysedRequest, extraction: ExtractionResult, classification: ClassificationResult) => {
      const open = openId ? readProject(openId) : null;
      const reuse = open !== null && open.request === input.request && !hasProjectEdits(open);
      const saved = createProject(
        {
          name: input.projectName.trim(),
          request: input.request,
          extraction,
          classification,
          review: startReview(classification),
        },
        reuse ? open.id : undefined,
      );
      justAnalysedId = saved.id;
      window.history.replaceState(null, "", `/workspace?project=${saved.id}`);
    },
    [openId],
  );
  const { state, analyse, classify, reset } = useExtraction(saveResults);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<AnalysedRequest>({
    defaultValues: { projectName: project?.name ?? "", request: project?.request ?? "" },
  });

  const request = useWatch({ control, name: "request" });
  const loading = state.status === "loading";
  const busy = loading || (state.status === "success" && state.classification.status === "loading");
  // While a new analysis runs, the saved project stays out of the way. It is not changed.
  const shownProject = state.status === "idle" ? project : null;
  const tooLong = request.length > REQUEST_MAX_LENGTH;

  function replaceRequest(value: string) {
    setValue("request", value);
    clearErrors("request");
    if (value === "") {
      reset();
      setValue("projectName", "");
      if (project) router.replace("/workspace", { scroll: false });
    }
    setFocus("request");
  }

  return (
    <>
      <form noValidate className="mt-10" onSubmit={handleSubmit(analyse)}>
        <Label htmlFor="project-name">
          Project name <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="project-name"
          autoComplete="off"
          maxLength={80}
          placeholder="Bakery website"
          className="mt-2"
          {...register("projectName", {
            onChange: (event: { target: { value: string } }) => {
              const name = event.target.value;
              if (shownProject) updateProject(shownProject.id, (current) => ({ ...current, name }));
            },
          })}
        />

        <div className="mt-7 flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="client-request">Client request</Label>
          <button
            type="button"
            onClick={() => replaceRequest(EXAMPLE_REQUEST)}
            className="rounded-sm text-[0.9375rem] underline underline-offset-4"
          >
            Use the example
          </button>
        </div>
        <Textarea
          id="client-request"
          placeholder={EXAMPLE_REQUEST}
          aria-invalid={errors.request ? true : undefined}
          aria-describedby={errors.request ? "request-error request-count" : "request-count"}
          className="mt-2 min-h-64 resize-y"
          {...register("request", { validate: validateRequest })}
        />
        <div className="mt-2 flex items-start justify-between gap-4 text-sm">
          <p id="request-error" role="alert" className="font-medium text-destructive">
            {errors.request?.message}
          </p>
          <p
            id="request-count"
            className={cn("shrink-0 text-muted-foreground", tooLong && "text-destructive")}
          >
            {request.length.toLocaleString("en-US")} / {REQUEST_MAX_LENGTH.toLocaleString("en-US")} characters
          </p>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={request.length === 0}
            onClick={() => replaceRequest("")}
          >
            Clear Input
          </Button>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Analysing" : "Analyse Request"}
          </Button>
        </div>

      </form>

      <div role="status">{loading && <AnalysisLoading />}</div>
      <div role="alert">
        {state.status === "error" && (
          <AnalysisError
            message={state.message}
            retryable={state.retryable}
            onRetry={() => void handleSubmit(analyse)()}
          />
        )}
      </div>
      {state.status === "success" && (
        <AnalysisResults
          projectName={state.input.projectName}
          message={state.input.request}
          extraction={state.result}
          classification={state.classification}
          onRetryClassification={() => void classify(state.input, state.result)}
          outdated={state.input.request !== request}
          focusOnOpen
        />
      )}
      {shownProject && <SavedProject project={shownProject} outdated={shownProject.request !== request} />}
    </>
  );
}

function SavedProject({ project, outdated }: { project: Project; outdated: boolean }) {
  const saved = useIsSaved(project.id);
  const [justAnalysed] = useState(() => justAnalysedId === project.id);

  useEffect(() => {
    justAnalysedId = null;
  }, []);

  return (
    <>
      {!saved && (
        <p role="alert" className="mt-8 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
          This browser did not allow BriefReady to save. Copy what you need before you close or refresh the page.
        </p>
      )}
      <AnalysisResults
        projectName={project.name}
        message={project.request}
        extraction={project.extraction}
        classification={{
          status: "success",
          result: project.classification,
          items: project.review,
          dispatch: (action) =>
            updateProject(project.id, (current) => changeReview(current, reviewReducer(current.review, action))),
        }}
        outdated={outdated}
        focusOnOpen={justAnalysed}
      />
      <BriefWorkspace project={project} />
    </>
  );
}
