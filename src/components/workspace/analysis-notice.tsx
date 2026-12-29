import { Info } from "lucide-react";

export function AnalysisNotice() {
  return (
    <div className="mt-8 flex gap-3 rounded-lg border border-input bg-card p-5">
      <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-semibold">Your request is ready, but it has not been analysed</p>
        <p className="mt-1 leading-relaxed text-muted-foreground">
          Requirement analysis will be available in Phase 2. It will mark each point as Confirmed,
          Unclear or Missing.
        </p>
      </div>
    </div>
  );
}
