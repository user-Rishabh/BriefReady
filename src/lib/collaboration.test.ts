import { describe, expect, it } from "vitest";
import { project } from "./test-data";
import { applyClarification, draftFrom, verifyImport } from "./collaboration";
import { readProject } from "./project-store";

describe("private migration and client review", () => {
  it("checks a saved copy without deleting localStorage or accepting lost edits", () => {
    const original = project("legacy");
    original.brief.notes = "Private";
    const key = "briefready:project:legacy";
    localStorage.setItem(key, JSON.stringify(original));
    const local = readProject("legacy")!;
    verifyImport(local, structuredClone(original));
    expect(() => verifyImport(local, { ...original, brief: null })).toThrow();
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual(original);
    localStorage.removeItem(key);
  });
  it("keeps private fields and unreviewed AI claims out of confirmed work", () => {
    const p = project();
    p.brief.notes = "PRIVATE";
    p.brief.entries[0].reason = "REASON";
    p.brief.entries[0].source_text = "EVIDENCE";
    const scope = draftFrom(p);
    expect(JSON.stringify(scope)).not.toMatch(/PRIVATE|REASON|EVIDENCE|I'll send photos/);
    expect(scope.items.some((i) => i.kind === "included")).toBe(false);
    expect(scope.items.some((i) => i.id === "entry-text" || i.id === "ask-question-text")).toBe(false);
    p.review.find((r) => r.original.id === "text")!.checked = true;
    expect(draftFrom(p).items.some((i) => i.kind === "missing")).toBe(true);
    p.review[0].checked = true;
    expect(draftFrom(p).items.some((i) => i.kind === "included" && i.text === "Home page")).toBe(true);
  });
  it("only adds a reviewed line when requested and preserves the edited brief", () => {
    const p = project();
    p.brief.approval = { at: "old", open: 0 };
    p.brief.entries[0].text = "Hand edited";
    const result = applyClarification(p, "Add a calendar");
    expect(result.request).toEqual(p.request);
    expect(result.brief?.entries[0].text).toBe("Hand edited");
    expect(result.brief?.entries.at(-1)).toMatchObject({ text: "Add a calendar", confirmed_by_user: true });
    expect(result.brief?.approval).toBeNull();
    expect(p.brief.approval).toBeTruthy();
  });
});
