import type { Project } from "@/types/project";

/**
 * Saves projects in this browser. Each project has its own key and holds all of its data, so
 * projects cannot mix and deleting one leaves nothing behind.
 */
const PREFIX = "briefready:project:";

/** Used only when the browser refuses to save, so that work is not lost until the page closes. */
const memory = new Map<string, string>();
const parsed = new Map<string, { raw: string; project: Project | null }>();
const listeners = new Set<() => void>();
let listCache: Project[] = [];

const keyOf = (id: string) => PREFIX + id;

function readRaw(key: string): string | null {
  const unsaved = memory.get(key);
  if (unsaved !== undefined) return unsaved;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse(raw: string): Project | null {
  try {
    const data = JSON.parse(raw) as Partial<Project> | null;
    const usable =
      data?.version === 1 &&
      typeof data.id === "string" &&
      typeof data.request === "string" &&
      Array.isArray(data.review) &&
      typeof data.extraction === "object" &&
      typeof data.classification === "object";
    return usable ? (data as Project) : null;
  } catch {
    return null;
  }
}

function readKey(key: string): Project | null {
  const raw = readRaw(key);
  if (raw === null) {
    parsed.delete(key);
    return null;
  }
  const cached = parsed.get(key);
  if (cached?.raw === raw) return cached.project;

  const project = parse(raw);
  // A project may only be read from its own key.
  const result = project && keyOf(project.id) === key ? project : null;
  parsed.set(key, { raw, project: result });
  return result;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function save(project: Project) {
  const key = keyOf(project.id);
  const raw = JSON.stringify(project);
  try {
    window.localStorage.setItem(key, raw);
    memory.delete(key);
  } catch {
    memory.set(key, raw);
  }
  notify();
}

export function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(PREFIX)) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function readProject(id: string): Project | null {
  return readKey(keyOf(id));
}

/** Newest first. Returns the same array until something changes. */
export function listProjects(): Project[] {
  const keys = new Set(memory.keys());
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(PREFIX)) keys.add(key);
    }
  } catch {
    // Storage is blocked. Only unsaved projects can be listed.
  }

  const projects = [...keys].map(readKey).filter((project) => project !== null);
  projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const unchanged =
    projects.length === listCache.length && projects.every((project, index) => project === listCache[index]);
  if (!unchanged) listCache = projects;
  return listCache;
}

export function createProject(
  content: Pick<Project, "name" | "request" | "extraction" | "classification" | "review">,
  id: string = crypto.randomUUID(),
): Project {
  const now = new Date().toISOString();
  const project: Project = { version: 1, id, createdAt: now, updatedAt: now, brief: null, ...content };
  save(project);
  return project;
}

/** Always changes the latest saved version. Does nothing if the project was deleted, even in another tab. */
export function updateProject(id: string, change: (project: Project) => Project) {
  const current = readProject(id);
  if (!current) return;
  const next = change(current);
  if (next === current) return;
  save({ ...next, id: current.id, request: current.request, updatedAt: new Date().toISOString() });
}

export function deleteProject(id: string) {
  const key = keyOf(id);
  memory.delete(key);
  parsed.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing was saved, so there is nothing to remove.
  }
  notify();
}

export function deleteAllProjects() {
  listProjects().forEach(({ id }) => deleteProject(id));
}

/** False when the browser refused to save the project. */
export function isSaved(id: string) {
  return !memory.has(keyOf(id));
}
