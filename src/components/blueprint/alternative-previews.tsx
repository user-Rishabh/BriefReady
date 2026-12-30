"use client";

import { Check, Lightbulb, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AlternativePreview, AlternativesResult, UserProposal } from "@/types/blueprint";

interface AlternativePreviewsProps {
  result: AlternativesResult;
  selectedProposal: UserProposal | null;
  onSelect: (alternative: AlternativePreview) => void;
}

export function AlternativePreviews({ result, selectedProposal, onSelect }: AlternativePreviewsProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold">Illustrative Alternatives</h4>
          <p className="text-xs text-muted-foreground">
            Non-functional previews to explore options. Selecting one records a proposal for client confirmation.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-sm bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
          {result.source === "ai" ? (
            <>
              <Sparkles aria-hidden="true" className="size-3" />
              AI suggested
            </>
          ) : (
            "Template preview"
          )}
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {result.alternatives.map((alt) => {
          const isSelected = selectedProposal?.alternativeId === alt.id;
          return (
            <div
              key={alt.id}
              className={cn(
                "flex flex-col justify-between rounded-lg border bg-card p-3.5 transition-colors",
                isSelected ? "border-primary bg-primary-surface/40" : "border-border",
              )}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-sm border border-primary/25 bg-primary-surface px-1.5 py-0.5 text-[11px] font-medium text-primary">
                    <Lightbulb aria-hidden="true" className="size-3" />
                    {alt.proposal_label}
                  </span>
                </div>

                <div>
                  <h5 className="text-sm font-semibold">{alt.title}</h5>
                  <p className="mt-1 text-xs text-muted-foreground">{alt.summary}</p>
                </div>

                {/* Non-functional wireframe preview */}
                {alt.blocks.map((block, bIdx) => (
                  <div
                    key={bIdx}
                    className="rounded-md border border-dashed bg-muted/50 p-2.5 text-xs"
                    aria-label={`${alt.title} non-functional preview`}
                  >
                    <p className="mb-1.5 font-medium text-foreground">{block.heading}</p>
                    {block.fields.length > 0 && (
                      <div className="space-y-1.5">
                        {block.fields.map((field, fIdx) => (
                          <div key={fIdx} className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">{field.label}</span>
                            {field.field_type === "button" ? (
                              <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                                {field.value}
                              </span>
                            ) : (
                              <span className="rounded border bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                {field.value}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {block.items.length > 0 && (
                      <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                        {block.items.map((item, iIdx) => (
                          <li key={iIdx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}

                {alt.undecided_details.length > 0 && (
                  <div className="text-xs">
                    <p className="font-medium text-muted-foreground">Still undecided:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                      {alt.undecided_details.map((detail, idx) => (
                        <li key={idx}>{detail}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="sm"
                variant={isSelected ? "default" : "outline"}
                className="mt-3 w-full"
                onClick={() => onSelect(alt)}
              >
                {isSelected ? (
                  <>
                    <Check aria-hidden="true" className="size-3.5" />
                    Selected for discussion
                  </>
                ) : (
                  "Select for discussion"
                )}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Side-by-side comparison table */}
      {result.comparison.length > 0 && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-muted/60">
                <th className="px-3 py-2 font-semibold text-muted-foreground">Detail</th>
                {result.alternatives.map((alt) => (
                  <th key={alt.id} className="px-3 py-2 font-semibold">
                    {alt.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.comparison.map((row, idx) => (
                <tr key={idx} className="border-b last:border-b-0">
                  <td className="px-3 py-2 font-medium text-muted-foreground">{row.dimension}</td>
                  {result.alternatives.map((alt) => (
                    <td key={alt.id} className="px-3 py-2">
                      {row.values[alt.id] ?? "Not specified"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
