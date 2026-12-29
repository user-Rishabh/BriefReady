import {
  describeStatus,
  isCopy,
  needsClientApproval,
  projectTitle,
  summarise,
  visibleDeliverables,
  visibleQuestions,
  waitingDeliverables,
} from "@/lib/brief";
import { formatCategory } from "@/lib/format";
import type { Brief, BriefEntry, BriefSection } from "@/types/brief";
import type { Project } from "@/types/project";

export const COMMITMENT_WARNING =
  "Items under “To Be Confirmed” and “Not Yet Specified” are not final project commitments.";

export const statusLabels = {
  confirmed: "Confirmed",
  to_be_confirmed: "To be confirmed",
  not_specified: "Not yet specified",
} as const;

type ProjectWithBrief = Project & { brief: Brief };

function line(entry: BriefEntry) {
  const label = entry.category === "added_by_user" ? "" : `${formatCategory(entry.category)}: `;
  const proof = entry.source_text ? ` (client wrote: “${entry.source_text}”)` : "";
  const note = entry.status === "confirmed" ? (entry.confirmed_by_user ? " [confirmed by us]" : "") : ` [${statusLabels[entry.status]}]`;
  return `- ${label}${entry.text}${note}${proof}`;
}

export function finalNotes(project: ProjectWithBrief): string[] {
  const { open } = summarise(project.brief);
  const own = needsClientApproval(project.brief);
  const notes = ["This brief lists what the client's message says. It is not a contract."];
  if (open > 0) {
    notes.push(`${open} ${open === 1 ? "decision is" : "decisions are"} still open. Price and dates may change with the answers.`);
  }
  if (own.length > 0) {
    notes.push(`Ask the client to approve in writing, because their message does not say it: ${own.map(({ text }) => text).join("; ")}.`);
  }
  return notes;
}

export function briefAsText(project: ProjectWithBrief) {
  const { brief } = project;
  const { label } = describeStatus(project);
  const block = (title: string, sections: BriefSection[]) => {
    const lines = brief.entries
      .filter((entry) => !entry.removed && !isCopy(entry) && sections.includes(entry.section))
      .map(line);
    return lines.length > 0 ? `${title}\n${lines.join("\n")}` : "";
  };
  const undecided = brief.entries.filter(
    (entry) => !entry.removed && entry.section === "undecided_responsibilities",
  );
  const unresolved = brief.entries.filter((entry) => !entry.removed && entry.section === "unresolved");

  return [
    `${projectTitle(project)}\n${label}`,
    block("PROJECT OVERVIEW", ["overview"]),
    block("CONFIRMED SCOPE", ["scope"]),
    block("NOT INCLUDED", ["exclusions"]),
    block("PROJECT CONSTRAINTS", ["constraints"]),
    block("CLIENT RESPONSIBILITIES", ["client_responsibilities"]),
    block("DEVELOPER RESPONSIBILITIES", ["developer_responsibilities"]),
    undecided.length > 0 ? `RESPONSIBILITIES NOT YET DECIDED\n${undecided.map(line).join("\n")}` : "",
    unresolved.length > 0
      ? `UNRESOLVED\n${unresolved
          .map((entry) => `${line(entry)}\n  Why: ${entry.reason}${entry.question ? `\n  Ask: ${entry.question}` : ""}`)
          .join("\n")}\n\n${COMMITMENT_WARNING}`
      : "",
    `FINAL NOTES\n${finalNotes(project).map((note) => `- ${note}`).join("\n")}${brief.notes.trim() ? `\n\n${brief.notes.trim()}` : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function checklistAsText(brief: Brief) {
  const items = visibleDeliverables(brief).filter((item) => !item.removed);
  const waiting = waitingDeliverables(brief);
  return [
    `CONFIRMED DELIVERABLES\n${items.map((item) => `[${item.done ? "x" : " "}] ${item.label}`).join("\n") || "None yet"}`,
    waiting.length > 0
      ? `WAITING FOR AN ANSWER (not agreed)\n${waiting.map((entry) => `- ${entry.text}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function questionsAsText(brief: Brief) {
  return visibleQuestions(brief)
    .map(({ question, options }, index) =>
      [`${index + 1}. ${question}`, ...options.map((option) => `   - ${option}`)].join("\n"),
    )
    .join("\n");
}
