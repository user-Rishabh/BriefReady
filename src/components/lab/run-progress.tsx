import { INTERRUPTED, isWorkingOn } from "@/lib/lab-runner";
import { RUN_NUMBERS } from "@/lib/lab";
import type { LabFailure, LabSession, RunNumber, RunStatus } from "@/types/lab";

interface Progress {
  status: RunStatus;
  failure: LabFailure | null;
}

/** What to show for a session. Work that was cut off counts as failed. */
export function progressOf(session: LabSession | null): { runs: (Progress & { number: RunNumber })[]; comparison: Progress } {
  if (!session) {
    return {
      runs: RUN_NUMBERS.map((number) => ({ number, status: "pending", failure: null })),
      comparison: { status: "pending", failure: null },
    };
  }
  const active = isWorkingOn(session);
  const allRead = session.runs.every(({ status }) => status === "completed");
  const settle = (status: RunStatus, failure: LabFailure | null): Progress =>
    !active && (status === "running" || (status === "pending" && allRead)) ? { status: "failed", failure: INTERRUPTED } : { status, failure };
  return {
    runs: session.runs.map(({ number, status, failure }) => ({ number, ...settle(status, failure) })),
    comparison: settle(session.comparison.status, session.comparison.failure),
  };
}

/** One line for a new test, while the earlier result stays on the screen. */
export function RunProgress({ session }: { session: LabSession }) {
  const { runs, comparison } = progressOf(session);
  const failure = [...runs, comparison].find((entry) => entry.failure)?.failure;
  return (
    <p role="status" className="rounded-md bg-secondary px-4 py-2.5 text-[0.9375rem]">
      <span className="font-semibold">New test: </span>
      {runs.map(({ number, status }) => `Reading ${number} ${status}`).join(", ")}, comparison {comparison.status}.{" "}
      {failure && `${failure.message} `}
      Your earlier result stays below.
    </p>
  );
}
