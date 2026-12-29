import {
  addEntry,
  addLabQuestion,
  changeContent,
  changeWorkingState,
  editQuestion,
  isLabQuestion,
  labQuestionId,
  visibleQuestions,
} from "@/lib/brief";
import { currentValues } from "@/lib/review";
import type { Brief, BriefQuestion, BriefSection } from "@/types/brief";
import type { Decision, DecisionStatus, Finding, LabRun, LabSession, ResolutionKind, RunNumber } from "@/types/lab";
import type { Project } from "@/types/project";

export const RUN_NUMBERS: RunNumber[] = [1, 2, 3];
/** The full answers of older sessions are dropped to save space. Their comparison and notes always stay. */
const SESSIONS_WITH_ANSWERS = 3;

export const statuses: { key: DecisionStatus; label: string; help: string }[] = [
  { key: "disagree", label: "Disagree", help: "The readings mean different things." },
  { key: "partially_agree", label: "Partially agree", help: "Two readings mean the same. The third does not, or leaves it out." },
  { key: "same_guess", label: "Same guess, not confirmed", help: "All three readings assumed the same, but the client did not say it." },
  { key: "cannot_determine", label: "Cannot determine", help: "There is not enough to compare, or the match is uncertain." },
  { key: "agree", label: "Agree", help: "All three readings mean the same, and the client's words support it." },
];

export const resolutionLabels = { client_confirmed: "Client confirmed", my_decision: "My decision" } as const;

export function createSession(id: string, now: string): LabSession {
  return {
    id,
    startedAt: now,
    runs: RUN_NUMBERS.map((number) => ({ number, status: "pending", attempts: [], failure: null, result: null })),
    comparison: { status: "pending", failure: null, result: null },
    findings: {},
  };
}

/** Puts a new session in front. Nothing that has already worked is removed. */
export function addSession(project: Project, session: LabSession): Project {
  const lab = [session, ...(project.lab ?? [])].map((entry, index) =>
    index < SESSIONS_WITH_ANSWERS || !entry.comparison.result
      ? entry
      : {
          ...entry,
          runs: entry.runs.map((run) => ({ ...run, result: run.result && { ...run.result, items: [], warnings: [] } })),
        },
  );
  return { ...project, lab };
}

export function changeSession(project: Project, id: string, change: (session: LabSession) => LabSession): Project {
  if (!project.lab?.some((session) => session.id === id)) return project;
  return { ...project, lab: project.lab.map((session) => (session.id === id ? change(session) : session)) };
}

export function changeRun(session: LabSession, number: RunNumber, change: (run: LabRun) => LabRun): LabSession {
  return { ...session, runs: session.runs.map((run) => (run.number === number ? change(run) : run)) };
}

/** The newest session with a result. A later session that failed does not hide it. */
export const latestResult = (project: Project) => project.lab?.find((session) => session.comparison.result);

const NO_FINDING: Finding = { question: null, notes: "", asked: false, resolution: null };
export const findingOf = (session: LabSession, decisionId: string) => session.findings[decisionId] ?? NO_FINDING;

export function changeFinding(session: LabSession, decisionId: string, change: Partial<Finding>): LabSession {
  return {
    ...session,
    findings: { ...session.findings, [decisionId]: { ...findingOf(session, decisionId), ...change } },
  };
}

export const questionOf = (session: LabSession, decision: Decision) =>
  findingOf(session, decision.id).question ?? decision.question;

const decisionsOf = (session: LabSession) => session.comparison.result?.decisions ?? [];

export const isDifference = ({ status }: Decision) => status === "disagree" || status === "partially_agree";

export function isHandled(session: LabSession, { id }: Decision) {
  const { asked, resolution } = findingOf(session, id);
  return asked === true || resolution !== null;
}

/** Differences that the user has neither answered nor decided to ask about. */
export const openDifferences = (session: LabSession) =>
  decisionsOf(session).filter((decision) => isDifference(decision) && !isHandled(session, decision));

