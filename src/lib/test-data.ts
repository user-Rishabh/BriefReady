/** Small, hand-written data for the automated tests. */

import { reviewBasis, createBrief } from "@/lib/brief";
import { startReview } from "@/lib/review";
import type { GeneratedBrief, GeneratedEntry, GeneratedQuestion } from "@/types/brief";
import type { ClassificationResult, ClassifiedItem } from "@/types/classification";
import type { ExtractionResult } from "@/types/extraction";
import type { Project } from "@/types/project";

export const MESSAGE = "Website with a home page. People should be able to order cakes. I'll send photos.";

function item(values: Partial<ClassifiedItem> & Pick<ClassifiedItem, "id" | "title" | "classification">): ClassifiedItem {
  const asks = values.classification !== "confirmed";
  return {
    description: values.title,
    category: "page",
    source_text: null,
    reason: "A reason.",
    confidence: "high",
    clarification_needed: asks,
    question: asks ? `About ${values.id}?` : null,
    options: [],
    needs_review: false,
    ...values,
  };
}

export const classification: ClassificationResult = {
  confirmed: [
    item({ id: "home", title: "Home page", classification: "confirmed", source_text: "home page" }),
    item({
      id: "photos",
      title: "Client sends photos",
      classification: "confirmed",
      category: "asset_responsibility",
      source_text: "I'll send photos",
    }),
  ],
  unclear: [
    item({
      id: "order",
      title: "Cake ordering",
      classification: "unclear",
      category: "payment_or_ordering",
      source_text: "order cakes",
    }),
  ],
  missing: [
    item({
      id: "text",
      title: "Who writes the text",
      description: "The client has not mentioned this.",
      classification: "missing",
      category: "content_responsibility",
    }),
  ],
  clarification_questions: [],
  validation_warnings: [],
  summary: { confirmed: 2, unclear: 1, missing: 1, needs_review: 0 },
};

const extraction: ExtractionResult = {
  project_overview: [],
  pages_and_components: [],
  functional_requirements: [],
  non_functional_requirements: [],
  project_constraints: [],
  deliverables: [],
  extraction_warnings: [],
};

function entry(values: Partial<GeneratedEntry> & Pick<GeneratedEntry, "id" | "section" | "text">): GeneratedEntry {
  return {
    category: "page",
    status: "confirmed",
    source_text: null,
    ai_classification: "confirmed",
    confirmed_by_user: false,
    reason: null,
    question: null,
    ...values,
  };
}

const question = (id: string, priority: GeneratedQuestion["priority"]): GeneratedQuestion => ({
  id: `question-${id}`,
  entry_id: id,
  question: `About ${id}?`,
  options: [],
  priority,
  priority_reason: "A reason.",
});

/** What the backend returns for the classification above. */
export function generated(): GeneratedBrief {
  return {
    title: "Bakery",
    entries: [
      entry({ id: "home", section: "scope", text: "Home page", source_text: "home page" }),
      entry({
        id: "photos",
        section: "client_responsibilities",
        text: "Client sends photos",
        source_text: "I'll send photos",
        category: "asset_responsibility",
      }),
      entry({
        id: "order",
        section: "unresolved",
        text: "Cake ordering",
        source_text: "order cakes",
        category: "payment_or_ordering",
        status: "to_be_confirmed",
        ai_classification: "unclear",
        reason: "A reason.",
        question: "About order?",
      }),
      entry({
        id: "text",
        section: "unresolved",
        text: "Who writes the text",
        category: "content_responsibility",
        status: "not_specified",
        ai_classification: "missing",
        reason: "A reason.",
        question: "About text?",
      }),
      entry({
        id: "text-responsibility",
        section: "undecided_responsibilities",
        text: "Who writes the text",
        category: "content_responsibility",
        status: "not_specified",
        ai_classification: "missing",
      }),
    ],
    deliverables: [{ id: "deliverable-home", entry_id: "home" }],
    waiting_deliverables: [{ entry_id: "order", text: "Cake ordering", reason: "A reason." }],
    questions: [question("order", "high"), question("date", "high"), question("text", "medium")],
    messages: { concise: "Short message", detailed: "Long message" },
  };
}

/** The same brief after the user moved cake ordering to Confirmed in the review. */
export function generatedWithOrderConfirmed(): GeneratedBrief {
  const base = generated();
  return {
    ...base,
    entries: base.entries.map((item) =>
      item.id === "order"
        ? { ...item, section: "scope", status: "confirmed", text: "Order by form", confirmed_by_user: true, reason: null, question: null }
        : item,
    ),
    deliverables: [...base.deliverables, { id: "deliverable-order", entry_id: "order" }],
    waiting_deliverables: [],
    questions: base.questions.filter(({ entry_id }) => entry_id !== "order"),
  };
}

export function project(id = "one"): Project & { brief: NonNullable<Project["brief"]> } {
  const review = startReview(classification);
  return {
    version: 1,
    id,
    name: "Bakery",
    createdAt: "2026-12-29T10:00:00.000Z",
    updatedAt: "2026-12-29T10:00:00.000Z",
    request: MESSAGE,
    extraction,
    classification,
    review,
    brief: createBrief(generated(), reviewBasis(review)),
  };
}
