import type { ReviewItem } from "@/lib/review";
import type { BlueprintState } from "@/types/blueprint";
import type { Brief } from "@/types/brief";
import type { ClassificationResult } from "@/types/classification";
import type { ExtractionResult } from "@/types/extraction";
import type { LabSession } from "@/types/lab";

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
  /** Set when the user has gone on from the Check step to the Interpretation Lab. */
  checkedAt?: string;
  /** The Interpretation Lab, newest first. Left out until it is first used. */
  lab?: LabSession[];
  /** Phase 6 Visual Blueprint & proposal selections. Optional for backward compatibility. */
  blueprint?: BlueprintState | null;
}
