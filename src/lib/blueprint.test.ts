import { describe, expect, it } from "vitest";

import {
  blueprintBasis,
  createBlueprintState,
  isBlueprintOutdated,
  mergeBlueprintState,
  orphanedUserStates,
  selectProposal,
  updateElementUserState,
  userStateOf,
} from "@/lib/blueprint";
import { reviewReducer } from "@/lib/review";
import { project } from "@/lib/test-data";
import type { AlternativePreview, GeneratedBlueprint } from "@/types/blueprint";

const sampleGenerated = (): GeneratedBlueprint => ({
  project_category: "business_website",
  project_category_reason: "Inferred from website and page requirements.",
  title: "Bakery",
  containers: [
    {
      id: "container-home",
      title: "Home",
      kind: "page",
      status: "confirmed",
      provenance: "client_confirmed",
      source_text: "Home",
      description: "Home page",
      element_ids: ["order"],
      in_navigation: true,
    },
  ],
  elements: [
    {
      id: "order",
      title: "Cake ordering",
      description: "People should be able to order cakes",
      category: "payment_or_ordering",
      status: "unclear",
      provenance: "ai_suggested",
      source_text: "order cakes",
      reason: "Ordering method not specified",
      question: "How should customers order cakes?",
      options: ["Website form", "WhatsApp"],
      container_id: "container-home",
      kind: "feature",
      collision_ids: [],
    },
  ],
  collisions: [],
  summary: { confirmed_count: 0, unclear_count: 1, missing_count: 0, collision_count: 0, total_containers: 1 },
  warnings: [],
});

const sampleAlternative: AlternativePreview = {
  id: "alt-website-form",
  title: "Website Order Form",
  summary: "Structured form on the website.",
  proposal_label: "Illustrative proposal — not confirmed",
  provenance: "ai_suggested",
  is_functional: false,
  preview_kind: "form",
  blocks: [],
  undecided_details: [],
};

describe("Phase 6 blueprint state", () => {
  it("selects an alternative as a user proposal without confirming the requirement", () => {
    const p = project();
    const basis = blueprintBasis(p);
    const bp = createBlueprintState(sampleGenerated(), basis, "2026-01-01T00:00:00Z");
    const element = bp.generated.elements[0];

    const updated = selectProposal(bp, element, sampleAlternative, "2026-01-01T00:01:00Z");
    const uState = userStateOf(updated, element.id);

    expect(uState.proposal?.status).toBe("Proposed — awaiting client confirmation");
    expect(uState.proposal?.provenance).toBe("user_proposed");
    expect(uState.proposal?.title).toBe("Website Order Form");
    // Original review item remains unchanged.
    expect(p.review.find((r) => r.original.id === "order")?.original.classification).toBe("unclear");
  });

  it("detects when the blueprint is outdated after review changes", () => {
    const p = project();
    const basis = blueprintBasis(p);
    const bp = createBlueprintState(sampleGenerated(), basis, "2026-01-01T00:00:00Z");
    const withBp = { ...p, blueprint: bp };

    expect(isBlueprintOutdated(withBp)).toBe(false);

    const editedReview = reviewReducer(p.review, {
      type: "save",
      id: "order",
      edits: { classification: "confirmed", description: "Order by form", question: "" },
    });
    expect(isBlueprintOutdated({ ...withBp, review: editedReview })).toBe(true);
  });

  it("preserves user notes, proposals, and orphaned items across non-destructive refresh", () => {
    const p = project();
    const basis = blueprintBasis(p);
    let bp = createBlueprintState(sampleGenerated(), basis, "2026-01-01T00:00:00Z");
    const element = bp.generated.elements[0];

    bp = selectProposal(bp, element, sampleAlternative, "2026-01-01T00:01:00Z");
    bp = updateElementUserState(bp, element, {
      notes: "Client seemed to prefer a simple form.",
      customQuestion: "Would a simple order form work?",
    });

    // Simulate a refresh where 'order' is no longer in the generated elements list.
    const nextGen: GeneratedBlueprint = {
      ...sampleGenerated(),
      elements: [],
      containers: [],
    };
    const merged = mergeBlueprintState(bp, nextGen, "new-basis", "2026-01-01T00:02:00Z");

    expect(merged.version).toBe(2);
    expect(userStateOf(merged, "order").notes).toBe("Client seemed to prefer a simple form.");
    expect(userStateOf(merged, "order").proposal?.title).toBe("Website Order Form");
    expect(orphanedUserStates(merged)).toHaveLength(1);
  });
});
