import { currentValues, type ReviewItem } from "@/lib/review";
import type {
  Brief,
  BriefDeliverable,
  BriefEntry,
  BriefMessage,
  BriefQuestion,
  BriefSection,
  GeneratedBrief,
  MessageInput,
  MessageLength,
  Priority,
  ReviewedItem,
} from "@/types/brief";
import type { Project } from "@/types/project";

export const RESPONSIBILITY_SECTIONS = [
  "client_responsibilities",
  "developer_responsibilities",
  "undecided_responsibilities",
] as const satisfies readonly BriefSection[];

/** The concise client message asks only the first questions. */
export const CONCISE_QUESTIONS = 5;

/** An open point can also be listed beside related information, under the same id with a suffix. */
const COPY_SUFFIX = /-(?:responsibility|constraint|overview)$/;
const baseId = (id: string) => id.replace(COPY_SUFFIX, "");
export const isCopy = (entry: BriefEntry) => entry.status !== "confirmed" && COPY_SUFFIX.test(entry.id);

// From the review to the brief

/** The latest reviewed points, with the user's changes. Removed suggestions are left out. */
export function toReviewedItems(review: ReviewItem[]): ReviewedItem[] {
  return review
    .filter((item) => !item.removed)
    .map((item) => {
      const { original, edits } = item;
      const { classification, description, question } = currentValues(item);
      const asks = classification !== "confirmed" && question !== "";
      return {
        id: original.id,
        title: original.title,
        description,
        category: original.category,
        classification,
        ai_classification: original.classification,
        source_text: classification === "missing" ? null : original.source_text,
        reason:
          classification === original.classification
            ? original.reason
            : `You moved this from ${original.classification} to ${classification}.`,
        question: asks ? question : null,
        options: asks && question === original.question ? original.options : [],
        edited_by_user: edits !== null,
      };
    });
}

export function reviewBasis(review: ReviewItem[]) {
  return JSON.stringify(toReviewedItems(review));
}

/** True when the review has changed since the brief was made. */
export function isOutdated(project: Project) {
  return project.brief !== null && project.brief.basis !== reviewBasis(project.review);
}

export function createBrief(generated: GeneratedBrief, basis: string): Brief {
  const brief: Omit<Brief, "messages"> = {
    generated,
    basis,
    title: generated.title,
    notes: "",
    entries: generated.entries.map((entry) => ({
      ...entry,
      generated: { text: entry.text, section: entry.section },
      removed: false,
    })),
    deliverables: generated.deliverables.map((item) => ({ ...item, text: null, done: false, removed: false })),
    questions: generated.questions.map((item) => ({ ...item, generated: item.question, removed: false })),
    approval: null,
    approvalRemoved: false,
  };
  const message = (length: MessageLength): BriefMessage => ({
    text: generated.messages[length],
    generated: generated.messages[length],
    source: "standard",
    basis: messageBasis(brief, length),
  });
  return { ...brief, messages: { concise: message("concise"), detailed: message("detailed") } };
}

// What the user has changed

export const isEntryEdited = (entry: BriefEntry) =>
  entry.generated === null ||
  entry.text !== entry.generated.text ||
  entry.section !== entry.generated.section;
const isDeliverableEdited = (item: BriefDeliverable) => item.text !== null || item.removed;
export const isQuestionEdited = (item: BriefQuestion) => item.question !== item.generated;
export const isMessageEdited = (message: BriefMessage) => message.text !== message.generated;

function isReordered(brief: Brief) {
  const order = brief.generated.questions.map(({ id }) => id).join();
  return brief.questions.map(({ id }) => id).join() !== order;
}

export function hasBriefEdits(brief: Brief) {
  return (
    brief.title !== brief.generated.title ||
    brief.notes !== "" ||
    brief.entries.some((entry) => isEntryEdited(entry) || entry.removed) ||
    brief.deliverables.some(isDeliverableEdited) ||
    brief.questions.some((item) => isQuestionEdited(item) || item.removed) ||
    isReordered(brief) ||
    isMessageEdited(brief.messages.concise) ||
    isMessageEdited(brief.messages.detailed)
  );
}

