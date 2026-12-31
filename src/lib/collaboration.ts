import { addEntry, changeContent, isCopy, projectTitle, visibleDeliverables, visibleQuestions } from "./brief";
import { selectedProposalsOf } from "./client-preview-export";
import { isReviewed } from "./review";
import type { Project } from "@/types/project";

export const sections = {
  included: "Included work",
  deliverable: "Deliverables",
  constraint: "Constraints",
  excluded: "Excluded from scope",
  freelancer: "Freelancer responsibilities",
  client: "Client responsibilities",
  unclear: "Still unresolved",
  missing: "Missing information",
  proposal: "Proposed solutions",
  question: "Questions for you",
};
export type Kind = keyof typeof sections;
export type Item = { id: string; text: string; kind: Kind; preview?: { heading: string; lines: string[] }[] };
export type Scope = { title: string; overview: string; items: Item[] };
export type Approval = { role: string; at: number };
export type Portal = {
  scope: Scope;
  version: number;
  revision: number;
  mode: string;
  answers: string[];
  approvals: Approval[];
};
export type Activity = { id: string; version: number; at: number; kind: string; data: Record<string, string> };
export type RecordData = {
  id: string;
  document: Project;
  version: number;
  revision: number;
  versions: { version: number; scope: Scope; at: number }[];
  events: Activity[];
  links: { id: string; expires: number; mode: string; revoked: boolean }[];
  token?: string;
};
export type Account = { email: string; projects: { id: string; source: string; name: string; version: number }[] };
export const date = (seconds: number) => new Date(seconds * 1000).toLocaleString();
export const newItem = (kind: Kind, text = ""): Item => ({ id: crypto.randomUUID(), kind, text });
export const label = (value?: string) => value?.replaceAll("_", " ") || "";
export const pending = (e: Activity, log: Activity[]) => !log.some((r) => r.data.response === e.id);

export function draftFrom(p: Project): Scope {
  const brief = p.brief;
  const scope: Scope = { title: projectTitle(p), overview: "", items: [] };
  if (!brief) return scope;
  const reviewed = new Set(p.review.filter((r) => isReviewed(r) && !r.removed).map((r) => r.original.id));
  const unselected = new Set(
    p.review
      .filter((r) => r.removed || (r.original.classification === "missing" && !isReviewed(r)))
      .map((r) => r.original.id),
  );
  const map: Record<string, Kind> = {
    scope: "included",
    exclusions: "excluded",
    constraints: "constraint",
    developer_responsibilities: "freelancer",
    client_responsibilities: "client",
  };
  for (const e of brief.entries) {
    if (e.removed || isCopy(e) || (unselected.has(e.id) && e.generated?.text === e.text)) continue;
    if (e.section === "overview" && e.status === "confirmed") {
      scope.overview += (scope.overview ? "\n" : "") + e.text;
      continue;
    }
    const confirmed =
      e.status === "confirmed" &&
      e.decided_by !== "user" &&
      (e.confirmed_by_user || reviewed.has(e.id) || !e.generated || e.decided_by === "client");
    const kind = confirmed ? map[e.section] || "unclear" : e.status === "not_specified" ? "missing" : "unclear";
    scope.items.push({ ...newItem(kind, e.text), id: "entry-" + e.id });
  }
  for (const d of visibleDeliverables(brief)) {
    if (scope.items.some((i) => i.id === "entry-" + d.entry.id && i.kind === "included"))
      scope.items.push({ ...newItem("deliverable", d.label), id: "delivery-" + d.id });
  }
  for (const q of visibleQuestions(brief)) {
    if (unselected.has(q.entry_id) && q.generated === q.question) continue;
    scope.items.push({ ...newItem("question", q.question), id: "ask-" + q.id });
  }
  for (const s of selectedProposalsOf(p)) {
    scope.items.push({
      kind: "proposal",
      id: "proposal-" + s.elementId,
      text: [s.proposal.title, s.proposal.summary, s.question].filter(Boolean).join("\n"),
      preview:
        s.alternative?.blocks.map((b) => ({
          heading: b.heading,
          lines: [...b.items, ...b.fields.map((f) => f.label + " — " + f.value)],
        })) || [],
    });
  }
  return scope;
}

// Only the explicit owner action adds a new reviewed line. Never replace an edited entry.
export function applyClarification(p: Project, text: string) {
  if (!p.brief || !text.trim()) throw new Error("A brief and reviewed wording are required.");
  return {
    ...changeContent(p, (b) => addEntry(b, "scope", text.trim(), "client")),
    updatedAt: new Date().toISOString(),
  };
}

export function verifyImport(local: Project, saved: Project) {
  const canonical = (value: unknown): string =>
    JSON.stringify(value, (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    );
  if (canonical(local) !== canonical(saved))
    throw new Error("Saved copy differs. The original remains in this browser.");
}

export async function api<T>(path: string, body?: unknown, session?: string): Promise<T> {
  const r = await fetch("/collab-api" + path, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: {
      "X-BriefReady": "1",
      "Content-Type": "application/json",
      ...(session ? { Authorization: "Bearer " + session } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.detail || data?.error?.message || "Service unavailable. Try again.");
  return data;
}