/** The questions of everything that has no answer yet, whether the user wants to ask them or not. */
export function labQuestionsAsText(session: LabSession) {
  const unanswered = decisionsOf(session).filter(
    ({ id, status }) => status !== "agree" && !findingOf(session, id).resolution,
  );
  const questions = new Set(unanswered.map((decision) => questionOf(session, decision)));
  return [...questions].map((question, index) => `${index + 1}. ${question}`).join("\n");
}

/** Which readings mean the same: equal numbers for equal meanings, null for a reading without one. */
export function meaningGroups({ positions }: Decision): (number | null)[] {
  let next = 0;
  const groups = new Map<RunNumber, number>();
  return positions.map(({ run_number, state, same_as }) => {
    if (state !== "decided") return null;
    const known = same_as.map((number) => groups.get(number)).find((group) => group !== undefined);
    const group = known ?? next++;
    groups.set(run_number, group);
    return group;
  });
}

/** The result in one short sentence. */
export function verdictOf(decision: Decision): string {
  const groups = meaningGroups(decision).filter((group) => group !== null);
  switch (decision.status) {
    case "disagree":
      return `${groups.length} readings, ${groups.length} different results`;
    case "partially_agree":
      return groups.length === 3 ? "2 readings match, 1 is different" : "2 readings match, 1 leaves it out";
    case "same_guess":
      return "3 readings made the same guess, but the client did not say it";
    case "agree":
      return "3 readings match, and the client's words support it";
    case "cannot_determine":
      return "This cannot be compared";
  }
}

const overlap = (a: string, b: string) => a.includes(b) || b.includes(a);

/**
 * What the Check step says about the same words. It is only looked up after the comparison, and only to warn the user
 * about points that are confirmed there although the runs do not support that.
 */
export function findConfirmedDoubts(project: Project, decision: Decision): string[] {
  if (decision.status === "agree" || decision.status === "cannot_determine") return [];
  return project.review
    .filter((item) => {
      const quote = item.original.source_text;
      return (
        !item.removed &&
        quote !== null &&
        currentValues(item).classification === "confirmed" &&
        decision.evidence.some((words) => overlap(words, quote))
      );
    })
    .map((item) => item.original.title);
}

const FUNCTIONS = ["feature", "user_action", "workflow", "behaviour", "project_type", "budget", "deadline", "page"];
const PEOPLE = ["client_responsibility", "developer_responsibility", "external_dependency", "unassigned_responsibility"];

export function toBriefQuestion(session: LabSession, decision: Decision): Pick<BriefQuestion, "id" | "question" | "priority" | "priority_reason"> {
  const id = labQuestionId(session.id, decision.id);
  const question = questionOf(session, decision);
  const from = "From the Interpretation Lab: separate readings of the message did not settle this.";
  return { id, question, priority: FUNCTIONS.includes(decision.category) ? "high" : "medium", priority_reason: from };
}

export const briefSections: { value: BriefSection; label: string }[] = [
  { value: "scope", label: "Scope" },
  { value: "client_responsibilities", label: "Client responsibilities" },
  { value: "developer_responsibilities", label: "Developer responsibilities" },
  { value: "constraints", label: "Limits" },
  { value: "overview", label: "Project overview" },
];

/** Where an answer probably belongs. The user can choose another place. */
export function suggestSection({ category }: Decision): BriefSection {
  if (category === "client_responsibility") return "client_responsibilities";
  if (PEOPLE.includes(category)) return "developer_responsibilities";
  if (["budget", "deadline", "design", "technology", "other_constraint"].includes(category)) return "constraints";
  if (["project_type", "objective", "audience", "outcome"].includes(category)) return "overview";
  return "scope";
}

// Handing the user's choices to the brief

const COMMON = new Set("a an and any are be been can could do does for from have how i in is it like of on or our please should the there to us want we what when where which who will with would you your".split(" "));