export function hasProjectEdits(project: Project) {
  // A project with Lab results is never replaced by a new analysis.
  if (project.lab?.length) return true;
  return project.brief !== null || project.review.some((item) => item.edits || item.checked || item.removed);
}

// Updating a brief without losing the user's work

const priorityOrder: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Puts the user's changes on top of a newly generated brief. */
export function mergeBrief(old: Brief, generated: GeneratedBrief, basis: string): Brief {
  const fresh = createBrief(generated, basis);
  const oldEntries = new Map(old.entries.map((entry) => [entry.id, entry]));
  const oldDeliverables = new Map(old.deliverables.map((item) => [item.id, item]));
  const oldQuestions = new Map(old.questions.map((item) => [item.id, item]));
  const oldOrder = new Map(old.questions.map(({ id }, index) => [id, index]));

  const entries = fresh.entries.map((entry) => {
    const previous = oldEntries.get(entry.id);
    if (!previous?.generated) return entry;
    const moved =
      previous.section !== previous.generated.section &&
      entry.status === "confirmed" &&
      isResponsibility(entry.section);
    return {
      ...entry,
      text: previous.text !== previous.generated.text ? previous.text : entry.text,
      section: moved ? previous.section : entry.section,
      // A point the client left unclear must stay visible, even if it was removed while confirmed.
      removed: previous.removed && entry.status !== "to_be_confirmed",
    };
  });
  const added = old.entries.filter((entry) => entry.generated === null);
  const addedIds = new Set(added.map(({ id }) => id));

  const keepMessage = (length: MessageLength) =>
    isMessageEdited(old.messages[length]) ? old.messages[length] : fresh.messages[length];

  return {
    ...fresh,
    title: old.title !== old.generated.title ? old.title : fresh.title,
    notes: old.notes,
    entries: [...entries, ...added],
    deliverables: [
      ...fresh.deliverables.map((item) => ({ ...item, ...pickDeliverable(oldDeliverables.get(item.id)) })),
      ...old.deliverables.filter(({ entry_id }) => addedIds.has(entry_id)),
    ],
    questions: [...fresh.questions, ...old.questions.filter(isLabQuestion)]
      .map((item) => {
        const previous = oldQuestions.get(item.id);
        if (!previous || isLabQuestion(item)) return item;
        return isQuestionEdited(previous)
          ? { ...item, question: previous.question, options: previous.options, removed: previous.removed }
          : { ...item, removed: previous.removed };
      })
      .sort(
        (a, b) =>
          priorityOrder[a.priority] - priorityOrder[b.priority] ||
          (oldOrder.get(a.id) ?? Infinity) - (oldOrder.get(b.id) ?? Infinity) ||
          0,
      ),
    messages: { concise: keepMessage("concise"), detailed: keepMessage("detailed") },
    copied: old.copied,
    approval: null,
    approvalRemoved: old.approvalRemoved || old.approval !== null,
  };
}

function pickDeliverable(item: BriefDeliverable | undefined) {
  return item ? { text: item.text, done: item.done, removed: item.removed } : {};
}

/** Changes of the user that an update cannot simply keep. Shown before the update is applied. */
export function findUpdateConflicts(old: Brief, generated: GeneratedBrief) {
  const next = new Map(generated.entries.map((entry) => [entry.id, entry]));
  const dropped: string[] = [];
  const competing: string[] = [];

  for (const entry of old.entries) {
    if (!entry.generated || !isEntryEdited(entry)) continue;
    const replacement = next.get(entry.id);
    if (!replacement) dropped.push(entry.text);
    else if (replacement.text !== entry.generated.text) competing.push(entry.text);
  }
  const kept = new Set(generated.deliverables.map(({ id }) => id));
  for (const item of old.deliverables) {
    const entry = old.entries.find(({ id }) => id === item.entry_id);
    if (item.text !== null && entry?.generated && !kept.has(item.id)) dropped.push(item.text);
  }
  const nextQuestions = new Map(generated.questions.map((item) => [item.id, item]));
  for (const item of old.questions) {
    if (!isQuestionEdited(item)) continue;
    const replacement = nextQuestions.get(item.id);
    if (!replacement) dropped.push(item.question);
    else if (replacement.question !== item.generated) competing.push(item.question);
  }
  return { dropped, competing };
}

