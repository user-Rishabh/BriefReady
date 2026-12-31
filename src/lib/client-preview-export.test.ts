import { describe, expect, it } from "vitest";

import {
  blueprintBasis,
  cacheAlternatives,
  createBlueprintState,
  selectProposal,
  updateElementUserState,
} from "@/lib/blueprint";
import {
  appendProposalsToMessage,
  buildClientPreviewData,
  escapeHtml,
  generateStandalonePreviewHtml,
  previewFilename,
  selectedProposalsOf,
} from "@/lib/client-preview-export";
import { reviewReducer } from "@/lib/review";
import { project } from "@/lib/test-data";
import type { AlternativePreview, AlternativesResult, GeneratedBlueprint } from "@/types/blueprint";
import type { Project } from "@/types/project";

function projectWithBlueprint(): Project {
  const base = project();
  const generated: GeneratedBlueprint = {
    project_category: "business_website",
    project_category_reason: "Website",
    title: "Bakery <script>alert('xss')</script>",
    containers: [],
    elements: [
      {
        id: "home",
        title: "Home page",
        description: "Confirmed home page",
        category: "page",
        status: "confirmed",
        provenance: "client_confirmed",
        source_text: "Home",
        reason: null,
        question: null,
        options: [],
        container_id: "c1",
        kind: "section",
        collision_ids: [],
      },
      {
        id: "order",
        title: "Cake ordering",
        description: "Customers can order cakes",
        category: "payment_or_ordering",
        status: "unclear",
        provenance: "ai_suggested",
        source_text: "order cakes",
        reason: "Ordering method is not specified",
        question: "How should customers order cakes?",
        options: ["Form", "WhatsApp"],
        container_id: "c1",
        kind: "feature",
        collision_ids: ["decision-1"],
      },
      {
        id: "content",
        title: "Website text",
        description: "Not mentioned",
        category: "content_responsibility",
        status: "missing",
        provenance: "ai_suggested",
        source_text: null,
        reason: "Who writes the copy is missing",
        question: "Who will provide the website text?",
        options: [],
        container_id: "c2",
        kind: "responsibility",
        collision_ids: [],
      },
    ],
    collisions: [
      {
        decision_id: "decision-1",
        title: "Internal Phase 5 collision",
        status: "disagree",
        explanation: "SECRET_INTERNAL_COLLISION_TEXT",
        question: "Internal question",
        evidence: ["order cakes"],
      },
    ],
    summary: { confirmed_count: 1, unclear_count: 1, missing_count: 1, collision_count: 1, total_containers: 2 },
    warnings: [],
  };

  const altSelected: AlternativePreview = {
    id: "alt-website-form",
    title: "Website Order Form",
    summary: "Structured form on the website.",
    proposal_label: "Illustrative proposal — not confirmed",
    provenance: "ai_suggested",
    is_functional: false,
    preview_kind: "form",
    blocks: [{ heading: "Form Preview", items: ["Name", "Cake selection"], fields: [] }],
    undecided_details: [],
  };
  const altUnselected: AlternativePreview = {
    id: "alt-whatsapp",
    title: "UNSELECTED_WHATSAPP_OPTION",
    summary: "Should not appear in client export",
    proposal_label: "Illustrative proposal — not confirmed",
    provenance: "ai_suggested",
    is_functional: false,
    preview_kind: "messaging",
    blocks: [],
    undecided_details: [],
  };
  const altsResult: AlternativesResult = {
    element_id: "order",
    original_requirement: "Customers can order cakes",
    alternatives: [altSelected, altUnselected],
    comparison: [],
    source: "template",
    notice: null,
  };

  const targetProject: Project = {
    ...base,
    name: "Bakery <script>alert(1)</script>",
    brief: base.brief ? { ...base.brief, title: "Bakery <script>alert(1)</script>" } : null,
  };
  const basis = blueprintBasis(targetProject);
  let bp = createBlueprintState(generated, basis, "2026-01-01T00:00:00Z");
  bp = cacheAlternatives(bp, "order", altsResult);
  bp = selectProposal(bp, generated.elements[1], altSelected, "2026-01-01T00:01:00Z");
  bp = updateElementUserState(bp, generated.elements[1], {
    notes: "PRIVATE_USER_NOTE_DO_NOT_EXPORT",
    customQuestion: "Would a simple order form work for you?",
  });

  return { ...targetProject, blueprint: bp };
}

describe("client preview export & proposal inclusion", () => {
  it("filters out private notes, unselected AI options, and Phase 5 collisions", () => {
    const p = projectWithBlueprint();
    const data = buildClientPreviewData(p);

    expect(data.confirmed).toHaveLength(1);
    expect(data.unclear).toHaveLength(1);
    expect(data.missing).toHaveLength(1);
    expect(data.proposals).toHaveLength(1);
    expect(data.proposals[0].proposal.title).toBe("Website Order Form");
    expect(data.outdated).toBe(false);

    const html = generateStandalonePreviewHtml(p);
    expect(html).toContain("Website Order Form");
    expect(html).toContain("Proposed — awaiting client confirmation");
    expect(html).toContain("Would a simple order form work for you?");
    expect(html).not.toContain("PRIVATE_USER_NOTE_DO_NOT_EXPORT");
    expect(html).not.toContain("SECRET_INTERNAL_COLLISION_TEXT");
    expect(html).not.toContain("UNSELECTED_WHATSAPP_OPTION");
  });

  it("escapes HTML in user-generated content", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    const html = generateStandalonePreviewHtml(projectWithBlueprint());
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("detects outdated blueprint before export", () => {
    const p = projectWithBlueprint();
    const editedReview = reviewReducer(p.review, {
      type: "save",
      id: "order",
      edits: { classification: "confirmed", description: "Order by form", question: "" },
    });
    const data = buildClientPreviewData({ ...p, review: editedReview });
    expect(data.outdated).toBe(true);
  });

  it("appends selected proposals to client message while preserving manual edits", () => {
    const p = projectWithBlueprint();
    const proposals = selectedProposalsOf(p);
    const updated = appendProposalsToMessage("Hi! My custom intro.", proposals);

    expect(updated).toContain("Hi! My custom intro.");
    expect(updated).toContain("Website Order Form (Proposed — awaiting client confirmation)");
    expect(updated).toContain("Would a simple order form work for you?");
  });

  it("formats safe export filenames", () => {
    expect(previewFilename("Sweet Crust Bakery!")).toBe("sweet-crust-bakery-client-preview.html");
  });
});
