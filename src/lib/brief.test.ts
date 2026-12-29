import { describe, expect, it } from "vitest";

import * as b from "@/lib/brief";
import { briefAsText, checklistAsText, COMMITMENT_WARNING } from "@/lib/brief-text";
import { type ReviewAction, reviewReducer } from "@/lib/review";
import { generated, generatedWithOrderConfirmed, project } from "@/lib/test-data";
import type { Brief } from "@/types/brief";
import type { Project } from "@/types/project";

type WithBrief = Project & { brief: Brief };

const review = (target: Project, action: ReviewAction) =>
  b.changeReview(target, reviewReducer(target.review, action)) as WithBrief;
const content = (target: Project, change: (brief: Brief) => Brief) => b.changeContent(target, change) as WithBrief;
const working = (target: Project, change: (brief: Brief) => Brief) =>
  b.changeWorkingState(target, change) as WithBrief;
const approved = () => b.approve(project()) as WithBrief;
const confirmOrder: ReviewAction = {
  type: "save",
  id: "order",
  edits: { classification: "confirmed", description: "Order by form", question: "" },
};
const text = (brief: Brief, id: string) => brief.entries.find((entry) => entry.id === id)?.text;

describe("the brief uses the latest review", () => {
  it("sends edited values and leaves out removed suggestions", () => {
    let target = review(project(), confirmOrder);
    target = review(target, { type: "remove", id: "text" });
    const items = b.toReviewedItems(target.review);
    expect(items.map(({ id }) => id)).toEqual(["home", "photos", "order"]);
    expect(items[2]).toMatchObject({
      classification: "confirmed",
      ai_classification: "unclear",
      description: "Order by form",
      question: null,
      edited_by_user: true,
      source_text: "order cakes",
    });
  });

  it("drops the quote when a point is moved to missing", () => {
    const target = review(project(), {
      type: "save",
      id: "order",
      edits: { classification: "missing", description: "x", question: "How?" },
    });
    expect(b.toReviewedItems(target.review)[2].source_text).toBeNull();
  });

  it("notices when the review has changed", () => {
    expect(b.isOutdated(project())).toBe(false);
    expect(b.isOutdated(review(project(), confirmOrder))).toBe(true);
    expect(b.isOutdated(review(project(), { type: "check", id: "order" }))).toBe(false);
  });

  it("is not outdated any more after undoing the review change", () => {
    const changed = review(project(), confirmOrder);
    expect(b.isOutdated(review(changed, { type: "undo", id: "order" }))).toBe(false);
  });
});