/** Starts again from the generated version, but remembers which work was ticked off. */
export function replaceBrief(old: Brief, generated: GeneratedBrief, basis: string): Brief {
  const done = new Set(old.deliverables.filter((item) => item.done).map(({ id }) => id));
  const fresh = createBrief(generated, basis);
  return {
    ...fresh,
    deliverables: fresh.deliverables.map((item) => ({ ...item, done: done.has(item.id) })),
    copied: old.copied,
    approvalRemoved: old.approvalRemoved || old.approval !== null,
  };
}

// Editing

/** Applies a change to the agreed content. Any such change undoes the approval. */
export function changeContent(project: Project, change: (brief: Brief) => Brief): Project {
  if (!project.brief) return project;
  const next = change(project.brief);
  if (next === project.brief) return project;
  return {
    ...project,
    brief: {
      ...next,
      approval: null,
      approvalRemoved: next.approvalRemoved || project.brief.approval !== null,
    },
  };
}

/** Applies a change that is not part of what was approved, such as a tick or the client message. */
export function changeWorkingState(project: Project, change: (brief: Brief) => Brief): Project {
  return project.brief ? { ...project, brief: change(project.brief) } : project;
}

/** Changes the review. If this affects the brief, its approval no longer holds. */
export function changeReview(project: Project, review: ReviewItem[]): Project {
  const next = { ...project, review };
  return project.brief && isOutdated(next) && project.brief.approval
    ? { ...next, brief: { ...project.brief, approval: null, approvalRemoved: true } }
    : next;
}

export const isResponsibility = (section: BriefSection) =>
  (RESPONSIBILITY_SECTIONS as readonly BriefSection[]).includes(section);

export function editEntry(brief: Brief, id: string, text: string, section?: BriefSection): Brief {
  return {
    ...brief,
    entries: brief.entries.map((entry) =>
      // A copy of an open point always shows the same words.
      isCopy(entry) && baseId(entry.id) === id
        ? { ...entry, text }
        : entry.id === id
        ? {
            ...entry,
            text,
            // Only an agreed responsibility can change sides.
            section:
              section && entry.status === "confirmed" && isResponsibility(entry.section) && isResponsibility(section)
                ? section
                : entry.section,
          }
        : entry,
    ),
  };
}

export function undoEntry(brief: Brief, id: string): Brief {
  return {
    ...brief,
    entries: brief.entries.map((entry) =>
      entry.generated && (entry.id === id || (isCopy(entry) && baseId(entry.id) === id))
        ? { ...entry, ...entry.generated }
        : entry,
    ),
  };
}

/** Unclear points cannot be removed, because the client did ask for them. */
export const canRemove = (entry: BriefEntry) => entry.status !== "to_be_confirmed";

export function setEntryRemoved(brief: Brief, id: string, removed: boolean): Brief {
  const target = brief.entries.find((entry) => entry.id === id);
  if (!target || (removed && !canRemove(target))) return brief;
  if (removed && target.generated === null) {
    return {
      ...brief,
      entries: brief.entries.filter((entry) => entry.id !== id),
      deliverables: brief.deliverables.filter((item) => item.entry_id !== id),
    };
  }
  const same = (entryId: string) =>
    entryId === id || (target.status !== "confirmed" && baseId(entryId) === baseId(id));
  return {
    ...brief,
    entries: brief.entries.map((entry) => (same(entry.id) ? { ...entry, removed } : entry)),
  };
}

/** Adds something the user has agreed with the client. Work in the scope also joins the checklist. */
export function addEntry(
  brief: Brief,
  section: BriefSection,
  text: string,
  decidedBy?: BriefEntry["decided_by"],
): Brief {
  const id = `added-${crypto.randomUUID()}`;
  const entry: BriefEntry = {
    id,
    section,
    category: "added_by_user",
    text,
    status: "confirmed",
    source_text: null,
    ai_classification: null,
    confirmed_by_user: true,
    reason: null,
    question: null,
    generated: null,
    removed: false,
    ...(decidedBy && { decided_by: decidedBy }),
  };
  return {
    ...brief,
    entries: [...brief.entries, entry],
    deliverables:
      section === "scope"
        ? [...brief.deliverables, { id: `deliverable-${id}`, entry_id: id, text: null, done: false, removed: false }]
        : brief.deliverables,
  };
}

