"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

import { AlternativePreviews } from "@/components/blueprint/alternative-previews";
import { Button } from "@/components/ui/button";
import type { AlternativePreview, AlternativesResult, UserProposal } from "@/types/blueprint";

interface AlternativePreviewsDialogProps {
  title: string;
  result: AlternativesResult;
  selectedProposal: UserProposal | null;
  onSelect: (alternative: AlternativePreview) => void;
  onClose: () => void;
}

export function AlternativePreviewsDialog({
  title,
  result,
  selectedProposal,
  onSelect,
  onClose,
}: AlternativePreviewsDialogProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alternatives-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border bg-background shadow-lg">
        <div className="flex items-center justify-between gap-4 border-b bg-card px-5 py-3.5 sm:px-6">
          <div>
            <h3 id="alternatives-dialog-title" className="text-base font-bold">
              Possible solutions: {title}
            </h3>
            <p className="text-xs text-muted-foreground">
              Compare illustrative options side by side. Selecting one records a proposal for your client to confirm.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <AlternativePreviews
            result={result}
            selectedProposal={selectedProposal}
            onSelect={(alt) => {
              onSelect(alt);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
