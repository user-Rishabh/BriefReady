import { describe, expect, it } from "vitest";

import * as b from "@/lib/brief";
import { reviewReducer } from "@/lib/review";
import { approvalLabel, currentStage, projectStatus, stageStates } from "@/lib/stages";
import { generated, project } from "@/lib/test-data";
import { nextVersionName } from "@/lib/versions";
import type { Brief } from "@/types/brief";
import type { Project } from "@/types/project";

const working = (target: Project, change: (brief: Brief) => Brief) => b.changeWorkingState(target, change);
const finished = () =>
  b.approve(working(working(project(), b.markChecked), (brief) => b.markCopied(brief, "concise")));
const changeReview = (target: Project) =>
  b.changeReview(
    target,
    reviewReducer(target.review, {
      type: "save",
      id: "order",
      edits: { classification: "confirmed", description: "Order by form", question: "" },
    }),
  );

describe("workflow stages", () => {
  it("starts at the analysis", () => {
    const target = { ...project(), brief: null };
    expect(stageStates(target)).toMatchObject({ request: "done", analysis: "todo", review: "todo" });
    expect(currentStage(target)?.key).toBe("analysis");
    expect(projectStatus(target)).toBe("in_progress");
  });

  it("completes stages through actions only", () => {
    expect(currentStage(project())?.key).toBe("brief");
    const checked = working(project(), b.markChecked);
    expect(currentStage(checked)?.key).toBe("communication");
    const copied = working(checked, (brief) => b.markCopied(brief, "concise"));
    expect(currentStage(copied)?.key).toBe("review");
    expect(currentStage(b.approve(copied))).toBeNull();
  });

  it("asks for an update after the review changes", () => {
    expect(stageStates(changeReview(finished()))).toEqual({
      request: "done",
      analysis: "done",
      brief: "update",
      communication: "update",
      review: "update",
    });
  });

  it("asks for a new message and approval after the scope changes", () => {
    const target = b.changeContent(finished(), (brief) => b.editEntry(brief, "home", "Start page"));
    expect(stageStates(target)).toMatchObject({ brief: "done", communication: "update", review: "update" });
  });

  it("wants an updated brief to be read again, and remembers the copied message", () => {
    const target = b.changeContent(finished(), (brief) => b.mergeBrief(brief, generated(), brief.basis));
    expect(stageStates(target)).toMatchObject({ brief: "todo", communication: "done", review: "update" });
  });

  it("does not call an approval with open points final", () => {
    expect(projectStatus(finished())).toBe("preliminary");
    expect(approvalLabel(finished())).toBe("Approved with open points");
    expect(approvalLabel(project())).toBe("Not approved");
  });
});

describe("names", () => {
  it("numbers versions", () => {
    const named = (name: string) => b.renameProject(project(), name);
    const first = named("Bakery");
    expect(nextVersionName(first, [first])).toBe("Bakery (version 2)");
    const second = named("Bakery (version 2)");
    expect(nextVersionName(first, [first, second, named("Other")])).toBe("Bakery (version 3)");
    expect(nextVersionName(second, [first, second])).toBe("Bakery (version 3)");
    expect(nextVersionName(named("x".repeat(80)), []).length).toBe(80);
  });

  it("renames the project and its brief together, and undoes the approval", () => {
    const target = b.renameProject(finished(), "New name");
    expect(b.projectTitle(target)).toBe("New name");
    expect(target.name).toBe("New name");
    expect(target.brief?.approval).toBeNull();
  });
});

describe("open points listed twice", () => {
  it("always show the same words", () => {
    const words = (brief: Brief) =>
      brief.entries.filter(({ id }) => id.startsWith("text")).map(({ text }) => text);
    const edited = b.editEntry(project().brief, "text", "Who writes it");
    expect(words(edited)).toEqual(["Who writes it", "Who writes it"]);
    expect(words(b.undoEntry(edited, "text"))).toEqual(["Who writes the text", "Who writes the text"]);
  });
});