export function hasSectionEdits(brief: Brief, sections: readonly BriefSection[]) {
  return brief.entries.some(
    (entry) =>
      (isEntryEdited(entry) || entry.removed) &&
      (sections.includes(entry.section) || (entry.generated !== null && sections.includes(entry.generated.section))),
  );
}

/** Returns some sections to their generated version and leaves the others alone. */
export function resetSections(brief: Brief, sections: readonly BriefSection[]): Brief {
  const inSections = (entry: BriefEntry) =>
    sections.includes(entry.section) || (entry.generated !== null && sections.includes(entry.generated.section));
  const dropped = new Set(
    brief.entries.filter((entry) => entry.generated === null && inSections(entry)).map(({ id }) => id),
  );
  return {
    ...brief,
    entries: brief.entries
      .filter(({ id }) => !dropped.has(id))
      .map((entry) => (entry.generated && inSections(entry) ? { ...entry, ...entry.generated, removed: false } : entry)),
    deliverables: brief.deliverables.filter(({ entry_id }) => !dropped.has(entry_id)),
  };
}

export function editDeliverable(brief: Brief, id: string, text: string): Brief {
  return {
    ...brief,
    deliverables: brief.deliverables.map((item) => {
      if (item.id !== id) return item;
      const entry = brief.entries.find((candidate) => candidate.id === item.entry_id);
      return { ...item, text: text === entry?.text ? null : text };
    }),
  };
}

export function setDeliverableRemoved(brief: Brief, id: string, removed: boolean): Brief {
  return {
    ...brief,
    deliverables: brief.deliverables.map((item) => (item.id === id ? { ...item, removed } : item)),
  };
}

export function toggleDeliverable(brief: Brief, id: string): Brief {
  return {
    ...brief,
    deliverables: brief.deliverables.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
  };
}

export function editQuestion(brief: Brief, id: string, question: string): Brief {
  const original = brief.generated.questions.find((item) => item.id === id);
  return {
    ...brief,
    questions: brief.questions.map((item) =>
      item.id === id
        ? { ...item, question, options: question === item.generated ? (original?.options ?? []) : [] }
        : item,
    ),
  };
}

const LAB_QUESTION = "lab-";
export const isLabQuestion = ({ id }: BriefQuestion) => id.startsWith(LAB_QUESTION);
export const labQuestionId = (sessionId: string, decisionId: string) => `${LAB_QUESTION}${sessionId}-${decisionId}`;

/** Adds a question from the Interpretation Lab to the questions for the client. It changes no scope. */
export function addLabQuestion(brief: Brief, item: Pick<BriefQuestion, "id" | "question" | "priority" | "priority_reason">) {
  if (brief.questions.some(({ id }) => id === item.id)) return brief;
  const added: BriefQuestion = { ...item, entry_id: item.id, options: [], generated: item.question, removed: false };
  const later = brief.questions.findIndex(({ priority }) => priorityOrder[priority] > priorityOrder[item.priority]);
  return { ...brief, questions: brief.questions.toSpliced(later < 0 ? brief.questions.length : later, 0, added) };
}

export function setQuestionRemoved(brief: Brief, id: string, removed: boolean): Brief {
  return { ...brief, questions: brief.questions.map((item) => (item.id === id ? { ...item, removed } : item)) };
}

/** Swaps a question with its neighbour of the same priority. */
export function moveQuestion(brief: Brief, id: string, step: -1 | 1): Brief {
  const questions = [...brief.questions];
  const from = questions.findIndex((item) => item.id === id);
  let to = from + step;
  while (questions[to] && (questions[to].removed || questions[to].priority !== questions[from].priority)) to += step;
  if (!questions[from] || !questions[to]) return brief;
  [questions[from], questions[to]] = [questions[to], questions[from]];
  return { ...brief, questions };
}

export function markChecked(brief: Brief): Brief {
  return { ...brief, checkedAt: new Date().toISOString() };
}