function keywords(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((word) => !COMMON.has(word)).map((word) => word.replace(/(?:ing|e?s|e)$/, "")));
}

/** True if two questions are probably about the same thing. */
export function asksTheSame(first: string, second: string) {
  const a = keywords(first);
  const b = keywords(second);
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared >= 2 && shared / Math.min(a.size, b.size) >= 0.6;
}

/** A question from the Check step that already covers a decision, so that the client is not asked twice. */
export function findCoveringQuestion(brief: Brief, session: LabSession, decision: Decision) {
  const entries = new Map(brief.entries.map((entry) => [entry.id, entry]));
  const text = questionOf(session, decision);
  return visibleQuestions(brief).find((item) => {
    if (isLabQuestion(item)) return item.id !== labQuestionId(session.id, decision.id) && asksTheSame(item.question, text);
    const quote = entries.get(item.entry_id)?.source_text;
    return (quote && decision.evidence.some((words) => overlap(words, quote))) || asksTheSame(item.question, text);
  });
}

function addQuestion(brief: Brief, session: LabSession, decision: Decision): Brief {
  const covering = findCoveringQuestion(brief, session, decision);
  if (!covering) return addLabQuestion(brief, toBriefQuestion(session, decision));
  // The user's own wording replaces the one that is already there.
  const own = findingOf(session, decision.id).question;
  return own !== null ? editQuestion(brief, covering.id, own) : brief;
}

/** Marks a question for the client. It joins the client questions now, or as soon as there is a brief. */
export function askClient(project: Project, sessionId: string, decision: Decision): Project {
  const next = changeSession(project, sessionId, (session) => changeFinding(session, decision.id, { asked: true }));
  return addAskedQuestions(next);
}

export function stopAsking(project: Project, sessionId: string, decision: Decision): Project {
  const next = changeSession(project, sessionId, (session) => changeFinding(session, decision.id, { asked: false }));
  const id = labQuestionId(sessionId, decision.id);
  return changeWorkingState(next, (brief) =>
    brief.questions.some((item) => item.id === id)
      ? { ...brief, questions: brief.questions.filter((item) => item.id !== id) }
      : brief,
  );
}

/** Changes no scope, so an approval stays. */
export function addAskedQuestions(project: Project): Project {
  return changeWorkingState(project, (brief) =>
    (project.lab ?? []).reduce(
      (current, session) =>
        decisionsOf(session)
          .filter(({ id }) => findingOf(session, id).asked && !findingOf(session, id).resolution)
          .reduce((latest, decision) => addQuestion(latest, session, decision), current),
      brief,
    ),
  );
}

export interface LabAnswer {
  sessionId: string;
  decision: Decision;
  kind: ResolutionKind;
  answer: string;
}

/** Answers that the user has written in the Lab and not yet put into the brief. */
export function waitingAnswers(project: Project): LabAnswer[] {
  return (project.lab ?? []).flatMap((session) =>
    decisionsOf(session).flatMap((decision) => {
      const { resolution } = findingOf(session, decision.id);
      return resolution && !resolution.inBrief
        ? [{ sessionId: session.id, decision, kind: resolution.kind, answer: resolution.answer }]
        : [];
    }),
  );
}

/** Only runs when the user asks for it. The brief loses its approval, as after any other change. */
export function addAnswersToBrief(project: Project, answers: LabAnswer[]): Project {
  return answers.reduce((current, { sessionId, decision, kind, answer }) => {
    const changed = changeContent(current, (brief) =>
      addEntry(brief, suggestSection(decision), answer, kind === "client_confirmed" ? "client" : "user"),
    );
    return changeSession(changed, sessionId, (session) => {
      const { resolution } = findingOf(session, decision.id);
      return changeFinding(session, decision.id, { resolution: resolution && { ...resolution, inBrief: true } });
    });
  }, project);
}
