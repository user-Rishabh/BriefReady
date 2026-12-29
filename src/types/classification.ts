/** Mirrors backend/app/schemas/classification.py */

import type { RequirementStatus } from "@/types/requirement";

export type Confidence = "high" | "medium" | "low";

export interface ClassifiedItem {
  id: string;
  title: string;
  description: string;
  category: string;
  classification: RequirementStatus;
  /** An exact part of the client's message. Null for missing items. */
  source_text: string | null;
  reason: string;
  confidence: Confidence;
  clarification_needed: boolean;
  question: string | null;
  options: string[];
  /** True when the backend's rules did not accept the AI's answer. */
  needs_review: boolean;
}

export interface ClassificationResult {
  confirmed: ClassifiedItem[];
  unclear: ClassifiedItem[];
  missing: ClassifiedItem[];
  clarification_questions: { item_id: string; question: string; options: string[] }[];
  validation_warnings: { code: string; message: string }[];
  summary: { confirmed: number; unclear: number; missing: number; needs_review: number };
}