export function markCopied(brief: Brief, length: MessageLength): Brief {
  return { ...brief, copied: { at: new Date().toISOString(), length, basis: messageBasis(brief, length) } };
}

export function approve(project: Project): Project {
  if (!project.brief || isOutdated(project)) return project;
  const open = summarise(project.brief).open;
  return {
    ...project,
    brief: { ...project.brief, approval: { at: new Date().toISOString(), open }, approvalRemoved: false },
  };
}

export function withdrawApproval(project: Project): Project {
  return changeWorkingState(project, (brief) => ({ ...brief, approval: null, approvalRemoved: false }));
}

// Reading

/** The questions an entry leads to disappear with it. */
export function visibleQuestions(brief: Brief) {
  const removed = new Set(brief.entries.filter((entry) => entry.removed).map(({ id }) => id));
  return brief.questions.filter((item) => !item.removed && !removed.has(item.entry_id));
}

/** Checklist items whose confirmed entry is still part of the brief. */
export function visibleDeliverables(brief: Brief) {
  const entries = new Map(
    brief.entries
      .filter((entry) => !entry.removed && entry.section === "scope" && entry.status === "confirmed")
      .map((entry) => [entry.id, entry]),
  );
  return brief.deliverables.flatMap((item) => {
    const entry = entries.get(item.entry_id);
    return entry ? [{ ...item, entry, label: item.text ?? entry.text }] : [];
  });
}

export function waitingDeliverables(brief: Brief) {
  const waiting = new Set(brief.generated.waiting_deliverables.map(({ entry_id }) => entry_id));
  return brief.entries.filter((entry) => waiting.has(entry.id) && !entry.removed && entry.section === "unresolved");
}

export function summarise(brief: Brief) {
  const visible = brief.entries.filter((entry) => !entry.removed);
  const unresolved = visible.filter((entry) => entry.section === "unresolved");
  return {
    included: visible.filter((entry) => entry.status === "confirmed" && entry.section !== "exclusions"),
    toBeConfirmed: unresolved.filter((entry) => entry.status === "to_be_confirmed"),
    notSpecified: unresolved.filter((entry) => entry.status === "not_specified"),
    open: unresolved.length,
  };
}

export function describeStatus(project: Project & { brief: Brief }) {
  const { approval } = project.brief;
  const { open } = summarise(project.brief);
  const final = approval !== null && open === 0 && !isOutdated(project);
  return { approved: approval !== null, open, label: final ? "Approved brief" : "Preliminary brief", final };
}

/** Points that the client has not agreed to. They should do so in writing. */
export function needsClientApproval(brief: Brief) {
  return brief.entries.filter(
    (entry) => !entry.removed && entry.confirmed_by_user && entry.decided_by !== "client",
  );
}

type MessageSource = Pick<Brief, "entries" | "questions">;

/**
 * What the client message may mention: agreed points and open questions, as they stand now. The user's own decisions
 * are left out, because the message would present them as something the client has said.
 */
export function messageInput(brief: MessageSource): MessageInput {
  const removed = new Set(brief.entries.filter((entry) => entry.removed).map(({ id }) => id));
  return {
    understood: brief.entries
      .filter((entry) => !entry.removed && entry.status === "confirmed" && entry.section !== "overview" && entry.decided_by !== "user")
      .map(({ text }) => text),
    questions: brief.questions
      .filter((item) => !item.removed && !removed.has(item.entry_id))
      .map(({ question, options }) => ({ question, options })),
  };
}

export function messageBasis(brief: MessageSource, length: MessageLength) {
  const { understood, questions } = messageInput(brief);
  return JSON.stringify([understood, length === "concise" ? questions.slice(0, CONCISE_QUESTIONS) : questions]);
}

export function projectType(project: Project) {
  return project.extraction.project_overview.find(({ category }) => category === "project_type")?.requirement;
}

export function projectTitle(project: Project) {
  return project.brief?.title.trim() || project.name.trim() || projectType(project) || "Untitled project";
}

/** The project and its brief share one name. */
export function renameProject(project: Project, name: string): Project {
  return changeContent({ ...project, name }, (brief) => ({ ...brief, title: name }));
}