describe("updating keeps the user's work", () => {
  it("keeps every kind of edit", () => {
    let brief = project().brief;
    brief = { ...brief, title: "My title", notes: "My note" };
    brief = b.editEntry(brief, "home", "Home page with opening hours");
    brief = b.editEntry(brief, "photos", "Client sends 10 photos", "developer_responsibilities");
    brief = b.addEntry(brief, "scope", "Gallery page");
    brief = b.toggleDeliverable(brief, "deliverable-home");
    brief = b.editDeliverable(brief, "deliverable-home", "Home page, designed");
    brief = b.editQuestion(brief, "question-text", "Who will write it?");
    brief = b.moveQuestion(brief, "question-date", -1);
    brief = { ...brief, messages: { ...brief.messages, concise: { ...brief.messages.concise, text: "My words" } } };
    expect(b.hasBriefEdits(brief)).toBe(true);

    const next = b.mergeBrief(brief, generatedWithOrderConfirmed(), "new");
    expect(next.title).toBe("My title");
    expect(next.notes).toBe("My note");
    expect(text(next, "home")).toBe("Home page with opening hours");
    expect(next.entries.find(({ id }) => id === "photos")).toMatchObject({
      text: "Client sends 10 photos",
      section: "developer_responsibilities",
    });
    expect(text(next, "order")).toBe("Order by form");
    const checklist = b.visibleDeliverables(next).map(({ label, done }) => [label, done]);
    expect(checklist).toEqual([["Home page, designed", true], ["Order by form", false], ["Gallery page", false]]);
    expect(next.questions.map(({ question }) => question)).toEqual(["About date?", "Who will write it?"]);
    expect(next.messages.concise.text).toBe("My words");
    expect(next.messages.detailed.text).toBe("Long message");
    expect(next.basis).toBe("new");
  });

  it("keeps the order the user chose", () => {
    const brief = b.moveQuestion(project().brief, "question-date", -1);
    expect(b.mergeBrief(brief, generated(), "new").questions.map(({ id }) => id)).toEqual([
      "question-date",
      "question-order",
      "question-text",
    ]);
  });

  it("never keeps an unclear point in the agreed scope because of an edit", () => {
    const first = b.createBrief(generatedWithOrderConfirmed(), "a");
    const edited = b.setEntryRemoved(b.editEntry(first, "order", "Order by phone"), "order", true);
    const entry = b.mergeBrief(edited, generated(), "b").entries.find(({ id }) => id === "order");
    expect(entry).toMatchObject({ section: "unresolved", status: "to_be_confirmed", removed: false });
  });

  it("names edits that compete with the review or would be lost", () => {
    let brief = b.editEntry(project().brief, "order", "My wording");
    brief = b.editQuestion(brief, "question-order", "My question?");
    expect(b.findUpdateConflicts(brief, generatedWithOrderConfirmed())).toEqual({
      competing: ["My wording"],
      dropped: ["My question?"],
    });
    expect(b.findUpdateConflicts(project().brief, generatedWithOrderConfirmed())).toEqual({ competing: [], dropped: [] });
  });

  it("replaces edits only when asked, and still remembers the ticks", () => {
    let brief = b.addEntry(project().brief, "scope", "Gallery page");
    brief = b.toggleDeliverable(b.editEntry(brief, "home", "Changed"), "deliverable-home");
    const next = b.replaceBrief(brief, generated(), "new");
    expect(b.hasBriefEdits(next)).toBe(false);
    expect(next.deliverables[0].done).toBe(true);
  });

  it("resets one section and leaves the others", () => {
    let brief = b.editEntry(project().brief, "home", "Changed");
    brief = b.addEntry(brief, "scope", "Gallery page");
    brief = b.editEntry(brief, "photos", "Changed too");
    const next = b.resetSections(brief, ["scope", "exclusions"]);
    expect(text(next, "home")).toBe("Home page");
    expect(next.entries.some(({ category }) => category === "added_by_user")).toBe(false);
    expect(b.visibleDeliverables(next)).toHaveLength(1);
    expect(text(next, "photos")).toBe("Changed too");
  });
});

