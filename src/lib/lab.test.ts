import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnalysisApiError } from "@/lib/analysis-api";
import * as b from "@/lib/brief";
import { briefAsText } from "@/lib/brief-text";
import * as lab from "@/lib/lab";
import { continueLab, isWorkingOn, startLab, wasInterrupted } from "@/lib/lab-runner";
import { createProject, deleteProject, readProject, updateProject } from "@/lib/project-store";
import { generated, project } from "@/lib/test-data";
import type { ComparisonResult, Decision, InterpretationRun, LabSession, RunNumber } from "@/types/lab";
import type { Project } from "@/types/project";

const api = vi.hoisted(() => ({ run: vi.fn(), compare: vi.fn() }));
vi.mock("@/lib/analysis-api", async (original) => ({
  ...(await original<typeof import("@/lib/analysis-api")>()),
  runInterpretation: api.run,
  compareInterpretations: api.compare,
}));

const run = (number: RunNumber): InterpretationRun => ({
  run_id: `id-${number}`,
  run_number: number,
  started_at: "",
  finished_at: "",
  settings: {
    provider: "Google Gemini",
    model: "m",
    thinking_level: "low",
    temperature: "model default",
    prompt_version: "interpretation-1",
    instructions_hash: "i",
    schema_hash: "s",
    request_hash: "r",
  },
  output_hash: `o${number}`,
  items: [
    {
      id: `run-${number}-1`,
      title: "Ordering",
      description: "A form",
      category: "workflow",
      interpretation_type: "inferred",
      source_text: null,
      confidence: "low",
    },
  ],
  warnings: [],
});

const decision = (id: string, change: Partial<Decision> = {}): Decision => ({
  id,
  title: "Ordering",
  category: "workflow",
  status: "disagree",
  doubt: null,
  positions: [],
  explanation: "",
  why: "",
  evidence: ["order cakes"],
  question: "How should people order?",
  ...change,
});

const comparison = (decisions = [decision("decision-1")]): ComparisonResult => ({
  info: { provider: "Google Gemini", model: "m", prompt_version: "comparison-1", compared_at: "" },
  decisions,
  score: { agree: 0, same_guess: 0, partially_agree: 0, disagree: 1, cannot_determine: 0, comparable: 1, consistent: 0 },
  identical_runs: false,
});

function sessionWith(decisions: Decision[], id = "s1") {
  const session = lab.createSession(id, "2026-12-30T10:00:00.000Z");
  return { ...session, comparison: { status: "completed" as const, failure: null, result: comparison(decisions) } };
}

const withLab = (target: Project, ...decisions: Decision[]) => lab.addSession(target, sessionWith(decisions));

