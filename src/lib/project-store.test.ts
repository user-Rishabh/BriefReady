import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { changeContent, editEntry } from "@/lib/brief";
import { createProject, deleteProject, isSaved, listProjects, readProject, updateProject } from "@/lib/project-store";
import { project } from "@/lib/test-data";

const create = (id: string) => createProject(project(id), id);
const change = (id: string, text: string) =>
  updateProject(id, (current) => changeContent(current, (brief) => editEntry(brief, "home", text)));
const textOf = (id: string) => readProject(id)?.brief?.entries.find((entry) => entry.id === "home")?.text;

beforeEach(() => {
  listProjects().forEach(({ id }) => deleteProject(id));
  window.localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

describe("project storage", () => {
  it("keeps projects apart", () => {
    create("one");
    create("two");
    change("one", "Only in one");
    expect(textOf("one")).toBe("Only in one");
    expect(textOf("two")).toBe("Home page");
  });

  it("deletes everything that belongs to a project, and nothing else", () => {
    create("one");
    create("two");
    window.localStorage.setItem("another-app", "keep");
    deleteProject("one");
    const left = Object.keys(window.localStorage);
    expect(left.sort()).toEqual(["another-app", "briefready:project:two"]);
    expect(left.some((key) => key.includes("one") || window.localStorage.getItem(key)?.includes('"id":"one"'))).toBe(false);
    expect(readProject("one")).toBeNull();
    expect(readProject("two")).not.toBeNull();
  });

  it("does not bring a deleted project back", () => {
    create("one");
    deleteProject("one");
    change("one", "Late change");
    expect(Object.keys(window.localStorage)).toEqual([]);
  });

  it("never changes the client's message", () => {
    const { request } = create("one");
    updateProject("one", (current) => ({ ...current, request: "Something else", id: "two" }));
    expect(readProject("one")?.request).toBe(request);
    expect(readProject("two")).toBeNull();
  });

  it("reads what another tab saved before changing it", () => {
    create("one");
    const key = "briefready:project:one";
    const other = JSON.parse(window.localStorage.getItem(key)!);
    window.localStorage.setItem(key, JSON.stringify({ ...other, name: "From the other tab" }));
    change("one", "Mine");
    expect(readProject("one")?.name).toBe("From the other tab");
    expect(textOf("one")).toBe("Mine");
  });

  it("ignores damaged data and data stored under the wrong key", () => {
    create("one");
    window.localStorage.setItem("briefready:project:broken", "{");
    window.localStorage.setItem("briefready:project:copy", window.localStorage.getItem("briefready:project:one")!);
    expect(listProjects().map(({ id }) => id)).toEqual(["one"]);
  });

  it("returns the same objects until something changes", () => {
    create("one");
    expect(listProjects()).toBe(listProjects());
    expect(readProject("one")).toBe(readProject("one"));
  });

  it("keeps working in memory when the browser refuses to save", () => {
    vi.spyOn(window, "localStorage", "get").mockReturnValue({
      length: 0,
      key: () => null,
      getItem: () => null,
      removeItem: () => {},
      clear: () => {},
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    create("one");
    change("one", "Kept for now");
    expect(isSaved("one")).toBe(false);
    expect(textOf("one")).toBe("Kept for now");
    deleteProject("one");
    expect(readProject("one")).toBeNull();
  });
});
