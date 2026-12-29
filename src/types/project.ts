import type { ReviewItem } from "@/lib/review";
import type { Brief } from "@/types/brief";
import type { ClassificationResult } from "@/types/classification";
import type { ExtractionResult } from "@/types/extraction";

/** Everything about one project. It is stored under a single key, so deleting the key deletes it all. */
export interface Project {
  version: 1;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** The client's message, exactly as it was analysed. It never changes. */
  readonly request: string;
  extraction: ExtractionResult;
  classification: ClassificationResult;
  review: ReviewItem[];
  brief: Brief | null;
}