describe("approval", () => {
  it("stays preliminary while points are open", () => {
    const target = approved();
    expect(target.brief.approval?.open).toBe(2);
    expect(b.describeStatus(target)).toMatchObject({ approved: true, final: false, label: "Preliminary brief" });
    expect(b.summarise(target.brief).open).toBe(2);
  });

  it("is final only when nothing is open", () => {
    const base = project();
    const brief = { ...base.brief, entries: base.brief.entries.filter(({ status }) => status === "confirmed") };
    const target = b.approve({ ...base, brief }) as WithBrief;
    expect(b.describeStatus(target).label).toBe("Approved brief");
  });

  it.each<[string, (brief: Brief) => Brief]>([
    ["scope text", (brief) => b.editEntry(brief, "home", "Changed")],
    ["added scope", (brief) => b.addEntry(brief, "scope", "Gallery")],
    ["removed scope", (brief) => b.setEntryRemoved(brief, "home", true)],
    ["deliverable text", (brief) => b.editDeliverable(brief, "deliverable-home", "Changed")],
    ["removed deliverable", (brief) => b.setDeliverableRemoved(brief, "deliverable-home", true)],
    ["responsibility side", (brief) => b.editEntry(brief, "photos", "Client sends photos", "developer_responsibilities")],
    ["added responsibility", (brief) => b.addEntry(brief, "client_responsibilities", "Pays for hosting")],
    ["reset section", (brief) => b.resetSections(brief, ["scope"])],
    ["updated brief", (brief) => b.mergeBrief(brief, generated(), "new")],
    ["replaced brief", (brief) => b.replaceBrief(brief, generated(), "new")],
  ])("is removed after a change: %s", (_, change) => {
    const target = content(approved(), change);
    expect(target.brief.approval).toBeNull();
    expect(target.brief.approvalRemoved).toBe(true);
    expect(b.describeStatus(target)).toMatchObject({ approved: false, label: "Preliminary brief" });
  });

  it("is removed when the review changes, and cannot be given to an outdated brief", () => {
    const target = review(approved(), confirmOrder);
    expect(target.brief.approval).toBeNull();
    expect((b.approve(target) as WithBrief).brief.approval).toBeNull();
  });

  it("survives ticks, questions and message edits", () => {
    let target = working(approved(), (brief) => b.toggleDeliverable(brief, "deliverable-home"));
    target = working(target, (brief) => b.editQuestion(brief, "question-text", "New?"));
    expect(target.brief.approval).not.toBeNull();
  });
});

describe("open points stay visible", () => {
  it("does not let the user remove an unclear point", () => {
    const brief = project().brief;
    expect(b.setEntryRemoved(brief, "order", true)).toBe(brief);
  });

  it("removes a missing suggestion everywhere, together with its question", () => {
    const brief = b.setEntryRemoved(project().brief, "text", true);
    expect(brief.entries.filter(({ removed }) => removed).map(({ id }) => id)).toEqual(["text", "text-responsibility"]);
    expect(b.visibleQuestions(brief).map(({ entry_id }) => entry_id)).not.toContain("text");
    expect(b.setEntryRemoved(brief, "text", false).entries.every(({ removed }) => !removed)).toBe(true);
  });

  it("does not move an open point into the agreed scope by editing it", () => {
    const brief = b.editEntry(project().brief, "text-responsibility", "Client writes", "client_responsibilities");
    expect(brief.entries.find(({ id }) => id === "text-responsibility")?.section).toBe("undecided_responsibilities");
  });

  it("keeps unclear work out of the checklist", () => {
    const { brief } = project();
    expect(b.visibleDeliverables(brief).map(({ label }) => label)).toEqual(["Home page"]);
    expect(b.waitingDeliverables(brief).map(({ id }) => id)).toEqual(["order"]);
    expect(checklistAsText(brief)).toContain("WAITING FOR AN ANSWER (not agreed)\n- Cake ordering");
  });

  it("removes checklist work together with its scope entry", () => {
    expect(b.visibleDeliverables(b.setEntryRemoved(project().brief, "home", true))).toHaveLength(0);
  });

  it("copies the status, quotes and warning", () => {
    const copy = briefAsText(project());
    expect(copy).toContain("Bakery\nPreliminary brief");
    expect(copy).toContain("Home page (client wrote: “home page”)");
    expect(copy).toContain("Cake ordering [To be confirmed]");
    expect(copy).toContain(COMMITMENT_WARNING);
    expect(copy.split("UNRESOLVED")[0].split("CONFIRMED SCOPE")[1].split("\n\n")[0]).not.toContain("Cake");
  });
});

describe("client message", () => {
  it("uses the current brief and notices changes", () => {
    const { brief } = project();
    expect(b.messageInput(brief).understood).toEqual(["Home page", "Client sends photos"]);
    const changed = b.editEntry(brief, "home", "Start page");
    expect(b.messageInput(changed).understood[0]).toBe("Start page");
    expect(b.messageBasis(changed, "concise")).not.toBe(brief.messages.concise.basis);
    expect(b.messageBasis(brief, "concise")).toBe(brief.messages.concise.basis);
  });
});
