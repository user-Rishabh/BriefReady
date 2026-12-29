import { CircleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

interface AnalysisErrorProps {
  title?: string;
  message: string;
  retryable: boolean;
  onRetry: () => void;
}

export function AnalysisError({
  title = "The request was not analysed",
  message, retryable, onRetry }: AnalysisErrorProps) {
  return (
    <div className="mt-4 flex gap-3 rounded-lg border border-destructive bg-card p-5">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 leading-relaxed text-muted-foreground">{message}</p>
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          {retryable ? "Try again" : "Check again"}
        </Button>
      </div>
    </div>
  );
}