describe("lab data", () => {
  it("does not change anything else in the project", () => {
    const before = b.approve(project());
    const after = withLab(before, decision("decision-1"));
    const { lab: added, ...rest } = after;
    expect(added).toHaveLength(1);
    expect(rest).toEqual(before);
  });

  it("keeps earlier results when a later session fails", () => {
    const failed = lab.createSession("s2", "later");
    const target = lab.addSession(withLab(project(), decision("decision-1")), failed);
    expect(target.lab?.map(({ id }) => id)).toEqual(["s2", "s1"]);
    expect(lab.latestResult(target)?.id).toBe("s1");
  });

  it("keeps every comparison and note, but only the newest full answers", () => {
    let target: Project = project();
    for (let index = 0; index < 5; index += 1) {
      const session = sessionWith([decision("decision-1")], `s${index}`);
      session.runs = session.runs.map((entry) => ({ ...entry, status: "completed", result: run(entry.number) }));
      target = lab.addSession(target, lab.changeFinding(session, "decision-1", { notes: `note ${index}` }));
    }
    expect(target.lab).toHaveLength(5);
    expect(target.lab?.map((session) => session.runs[0].result?.items.length)).toEqual([1, 1, 1, 0, 0]);
    expect(target.lab?.every((session) => session.comparison.result && session.runs[0].result?.settings.model === "m")).toBe(true);
    expect(target.lab?.at(-1)?.findings["decision-1"].notes).toBe("note 0");
  });

  it("tells handled differences from open ones", () => {
    const decisions = [
      decision("decision-1"),
      decision("decision-2", { status: "partially_agree", question: "Which date?" }),
      decision("decision-3", { status: "same_guess", question: "Is a form fine?" }),
      decision("decision-4", { status: "agree", question: "Not asked?" }),
    ];
    let session: LabSession = sessionWith(decisions);
    expect(lab.openDifferences(session)).toHaveLength(2);
    session = lab.changeFinding(session, "decision-1", { question: "How do they order?", asked: true });
    session = lab.changeFinding(session, "decision-2", {
      resolution: { kind: "my_decision", answer: "May", at: "", inBrief: false },
    });
    expect(lab.openDifferences(session)).toHaveLength(0);
    expect(lab.labQuestionsAsText(session)).toBe("1. How do they order?\n2. Is a form fine?");
  });

  it("shows equal meanings as one group and says the result in words", () => {
    const at = (run_number: RunNumber, same_as: RunNumber[], state: "decided" | "not_mentioned" = "decided") => ({
      run_number,
      same_as,
      state,
      descriptions: ["x"],
      interpretation_types: [],
    });
    const three = decision("d", { positions: [at(1, []), at(2, []), at(3, [])] });
    expect(lab.meaningGroups(three)).toEqual([0, 1, 2]);
    expect(lab.verdictOf(three)).toBe("3 readings, 3 different results");
    const pair = decision("d", { status: "partially_agree", positions: [at(1, [3]), at(2, []), at(3, [1])] });
    expect(lab.meaningGroups(pair)).toEqual([0, 1, 0]);
    expect(lab.verdictOf(pair)).toBe("2 readings match, 1 is different");
    const silent = decision("d", { status: "partially_agree", positions: [at(1, [2]), at(2, [1]), at(3, [], "not_mentioned")] });
    expect(lab.meaningGroups(silent)).toEqual([0, 0, null]);
    expect(lab.verdictOf(silent)).toBe("2 readings match, 1 leaves it out");
    expect(lab.verdictOf(decision("d", { positions: [at(1, []), at(2, []), at(3, [], "not_mentioned")] }))).toBe(
      "2 readings, 2 different results",
    );
  });

  it("protects a project with results from being replaced", () => {
    const target = { ...project(), brief: null };
    expect(b.hasProjectEdits(target)).toBe(false);
    expect(b.hasProjectEdits(withLab(target, decision("decision-1")))).toBe(true);
  });

  it("warns about points that are confirmed in the Check step", () => {
    const target = project();
    const confirmed = target.review.find((item) => item.original.classification === "confirmed" && item.original.source_text)!;
    const evidence = [confirmed.original.source_text!];
    expect(lab.findConfirmedDoubts(target, decision("d", { evidence }))).toContain(confirmed.original.title);
    expect(lab.findConfirmedDoubts(target, decision("d", { evidence, status: "agree" }))).toEqual([]);
    expect(lab.findConfirmedDoubts(target, decision("d", { evidence: ["nothing like it"] }))).toEqual([]);
  });
});

describe("the brief", () => {
  const add = (decidedBy: "client" | "user") =>
    b.changeContent(b.approve(project()), (brief) => b.addEntry(brief, "scope", "Order by form", decidedBy));

  it("does not change when a decision is resolved", () => {
    const before = withLab(b.approve(project()), decision("decision-1"));
    const after = lab.changeSession(before, "s1", (session) =>
      lab.changeFinding(session, "decision-1", {
        resolution: { kind: "client_confirmed", answer: "By form", at: "", inBrief: false },
      }),
    );
    expect(after.brief).toBe(before.brief);
  });

  it("never presents the user's own decision as agreed by the client", () => {
    const target = add("user");
    const text = briefAsText(target as Parameters<typeof briefAsText>[0]);
    expect(text).toContain("Order by form [our decision, not confirmed by the client]");
    expect(text).not.toContain("[client confirmed]");
    expect(b.messageInput(target.brief!).understood).not.toContain("Order by form");
    expect(b.needsClientApproval(target.brief!).map(({ text }) => text)).toContain("Order by form");
  });

  it("marks what the client confirmed", () => {
    const target = add("client");
    expect(briefAsText(target as Parameters<typeof briefAsText>[0])).toContain("Order by form [client confirmed]");
    expect(b.messageInput(target.brief!).understood).toContain("Order by form");
    expect(b.needsClientApproval(target.brief!).map(({ text }) => text)).not.toContain("Order by form");
  });

  it("loses its approval when an answer is added", () => {
    expect(add("client").brief?.approval).toBeNull();
    expect(add("user").brief?.approvalRemoved).toBe(true);
  });

  it("takes a question without changing scope or approval, and keeps it after an update", () => {
    const target = b.approve(project());
    const question = lab.toBriefQuestion(sessionWith([]), decision("decision-1"));
    const added = b.changeWorkingState(target, (brief) => b.addLabQuestion(b.addLabQuestion(brief, question), question));
    expect(added.brief?.approval).not.toBeNull();
    expect(added.brief?.entries).toEqual(target.brief?.entries);
    expect(b.visibleQuestions(added.brief!).filter(({ id }) => id === question.id)).toHaveLength(1);
    const order = { high: 0, medium: 1, low: 2 };
    const priorities = added.brief!.questions.map(({ priority }) => order[priority]);
    expect(priorities).toEqual([...priorities].sort());
    const updated = b.mergeBrief(added.brief!, generated(), added.brief!.basis);
    expect(updated.questions.map(({ id }) => id)).toContain(question.id);
    expect(b.messageInput(updated).questions.map((item) => item.question)).toContain("How should people order?");
  });
});

