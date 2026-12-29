import { writeClientMessage } from "@/lib/analysis-api";
import { changeWorkingState, isMessageEdited, messageBasis, messageInput } from "@/lib/brief";
import { readProject, updateProject } from "@/lib/project-store";
import type { MessageLength } from "@/types/brief";

const LENGTHS: MessageLength[] = ["concise", "detailed"];

/**
 * Brings the standard client messages up to date after a change from the Interpretation Lab. No AI is used. Messages
 * the user has edited or had reworded stay as they are, and the Send step says that they are out of date.
 */
export async function refreshMessages(projectId: string) {
  await Promise.all(
    LENGTHS.map(async (length) => {
      const brief = readProject(projectId)?.brief;
      if (!brief) return;
      const message = brief.messages[length];
      const basis = messageBasis(brief, length);
      if (message.basis === basis || isMessageEdited(message) || message.source === "ai") return;
      try {
        const result = await writeClientMessage(messageInput(brief), length, false, new AbortController().signal);
        updateProject(projectId, (project) =>
          changeWorkingState(project, (latest) =>
            latest.messages[length].text === message.text && messageBasis(latest, length) === basis
              ? {
                  ...latest,
                  messages: {
                    ...latest.messages,
                    [length]: { text: result.message, generated: result.message, source: result.source, basis },
                  },
                }
              : latest,
          ),
        );
      } catch {
        // The Send step shows that the message is out of date and offers to update it.
      }
    }),
  );
}
