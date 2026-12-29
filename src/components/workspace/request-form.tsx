"use client";

import { useForm, useWatch } from "react-hook-form";

import { ExtractionResults } from "@/components/results/extraction-results";
import { AnalysisError, AnalysisLoading } from "@/components/workspace/analysis-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type AnalysedRequest, useExtraction } from "@/hooks/use-extraction";
import { EXAMPLE_REQUEST } from "@/lib/example-request";
import { REQUEST_MAX_LENGTH, validateRequest } from "@/lib/request-rules";
import { cn } from "@/lib/utils";

export function RequestForm() {
  const { state, analyse, reset } = useExtraction();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<AnalysedRequest>({ defaultValues: { projectName: "", request: "" } });

  const request = useWatch({ control, name: "request" });
  const loading = state.status === "loading";
  const tooLong = request.length > REQUEST_MAX_LENGTH;

  function replaceRequest(value: string) {
    setValue("request", value);
    clearErrors("request");
    if (value === "") reset();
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
          {...register("projectName")}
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
          <Button type="submit" size="lg" disabled={loading}>
            {loading ? "Analysing" : "Analyse Request"}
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
        <ExtractionResults
          input={state.input}
          result={state.result}
          outdated={state.input.request !== request}
        />
      )}
    </>
  );
}
