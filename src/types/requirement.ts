export type RequirementStatus = "confirmed" | "unclear" | "missing";

/**
 * One point found in (or absent from) a client request.
 * Confirmed and unclear points quote the client. Missing points have nothing to quote.
 */
interface RequirementBase {
  id: string;
  title: string;
  explanation: string;
}

export interface QuotedRequirement extends RequirementBase {
  status: "confirmed" | "unclear";
  quote: string;
}

export interface MissingRequirement extends RequirementBase {
  status: "missing";
}

export type Requirement = QuotedRequirement | MissingRequirement;
