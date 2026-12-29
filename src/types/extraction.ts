/** Mirrors backend/app/schemas/requirements.py */

export type ExtractionType = "explicit" | "interpreted";

export interface ExtractedItem {
  id: string;
  requirement: string;
  category: string;
  /** An exact part of the client's message. */
  source_text: string;
  extraction_type: ExtractionType;
  notes: string | null;
}

export interface ExtractionWarning {
  code: string;
  message: string;
}

export const extractionSections = [
  { key: "project_overview", title: "Project Overview" },
  { key: "pages_and_components", title: "Pages and Components" },
  { key: "functional_requirements", title: "Functional Requirements" },
  { key: "non_functional_requirements", title: "Non-functional Requirements" },
  { key: "project_constraints", title: "Project Constraints" },
  { key: "deliverables", title: "Deliverables" },
] as const;

export type ExtractionSectionKey = (typeof extractionSections)[number]["key"];

export type ExtractionResult = Record<ExtractionSectionKey, ExtractedItem[]> & {
  extraction_warnings: ExtractionWarning[];
};
