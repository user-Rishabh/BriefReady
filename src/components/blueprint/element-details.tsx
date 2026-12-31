"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, Lightbulb, Loader2, MessageSquarePlus, X } from "lucide-react";

import { BlueprintStatusBadge, provenanceText } from "@/components/blueprint/blueprint-status-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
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
  onExploreAlternatives: () => void;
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
  onExploreAlternatives,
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
    <div className="space-y-4">
      {/* 1 & 2. Requirement name + Current status */}
      <div className="space-y-2 border-b pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <BlueprintStatusBadge status={effectiveStatus} />
          <span className="text-xs text-muted-foreground">{provenanceText(effectiveProvenance)}</span>
        </div>
        <h3 className="text-base font-bold text-foreground">{element.title}</h3>
        {/* 3. Simple explanation */}
        <p className="text-sm text-muted-foreground">{element.description}</p>
      </div>

      {/* 4. Original client evidence (when available) */}
      {element.source_text && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Client wrote</p>
          <blockquote className="rounded-md border-l-4 border-highlight bg-muted/60 px-3 py-2 text-sm italic">
            “{element.source_text}”
          </blockquote>
        </div>
      )}

      {/* 5. Why clarification is needed */}
      {(element.reason || collisions.length > 0) && (
        <div className="space-y-1.5 rounded-md border border-amber-700/20 bg-unclear-surface/50 p-3 text-sm">
          <p className="font-semibold text-unclear">Why this needs clarification</p>
          {element.reason && <p className="text-foreground">{element.reason}</p>}
          {collisions.map((col) => (
            <p key={col.decision_id} className="text-xs text-muted-foreground">
              {col.explanation || `${col.title} can be interpreted in more than one way.`}
            </p>
          ))}
        </div>
      )}

      {/* Active Proposal Banner */}
      {userState.proposal && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-primary/30 bg-primary-surface p-3 text-sm">
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 font-semibold text-primary">
              <Lightbulb aria-hidden="true" className="size-4" />
              {userState.proposal.status}
            </p>
            <p className="text-sm font-medium text-foreground">{userState.proposal.title}</p>
            <p className="text-xs text-muted-foreground">
              The original requirement stays unchanged until your client confirms.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Clear proposal" onClick={onClearProposal}>
            <X className="size-4" />
          </Button>
        </div>
      )}

      {/* Primary Action for Unresolved Items: Explore Possible Solutions */}
      {isUnresolved && (
        <div className="space-y-2 pt-1">
          <Button
            type="button"
            className="w-full"
            disabled={loadingAlternatives}
            onClick={onExploreAlternatives}
          >
            {loadingAlternatives ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                Loading options...
              </>
            ) : alternatives ? (
              "Compare possible solutions"
            ) : (
              "Explore possible solutions"
            )}
          </Button>
          {alternativesError && (
            <p role="alert" className="text-xs text-missing">
              {alternativesError}
            </p>
          )}
        </div>
      )}

      {/* Secondary Action: Ask the Client (Collapsible) */}
      <details className="rounded-md border bg-muted/20" open={Boolean(userState.addedToMessageAt)}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium hover:bg-accent/50">
          <span>Ask the client</span>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </summary>
        <div className="space-y-2.5 border-t p-3">
          <Label htmlFor={`question-${element.id}`} className="text-xs text-muted-foreground">
            Clarification question
          </Label>
          <Textarea
            id={`question-${element.id}`}
            rows={2}
            placeholder="Write a short question for your client..."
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
                {userState.addedToMessageAt ? "Added to Brief" : "Add to Brief"}
              </Button>
            )}
          </div>
        </div>
      </details>

      {/* Secondary Action: Private Notes (Collapsible) */}
      <details className="rounded-md border bg-muted/20" open={userState.notes.trim() !== ""}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium hover:bg-accent/50">
          <span>Your notes</span>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </summary>
        <div className="space-y-2 border-t p-3">
          <Label htmlFor={`notes-${element.id}`} className="sr-only">
            Your notes
          </Label>
          <Textarea
            id={`notes-${element.id}`}
            rows={2}
            placeholder="Add private notes about this requirement..."
            value={userState.notes}
            onChange={(e) => onChangeNotes(e.target.value)}
          />
        </div>
      </details>
    </div>
  );
}