describe("handing over to the brief", () => {
  const colour = decision("colour", { evidence: [], question: "Which brand colours do you use?", category: "design" });
  const ordering = decision("ordering");
  const answered = (kind: "client_confirmed" | "my_decision") =>
    lab.changeSession(withLab(b.approve(project()), ordering), "s1", (session) =>
      lab.changeFinding(session, "ordering", { resolution: { kind, answer: "By form", at: "", inBrief: false } }),
    );

  it("knows when two questions ask the same", () => {
    const same = [
      ["Who will write the text for the pages?", "Who will write the text on each page?"],
      ["How would you like customers to place cake orders?", "How should customers order cakes?"],
    ];
    const different = [
      ["Who will write the text for the pages?", "Which pages would you like?"],
      ["What date should the website be ready?", "What style should the website have?"],
      ["Which currency is the budget in?", "How should people order cakes?"],
    ];
    same.forEach(([first, second]) => expect(lab.asksTheSame(first, second)).toBe(true));
    different.forEach(([first, second]) => expect(lab.asksTheSame(first, second)).toBe(false));
  });

  it("keeps a chosen question until there is a brief", () => {
    const waiting = lab.askClient({ ...withLab(project(), colour), brief: null }, "s1", colour);
    expect(waiting.brief).toBeNull();
    const target = lab.addAskedQuestions({ ...waiting, brief: project().brief });
    expect(b.messageInput(target.brief!).questions.map(({ question }) => question)).toContain(colour.question);
    expect(lab.addAskedQuestions(target).brief?.questions).toHaveLength(target.brief!.questions.length);
  });

  it("does not ask the client twice about the same words", () => {
    const before = project();
    const target = lab.askClient(withLab(before, ordering), "s1", ordering);
    expect(target.brief?.questions).toEqual(before.brief.questions);
    expect(lab.findCoveringQuestion(target.brief!, target.lab![0], ordering)?.entry_id).toBe("order");
  });

  it("uses the user's own wording for a question that is already there", () => {
    let target = withLab(project(), ordering);
    target = lab.changeSession(target, "s1", (session) => lab.changeFinding(session, "ordering", { question: "Form or phone?" }));
    target = lab.askClient(target, "s1", ordering);
    const questions = target.brief!.questions.map(({ question }) => question);
    expect(questions).toContain("Form or phone?");
    expect(questions).toHaveLength(project().brief.questions.length);
  });

  it("takes a question back without touching the approval", () => {
    const start = withLab(b.approve(project()), colour);
    const target = lab.stopAsking(lab.askClient(start, "s1", colour), "s1", colour);
    expect(target.brief?.questions).toEqual(start.brief?.questions);
    expect(target.brief?.approval).not.toBeNull();
  });

  it("lets answers wait until the user adds them", () => {
    const target = answered("my_decision");
    expect(target.brief?.approval).not.toBeNull();
    expect(lab.waitingAnswers(target)).toHaveLength(1);
    const added = lab.addAnswersToBrief(target, lab.waitingAnswers(target));
    expect(lab.waitingAnswers(added)).toHaveLength(0);
    expect(added.brief?.approval).toBeNull();
    expect(added.brief?.entries.at(-1)).toMatchObject({ text: "By form", section: "scope", decided_by: "user" });
    expect(lab.addAnswersToBrief(added, lab.waitingAnswers(added))).toEqual(added);
  });

  it("keeps the client's answer apart from the user's decision", () => {
    const target = answered("client_confirmed");
    const added = lab.addAnswersToBrief(target, lab.waitingAnswers(target));
    expect(added.brief?.entries.at(-1)?.decided_by).toBe("client");
  });

  it("does not ask about something that is answered", () => {
    let target = lab.askClient({ ...withLab(project(), colour), brief: null }, "s1", colour);
    target = lab.changeSession(target, "s1", (session) =>
      lab.changeFinding(session, "colour", { resolution: { kind: "my_decision", answer: "Blue", at: "", inBrief: false } }),
    );
    const brief = lab.addAskedQuestions({ ...target, brief: project().brief }).brief!;
    expect(brief.questions.map(({ question }) => question)).not.toContain(colour.question);
  });
});

