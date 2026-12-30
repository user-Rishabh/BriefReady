/** Mirrors backend/app/schemas/blueprint.py and visual_preview.py, plus browser-persisted user state. */

export type ProjectCategory =
  | "business_website"
  | "ecommerce_website"
  | "web_app"
  | "mobile_app"
  | "dashboard"
  | "other";

export type ElementStatus = "confirmed" | "unclear" | "missing" | "proposed";
export type Provenance = "client_confirmed" | "user_approved" | "user_proposed" | "ai_suggested";
export type ContainerKind = "page" | "screen" | "panel" | "overview_group";
export type ElementKind =
  | "navigation"
  | "section"
  | "feature"
  | "component"
  | "constraint"
  | "responsibility"
  | "placeholder";

export interface BlueprintCollision {
  decision_id: string;
  title: string;
  status: string;
  explanation: string;
  question: string;
  evidence: string[];
}

export interface BlueprintElement {
  id: string;
  title: string;
  description: string;
  category: string;
  status: ElementStatus;
  provenance: Provenance;
  source_text: string | null;
  reason: string | null;
  question: string | null;
  options: string[];
  container_id: string;
  kind: ElementKind;
  collision_ids: string[];
}

export interface BlueprintContainer {
  id: string;
  title: string;
  kind: ContainerKind;
  status: ElementStatus;
  provenance: Provenance;
  source_text: string | null;
  description: string;
  element_ids: string[];
  in_navigation: boolean;
}

export interface BlueprintSummary {
  confirmed_count: number;
  unclear_count: number;
  missing_count: number;
  collision_count: number;
  total_containers: number;
}

export interface GeneratedBlueprint {
  project_category: ProjectCategory;
  project_category_reason: string;
  title: string;
  containers: BlueprintContainer[];
  elements: BlueprintElement[];
  collisions: BlueprintCollision[];
  summary: BlueprintSummary;
  warnings: string[];
}

export type PreviewKind =
  | "form"
  | "messaging"
  | "checkout"
  | "auth"
  | "navigation"
  | "dashboard_panel"
  | "generic";

export interface PreviewField {
  label: string;
  value: string;
  field_type: "text" | "select" | "button" | "badge" | "list" | "note";
}

export interface PreviewBlock {
  heading: string;
  items: string[];
  fields: PreviewField[];
}

export interface AlternativePreview {
  id: string;
  title: string;
  summary: string;
  proposal_label: string;
  provenance: "ai_suggested" | "user_proposed";
  is_functional: false;
  preview_kind: PreviewKind;
  blocks: PreviewBlock[];
  undecided_details: string[];
}

export interface ComparisonRow {
  dimension: string;
  values: Record<string, string>;
}

export interface AlternativesResult {
  element_id: string;
  original_requirement: string;
  alternatives: AlternativePreview[];
  comparison: ComparisonRow[];
  source: "template" | "ai";
  notice: string | null;
}

export interface UserProposal {
  alternativeId: string;
  title: string;
  summary: string;
  status: "Proposed — awaiting client confirmation";
  provenance: "user_proposed";
  selectedAt: string;
}

export interface ElementUserState {
  elementTitleSnapshot?: string;
  notes: string;
  customQuestion: string;
  proposal: UserProposal | null;
  addedToMessageAt?: string;
}

export interface BlueprintState {
  version: number;
  basis: string;
  updatedAt: string;
  generated: GeneratedBlueprint;
  /** User proposals, notes, and custom questions keyed by element ID. Preserved across refreshes. */
  userStates: Record<string, ElementUserState>;
  /** Cached alternative previews keyed by element ID. */
  alternativesByElement: Record<string, AlternativesResult>;
}
