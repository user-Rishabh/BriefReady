import { CircleAlert, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

export function AnalysisLoading() {
  return (
    <div className="mt-8 flex gap-3 rounded-lg border bg-card p-5">
      <LoaderCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 motion-safe:animate-spin" />
      <div>
        <p className="font-semibold">Reading the client&apos;s request</p>
        <p className="mt-1 text-muted-foreground">
          Each point is checked against the original wording before it is shown.
        </p>
      </div>
    </div>
  );
}

interface AnalysisErrorProps {
  message: string;
  retryable: boolean;
  onRetry: () => void;
}

export function AnalysisError({ message, retryable, onRetry }: AnalysisErrorProps) {
  return (
    <div className="mt-8 flex gap-3 rounded-lg border border-destructive bg-card p-5">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div>
        <p className="font-semibold">The request was not analysed</p>
        <p className="mt-1 leading-relaxed text-muted-foreground">{message}</p>
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          {retryable ? "Try again" : "Check again"}
        </Button>
      </div>
    </div>
  );
}