describe("the runner", () => {
  const busy = new AnalysisApiError("Busy", true);
  let id = "";
  const session = () => readProject(id)!.lab![0];
  const settled = () => vi.waitFor(() => expect(isWorkingOn(session())).toBe(false));

  beforeEach(() => {
    localStorage.clear();
    api.run.mockReset().mockImplementation(async (_request, _session, number: RunNumber) => run(number));
    api.compare.mockReset().mockResolvedValue(comparison());
    const { name, request, extraction, classification, review } = project();
    id = createProject({ name, request, extraction, classification, review }).id;
  });

  it("starts three runs with nothing but the client's message", async () => {
    startLab(id);
    startLab(id);
    await settled();
    expect(api.run).toHaveBeenCalledTimes(3);
    const request = readProject(id)!.request;
    expect(api.run.mock.calls.map((call) => call.slice(0, 3))).toEqual([1, 2, 3].map((n) => [request, session().id, n]));
    expect(readProject(id)!.lab).toHaveLength(1);
    expect(session().runs.map(({ status }) => status)).toEqual(["completed", "completed", "completed"]);
    expect(api.compare).toHaveBeenCalledTimes(1);
  });

  it("does not compare while a run is missing, and then repeats only that run", async () => {
    api.run.mockImplementation(async (_request, _session, number: RunNumber) => {
      if (number === 2) throw busy;
      return run(number);
    });
    startLab(id);
    await settled();
    expect(api.compare).not.toHaveBeenCalled();
    expect(session().runs.map(({ status }) => status)).toEqual(["completed", "failed", "completed"]);

    api.run.mockClear().mockImplementation(async (_request, _session, number: RunNumber) => run(number));
    continueLab(id, session().id);
    await settled();
    expect(api.run.mock.calls.map((call) => call[2])).toEqual([2]);
    expect(session().comparison.status).toBe("completed");
    expect(session().runs[1].attempts.map(({ error }) => error)).toEqual(["Busy", null]);
    expect(session().runs[1].attempts.every(({ finishedAt }) => finishedAt)).toBe(true);
  });

  it("repeats a failed comparison without new runs", async () => {
    api.compare.mockRejectedValueOnce(busy);
    startLab(id);
    await settled();
    expect(session().comparison.failure).toEqual({ message: "Busy", retryable: true });
    continueLab(id, session().id);
    await settled();
    expect(api.run).toHaveBeenCalledTimes(3);
    expect(session().comparison.result).not.toBeNull();
  });

  it("keeps the earlier result when a rerun fails", async () => {
    startLab(id);
    await settled();
    const first = session();
    api.run.mockRejectedValue(busy);
    startLab(id);
    await settled();
    const project = readProject(id)!;
    expect(project.lab).toHaveLength(2);
    expect(project.lab![1]).toEqual(first);
    expect(lab.latestResult(project)?.id).toBe(first.id);
  });

  it("notices sessions that were cut off by a reload", () => {
    updateProject(id, (project) => lab.addSession(project, lab.createSession("old", "")));
    expect(wasInterrupted(session())).toBe(true);
  });

  it("does not bring back a project that is deleted while it runs", async () => {
    startLab(id);
    deleteProject(id);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(readProject(id)).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
