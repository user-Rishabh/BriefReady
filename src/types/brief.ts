/** Mirrors backend/app/schemas/brief.py, deliverables.py and communication.py */

import type { RequirementStatus } from "@/types/requirement";

export type BriefSection =
  | "overview"
  | "scope"
  | "exclusions"
  | "constraints"
  | "client_responsibilities"
  | "developer_responsibilities"
  | "undecided_responsibilities"
  | "unresolved";

export type EntryStatus = "confirmed" | "to_be_confirmed" | "not_specified";
export type Priority = "high" | "medium" | "low";
export type MessageLength = "concise" | "detailed";

export interface GeneratedEntry {
  id: string;
  section: BriefSection;
  category: string;
  text: string;
  status: EntryStatus;
  source_text: string | null;
  ai_classification: RequirementStatus;
  confirmed_by_user: boolean;
  reason: string | null;
  question: string | null;
}

export interface GeneratedQuestion {
  id: string;
  entry_id: string;
  question: string;
  options: string[];
  priority: Priority;
  priority_reason: string;
}

export interface GeneratedBrief {
  title: string;
  entries: GeneratedEntry[];
  deliverables: { id: string; entry_id: string }[];
  waiting_deliverables: { entry_id: string; text: string; reason: string }[];
  questions: GeneratedQuestion[];
  messages: Record<MessageLength, string>;
}

/** The current reviewed state of one point, sent to the backend to build the brief. */
export interface ReviewedItem {
  id: string;
  title: string;
  description: string;
  category: string;
  classification: RequirementStatus;
  ai_classification: RequirementStatus;
  source_text: string | null;
  reason: string;
  question: string | null;
  options: string[];
  edited_by_user: boolean;
}

export interface MessageInput {
  understood: string[];
  questions: { question: string; options: string[] }[];
}

export interface MessageResult {
  message: string;
  source: "standard" | "ai";
  notice: string | null;
}

/** One line of the brief. `generated` keeps the first version, and is null for lines the user added. */
export interface BriefEntry extends Omit<GeneratedEntry, "ai_classification"> {
  ai_classification: RequirementStatus | null;
  generated: { text: string; section: BriefSection } | null;
  /** Set for lines from the Interpretation Lab. "user" means that the client has not agreed to it. */
  decided_by?: "client" | "user";
  removed: boolean;
}

/** The wording follows the brief entry unless the user writes a different one here. */
export interface BriefDeliverable {
  id: string;
  entry_id: string;
  text: string | null;
  done: boolean;
  removed: boolean;
}

export interface BriefQuestion extends GeneratedQuestion {
  generated: string;
  removed: boolean;
}

export interface BriefMessage {
  text: string;
  generated: string;
  source: "standard" | "ai";
  /** What the message was made from, to notice when it is out of date. */
  basis: string;
}

export interface Brief {
  generated: GeneratedBrief;
  /** The reviewed points that the brief was made from. */
  basis: string;
  title: string;
  notes: string;
  entries: BriefEntry[];
  deliverables: BriefDeliverable[];
  questions: BriefQuestion[];
  messages: Record<MessageLength, BriefMessage>;
  approval: { at: string; open: number } | null;
  /** Set when the user has read the brief and moved on. A new or updated brief has to be read again. */
  checkedAt?: string;
  /** The client message that was last copied, and what it was made from. */
  copied?: { at: string; length: MessageLength; basis: string };
  /** True after a change has undone an approval, until the next approval. */
  approvalRemoved: boolean;
}
