import { AnalysisApiError, compareInterpretations, runInterpretation } from "@/lib/analysis-api";
import { addSession, changeRun, changeSession, createSession } from "@/lib/lab";
import { readProject, updateProject } from "@/lib/project-store";
import type { LabFailure, LabSession, RunNumber } from "@/types/lab";

/** Sessions this tab is working on, by project. They go on while the user visits other pages of the app. */
const working = new Map<string, string>();

/** The browser cancels requests when the page closes. That says nothing about the service, so it is not recorded. */
let leaving = false;
if (typeof window !== "undefined") {
  // Requests are cancelled before "pagehide". The timer covers a page that stays open after all.
  window.addEventListener("beforeunload", () => {
    leaving = true;
    setTimeout(() => (leaving = false), 3000);
  });
  window.addEventListener("pageshow", () => (leaving = false));
}

export const isWorkingOn = (session: LabSession) => [...working.values()].includes(session.id);

export const wasInterrupted = (session: LabSession) =>
  !isWorkingOn(session) &&
  (session.runs.some(({ status }) => status === "running" || status === "pending") ||
    session.comparison.status === "running" ||
    (session.comparison.status === "pending" && session.runs.every(({ status }) => status === "completed")));

export const INTERRUPTED: LabFailure = {
  message: "This stopped because the page was closed or reloaded.",
  retryable: true,
};

const now = () => new Date().toISOString();

function describe(error: unknown): LabFailure {
  return error instanceof AnalysisApiError
    ? { message: error.message, retryable: error.retryable }
    : { message: "Something went wrong. Try again.", retryable: true };
}

/** Starts a new session. Pressing the button twice does not start two. */
export function startLab(projectId: string) {
  if (working.has(projectId) || !readProject(projectId)) return;
  const session = createSession(crypto.randomUUID(), now());
  updateProject(projectId, (project) => addSession(project, session));
  void work(projectId, session.id);
}

/** Repeats only what has not worked yet, with the runs that have. */
export function continueLab(projectId: string, sessionId: string) {
  if (!working.has(projectId)) void work(projectId, sessionId);
}

async function work(projectId: string, sessionId: string) {
  working.set(projectId, sessionId);
  const signal = new AbortController().signal;
  const read = () => readProject(projectId)?.lab?.find(({ id }) => id === sessionId);
  const change = (update: (session: LabSession) => LabSession) =>
    updateProject(projectId, (project) => changeSession(project, sessionId, update));

  try {
    const request = readProject(projectId)?.request;
    const waiting = read()?.runs.filter(({ status }) => status !== "completed") ?? [];
    if (request === undefined) return;

    // All runs start at the same time, and none of them sees another one.
    await Promise.all(waiting.map(({ number }) => makeRun(number, request)));

    const runs = read()?.runs.map(({ result }) => result) ?? [];
    const complete = runs.filter((run) => run !== null);
    // A failed run is not a disagreement, so there is no comparison without all three.
    if (complete.length === 3) await compare(request, complete);
  } finally {
    working.delete(projectId);
    // Lets open pages see that nothing is running any more.
    change((session) => ({ ...session }));
  }

  async function makeRun(number: RunNumber, request: string) {
    const startedAt = now();
    change((session) =>
      changeRun(session, number, (run) => ({
        ...run,
        status: "running",
        failure: null,
        attempts: [
          ...run.attempts.map((attempt) => (attempt.finishedAt ? attempt : { ...attempt, error: INTERRUPTED.message })),
          { startedAt, finishedAt: null, error: null },
        ],
      })),
    );
    const finish = (error: string | null) => (attempts: LabSession["runs"][number]["attempts"]) =>
      attempts.map((attempt) => (attempt.startedAt === startedAt ? { startedAt, finishedAt: now(), error } : attempt));
    try {
      const result = await runInterpretation(request, sessionId, number, signal);
      change((session) =>
        changeRun(session, number, (run) => ({ ...run, status: "completed", result, attempts: finish(null)(run.attempts) })),
      );
    } catch (error) {
      if (leaving) return;
      const failure = describe(error);
      change((session) =>
        changeRun(session, number, (run) => ({
          ...run,
          status: "failed",
          failure,
          attempts: finish(failure.message)(run.attempts),
        })),
      );
    }
  }

  async function compare(request: string, runs: Parameters<typeof compareInterpretations>[1]) {
    change((session) => ({ ...session, comparison: { status: "running", failure: null, result: null } }));
    try {
      const result = await compareInterpretations(request, runs, signal);
      change((session) => ({ ...session, comparison: { status: "completed", failure: null, result } }));
    } catch (error) {
      if (leaving) return;
      change((session) => ({ ...session, comparison: { status: "failed", failure: describe(error), result: null } }));
    }
  }
}
