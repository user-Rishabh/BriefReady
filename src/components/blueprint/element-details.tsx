"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy, Lightbulb, Loader2, MessageSquarePlus, X } from "lucide-react";

import { AlternativePreviews } from "@/components/blueprint/alternative-previews";
import { BlueprintStatusBadge, ProvenanceBadge } from "@/components/blueprint/blueprint-status-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AlternativePreview,
  AlternativesResult,
  BlueprintCollision,
  BlueprintElement,
  ElementUserState,
} from "@/types/blueprint";

interface ElementDetailsProps {
  element: BlueprintElement;
  collisions: BlueprintCollision[];
  userState: ElementUserState;
  alternatives: AlternativesResult | null;
  loadingAlternatives: boolean;
  alternativesError: string | null;
  hasBrief: boolean;
  onLoadAlternatives: (useAi?: boolean) => void;
  onSelectAlternative: (alt: AlternativePreview) => void;
  onClearProposal: () => void;
  onChangeNotes: (notes: string) => void;
  onChangeQuestion: (question: string) => void;
  onAddQuestionToMessage: (question: string) => void;
}

export function ElementDetails({
  element,
  collisions,
  userState,
  alternatives,
  loadingAlternatives,
  alternativesError,
  hasBrief,
  onLoadAlternatives,
  onSelectAlternative,
  onClearProposal,
  onChangeNotes,
  onChangeQuestion,
  onAddQuestionToMessage,
}: ElementDetailsProps) {
  const [copied, setCopied] = useState(false);

  const effectiveStatus = userState.proposal ? "proposed" : element.status;
  const effectiveProvenance = userState.proposal ? userState.proposal.provenance : element.provenance;
  const activeQuestion = userState.customQuestion || element.question || "";
  const isUnresolved = element.status === "unclear" || element.status === "missing";

  const handleCopyQuestion = async () => {
    if (!activeQuestion.trim()) return;
    try {
      await navigator.clipboard.writeText(activeQuestion.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Badges */}
      <div className="space-y-2 border-b pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <BlueprintStatusBadge status={effectiveStatus} />
          <ProvenanceBadge provenance={effectiveProvenance} />
          <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {element.category.replace(/_/g, " ")}
          </span>
        </div>
        <h3 className="text-base font-bold">{element.title}</h3>
        <p className="text-sm text-foreground">{element.description}</p>
      </div>

      {/* Original client evidence */}
      {element.source_text && (
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original Client Evidence</p>
          <blockquote className="rounded-md border-l-4 border-highlight bg-muted/60 px-3 py-2 text-sm italic">
            “{element.source_text}”
          </blockquote>
        </div>
      )}

      {/* Why it is unresolved */}
      {element.reason && (
        <div className="rounded-md border border-amber-700/20 bg-unclear-surface/60 p-3 text-sm text-unclear">
          <p className="font-semibold">Why this is unresolved</p>
          <p className="mt-0.5">{element.reason}</p>
        </div>
      )}

      {/* Phase 5 Interpretation Lab collisions */}
      {collisions.length > 0 && (
        <div className="space-y-2 rounded-md border border-amber-700/30 bg-unclear-surface/40 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-unclear">
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
            Phase 5 Interpretation Disagreement (Unresolved)
          </p>
          {collisions.map((col) => (
            <div key={col.decision_id} className="space-y-0.5 text-xs">
              <p className="font-medium text-foreground">
                {col.title} ({col.status.replace(/_/g, " ")})
              </p>
              {col.explanation && <p className="text-muted-foreground">{col.explanation}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Selected User Proposal */}
      {userState.proposal && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-primary/30 bg-primary-surface p-3 text-sm">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-primary">
              <Lightbulb aria-hidden="true" className="size-4" />
              {userState.proposal.status}
            </p>
            <p className="font-medium text-foreground">Selected proposal: {userState.proposal.title}</p>
            <p className="text-xs text-muted-foreground">
              Original requirement remains unchanged until confirmed by the client.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Clear proposal" onClick={onClearProposal}>
            <X className="size-4" />
          </Button>
        </div>
      )}

      {/* Alternatives section for unclear or missing items */}
      {isUnresolved && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
          {!alternatives && !loadingAlternatives && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Explore illustrative visual options for how this requirement could work.
              </p>
              <Button type="button" size="sm" onClick={() => onLoadAlternatives(false)}>
                Explore visual alternatives
              </Button>
            </div>
          )}

          {loadingAlternatives && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Preparing illustrative previews...
            </p>
          )}

          {alternativesError && (
            <p role="alert" className="text-sm text-missing">
              {alternativesError}
            </p>
          )}

          {alternatives && (
            <AlternativePreviews
              result={alternatives}
              selectedProposal={userState.proposal}
              onSelect={onSelectAlternative}
            />
          )}
        </div>
      )}

      {/* Clarification Question & Client Message integration */}
      <div className="space-y-2">
        <Label htmlFor={`question-${element.id}`}>Clarification question for client</Label>
        <Textarea
          id={`question-${element.id}`}
          rows={2}
          placeholder="Write a question to confirm this requirement with your client..."
          value={activeQuestion}
          onChange={(e) => onChangeQuestion(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!activeQuestion.trim()}
            onClick={handleCopyQuestion}
          >
            {copied ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
            {copied ? "Copied" : "Copy question"}
          </Button>
          {hasBrief && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!activeQuestion.trim()}
              onClick={() => onAddQuestionToMessage(activeQuestion.trim())}
            >
              <MessageSquarePlus aria-hidden="true" className="size-3.5" />
              {userState.addedToMessageAt ? "Added to Brief questions" : "Add to Brief questions"}
            </Button>
          )}
        </div>
      </div>

      {/* User Notes */}
      <div className="space-y-2">
        <Label htmlFor={`notes-${element.id}`}>Your notes (persisted)</Label>
        <Textarea
          id={`notes-${element.id}`}
          rows={2}
          placeholder="Add internal notes or context about this element..."
          value={userState.notes}
          onChange={(e) => onChangeNotes(e.target.value)}
        />
      </div>
    </div>
  );
}
