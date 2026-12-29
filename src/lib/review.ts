import type { ClassificationResult, ClassifiedItem } from "@/types/classification";
import type { RequirementStatus } from "@/types/requirement";

/** The parts of an item that a person may change. The client's words are not among them. */
export interface ItemEdits {
  classification: RequirementStatus;
  description: string;
  question: string;
}

export interface ReviewItem {
  /** The item exactly as the backend returned it. */
  original: ClassifiedItem;
  /** Set once a person has changed the item. */
  edits: ItemEdits | null;
  /** Set when a person has looked at the item. */
  checked: boolean;
  removed: boolean;
}

export type ReviewAction =
  | { type: "save"; id: string; edits: ItemEdits }
  | { type: "undo"; id: string }
  | { type: "check"; id: string }
  | { type: "remove"; id: string }
  | { type: "restore"; id: string };

export function startReview(result: ClassificationResult): ReviewItem[] {
  return [...result.confirmed, ...result.unclear, ...result.missing].map((original) => ({
    original,
    edits: null,
    checked: false,
    removed: false,
  }));
}

export function currentValues({ original, edits }: ReviewItem): ItemEdits {
  return (
    edits ?? {
      classification: original.classification,
      description: original.description,
      question: original.question ?? "",
    }
  );
}

/** True once a person has looked at the item or changed it. */
export const isReviewed = (item: ReviewItem) => item.checked || item.edits !== null;

function isUnchanged(original: ClassifiedItem, edits: ItemEdits) {
  return (
    edits.classification === original.classification &&
    edits.description === original.description &&
    edits.question === (original.question ?? "")
  );
}

export function reviewReducer(items: ReviewItem[], action: ReviewAction): ReviewItem[] {
  return items.map((item) => {
    if (item.original.id !== action.id) return item;

    switch (action.type) {
      case "save":
        return { ...item, edits: isUnchanged(item.original, action.edits) ? null : action.edits };
      case "undo":
        return { ...item, edits: null, checked: false };
      case "check":
        return { ...item, checked: true };
      case "remove":
        // Only suggestions can be removed. A point the client wrote always stays visible.
        return item.original.classification === "missing" ? { ...item, removed: true } : item;
      case "restore":
        return { ...item, removed: false };
    }
  });
}
