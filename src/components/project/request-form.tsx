"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";

import { AnalysisError, AnalysisLoading } from "@/components/project/analysis-notice";
import { ExtractionResults } from "@/components/results/extraction-results";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type AnalysedRequest, useExtraction } from "@/hooks/use-extraction";
import { hasProjectEdits, projectTitle } from "@/lib/brief";
import { EXAMPLE_REQUEST } from "@/lib/example-request";
import { createProject, listProjects, readProject } from "@/lib/project-store";
import { REQUEST_MAX_LENGTH, validateRequest } from "@/lib/request-rules";
import { startReview } from "@/lib/review";
import { stagePath } from "@/lib/stages";
import { cn } from "@/lib/utils";
import { nextVersionName } from "@/lib/versions";
import type { ClassificationResult } from "@/types/classification";
import type { ExtractionResult } from "@/types/extraction";
import type { Project } from "@/types/project";

interface RequestFormProps {
  /** The project whose request is analysed again, or null for a new project. */
  project: Project | null;
  /** Leaves the form without analysing. Only for an existing project. */
  onCancel?: () => void;
}

export function RequestForm({ project, onCancel }: RequestFormProps) {
  const router = useRouter();
  const openId = project?.id;
  const finished = useRef(false);

  /** Saves the results. A project that already has the user's work in it is never replaced. */
  const saveResults = useCallback(
    (input: AnalysedRequest, extraction: ExtractionResult, classification: ClassificationResult) => {
      const open = openId ? readProject(openId) : null;
      const reuse = open !== null && open.request === input.request && !hasProjectEdits(open);
      const saved = createProject(
        {
          name: !open ? input.projectName.trim() : reuse ? open.name : nextVersionName(open, listProjects()),
          request: input.request,
          extraction,
          classification,
          review: startReview(classification),
        },
        reuse ? open.id : undefined,
      );
      finished.current = true;
      router.push(stagePath(saved.id, "analysis"));
    },
    [openId, router],
  );
  const { state, analyse, classify, reset: stop } = useExtraction(saveResults);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setFocus,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<AnalysedRequest>({
    defaultValues: { projectName: project ? projectTitle(project) : "", request: project?.request ?? "" },
  });

  // The page keeps its state after the user leaves it. A finished analysis should not wait there.
  useEffect(
    () => () => {
      if (!finished.current) return;
      finished.current = false;
      reset();
      onCancel?.();
    },
    [reset, onCancel],
  );

  const request = useWatch({ control, name: "request" });
  const busy = state.status === "loading" || (state.status === "success" && state.classification.status === "loading");
  const tooLong = request.length > REQUEST_MAX_LENGTH;

  function replaceRequest(value: string) {
    setValue("request", value);
    clearErrors("request");
    setFocus("request");
  }

  return (
    <>
      <form noValidate className="mt-8" onSubmit={handleSubmit(analyse)}>
        {!project && (
          <div className="mb-7">
            <Label htmlFor="project-name">
              Project name <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="project-name"
              autoComplete="off"
              maxLength={80}
              placeholder="Bakery website"
              readOnly={busy}
              className="mt-2"
              {...register("projectName")}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="client-request">Client message</Label>
          {!project && (
            <button
              type="button"
              disabled={busy}
              onClick={() => replaceRequest(EXAMPLE_REQUEST)}
              className="rounded-sm text-[0.9375rem] underline underline-offset-4 disabled:opacity-50"
            >
              Use the example
            </button>
          )}
        </div>
        <Textarea
          id="client-request"
          placeholder={EXAMPLE_REQUEST}
          readOnly={busy}
          aria-invalid={errors.request ? true : undefined}
          aria-describedby={errors.request ? "request-error request-count" : "request-count"}
          className="mt-2 min-h-56 resize-y"
          {...register("request", { validate: validateRequest })}
        />
        <div className="mt-2 flex items-start justify-between gap-4 text-sm">
          <p id="request-error" role="alert" className="font-medium text-destructive">
            {errors.request?.message}
          </p>
          <p id="request-count" className={cn("shrink-0 text-muted-foreground", tooLong && "text-destructive")}>
            {request.length.toLocaleString("en-US")} / {REQUEST_MAX_LENGTH.toLocaleString("en-US")} characters
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The text is sent to Google Gemini, with email addresses and phone numbers hidden first. Leave out anything
          confidential.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {busy ? (
            <Button type="button" size="lg" variant="outline" onClick={stop}>
              Stop
            </Button>
          ) : project ? (
            <Button type="button" size="lg" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={request.length === 0}
              onClick={() => {
                stop();
                replaceRequest("");
              }}
            >
              Clear Message
            </Button>
          )}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Analysing" : "Analyse Request"}
          </Button>
        </div>
      </form>

      <div role="status">
        {state.status === "loading" && <AnalysisLoading />}
        {state.status === "success" && state.classification.status === "loading" && (
          <AnalysisLoading
            title="Sorting what is confirmed, unclear and missing"
            description="Your project opens when this is done. Keep this page open until it finishes."
          />
        )}
      </div>
      <div role="alert">
        {state.status === "error" && (
          <AnalysisError
            message={state.message}
            retryable={state.retryable}
            onRetry={() => void handleSubmit(analyse)()}
          />
        )}
        {state.status === "success" && state.classification.status === "error" && (
          <AnalysisError
            title="The points were found, but not sorted"
            message={`${state.classification.message} Nothing is saved until this step works.`}
            retryable={state.classification.retryable}
            onRetry={() => void classify(state.input, state.result)}
          />
        )}
      </div>
      {state.status === "success" && state.classification.status === "error" && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Points found so far</h2>
          <ExtractionResults message={state.input.request} result={state.result} />
        </section>
      )}
    </>
  );
}
