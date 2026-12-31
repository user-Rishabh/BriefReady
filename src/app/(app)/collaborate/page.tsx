"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Agreement } from "@/components/project/agreement";
import { useProjectList } from "@/hooks/use-projects";
import { isOutdated } from "@/lib/brief";
import { isBlueprintOutdated } from "@/lib/blueprint";
import {
  api,
  applyClarification,
  date,
  draftFrom,
  label,
  newItem,
  pending,
  sections,
  verifyImport,
  type Account,
  type Activity,
  type Kind,
  type RecordData,
  type Scope,
} from "@/lib/collaboration";
import type { Project } from "@/types/project";

const input =
  "h-10 min-w-0 w-full rounded-md border border-border bg-card px-3 text-sm transition-colors placeholder:text-muted-foreground hover:border-input focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20";
const card = "space-y-4 rounded-lg border bg-card p-5";
const row = "flex flex-wrap items-center gap-3";
const title = "font-serif text-xl font-bold tracking-tight";
const modes: Record<string, string> = {
  read: "View only",
  respond: "View and respond",
  approve: "Respond and approve",
};

export default function Collaboration() {
  const [account, setAccount] = useState<Account | null>();
  const [record, setRecord] = useState<RecordData>();
  const [localId, setLocalId] = useState("");
  const projects = useProjectList();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(false);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function list() {
    setAccount(await api<Account>("/projects"));
  }
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("local") || "";
    api<Account>("/projects")
      .then(setAccount)
      .catch(() => setAccount(null))
      .finally(() => setLocalId(id));
  }, []);
  const chosen = projects?.find((p) => p.id === localId);
  const saved = account?.projects.find((p) => p.source === localId);
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-8 sm:px-8 sm:py-9">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-tight">Client reviews</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Share project scopes privately and collect client replies or approvals.
          </p>
        </div>
        {account && (
          <div className={row}>
            <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              Freelancer account
            </span>
            {account.email === "demo@briefready.test" && (
              <span className="rounded-sm border border-unclear/25 bg-unclear-surface px-2 py-0.5 text-xs font-medium text-unclear">
                Demo
              </span>
            )}
            <span className="text-sm text-muted-foreground">{account.email}</span>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("/logout", {});
                  location.replace("/collaborate");
                })
              }
            >
              Sign out
            </Button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="sticky top-2 z-20 rounded-lg border bg-card p-4 text-destructive">
          {error}
        </p>
      )}
      {account === undefined ? (
        <p>Checking your session…</p>
      ) : !account ? (
        <form
          className={card + " mx-auto max-w-md"}
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await api(register ? "/register" : "/login", data);
              await list();
            });
          }}
        >
          <h2 className={title}>{register ? "Create a freelancer account" : "Freelancer sign-in"}</h2>
          <p className="text-sm text-muted-foreground">
            Keep shared versions and client replies in your account. Clients only need a review link.
          </p>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Email</span>
            <input required name="email" type="email" autoComplete="email" className={input} />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Password · 12 or more characters</span>
            <input
              required
              name="password"
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
              className={input}
            />
          </label>
          <div className={row}>
            <Button disabled={busy}>{register ? "Create account" : "Sign in"}</Button>
            <Button
              variant="outline"
              type="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const demo = { email: "demo@briefready.test", password: "briefready-demo-123" };
                  try {
                    await api("/login", demo);
                  } catch {
                    await api("/register", demo);
                  }
                  await list();
                })
              }
            >
              Enter demo account
            </Button>
            <Button variant="ghost" type="button" onClick={() => setRegister(!register)}>
              {register ? "Sign in instead" : "Create account"}
            </Button>
          </div>
          <p className="border-t pt-3 text-xs text-muted-foreground">
            Demo account: <span className="font-medium text-foreground">demo@briefready.test</span> /{" "}
            <span className="font-medium text-foreground">briefready-demo-123</span>
          </p>
        </form>
      ) : record ? (
        <Workspace
          key={record.id}
          data={record}
          set={setRecord}
          run={run}
          busy={busy}
          local={projects?.find((p) => p.id === record.document.id)}
          back={() =>
            run(async () => {
              await list();
              setRecord(undefined);
            })
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <section className={card}>
            <div>
              <h2 className={title}>Account-saved projects</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Published versions and client review links live here.
              </p>
            </div>
            {!account.projects.length && <p>No projects imported yet.</p>}
            {account.projects.map((p) => (
              <button
                className={
                  "flex w-full items-center justify-between rounded-md border p-4 text-left hover:bg-secondary " +
                  (saved?.id === p.id ? "border-primary" : "")
                }
                key={p.id}
                disabled={busy}
                onClick={() => run(async () => setRecord(await api<RecordData>("/projects/" + p.id)))}
              >
                <strong>{p.name || "Untitled project"}</strong>{" "}
                {p.version ? "Version " + p.version : "Private draft"} →
              </button>
            ))}
          </section>
          <section className={card}>
            <h2 className={title}>Import from this browser</h2>
            <p>
              Save a private copy, including your request, analysis, notes and edits, to {account.email}. Your
              original stays on this device. Nothing is shared until you publish and create a link.
            </p>
            <select
              className={input}
              aria-label="Local project"
              value={localId}
              onChange={(e) => setLocalId(e.target.value)}
            >
              <option value="">Choose project</option>
              {projects?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || p.id}
                </option>
              ))}
            </select>
            {saved ? (
              <p>Already imported. Open the saved project to compare versions.</p>
            ) : (
              <Button
                disabled={busy || !chosen}
                onClick={() =>
                  run(async () => {
                    if (!chosen) return;
                    const copy = await api<RecordData>("/projects", { document: chosen });
                    verifyImport(chosen, copy.document);
                    setRecord(copy);
                  })
                }
              >
                Import private copy
              </Button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

type Props = {
  data: RecordData;
  set: (p: RecordData) => void;
  local?: Project;
  busy: boolean;
  back: () => void;
  run: (fn: () => Promise<void>) => Promise<void>;
};

function Workspace({ data: p, set, local, busy, back, run }: Props) {
  const base = "/projects/" + p.id;
  const latest = p.versions[0];
  const [document, saveDoc] = useState(p.document);
  const [draft, edit] = useState<Scope>(() => latest?.scope || draftFrom(p.document));
  const [tab, select] = useState(latest ? "Inbox" : "Prepare");
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState("read");
  const [days, setDays] = useState(7);
  const [conflict, compare] = useState<RecordData>();
  const [review, setReview] = useState<Record<string, string>>({});
  const [dirty, mark] = useState(false);
  const [clock, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(timer);
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);
  const modify = (s: Scope) => {
    edit(s);
    mark(true);
  };
  const approvals = (v: number) =>
    p.events.filter((e) => e.version === v && e.kind === "Approved").map((e) => ({ role: e.data.role, at: e.at }));
  const replies = p.events.filter((e) => e.kind === "Response");
  const unanswered =
    latest?.scope.items.filter(
      (i) =>
        ["question", "proposal", "missing", "unclear"].includes(i.kind) &&
        !replies.some((e) => e.version === p.version && e.data.item === i.id),
    ) || [];
  function change(path: string, fields: object = {}) {
    return run(async () => {
      const result = await api<RecordData>(base + path, { revision: p.revision, ...fields });
      if (result.token) setUrl(location.origin + "/review#" + result.token);
      if (path.includes("/revoke")) setUrl("");
      set(result);
      if (result.version !== p.version) {
        edit(result.versions[0].scope);
        saveDoc(result.document);
        mark(false);
        select("Agreement");
      }
    });
  }
  function refresh() {
    return run(async () => {
      const next = await api<RecordData>(base);
      if (next.version !== p.version && dirty) {
        compare(next);
        return;
      }
      if (next.version !== p.version) {
        edit(next.versions[0].scope);
        saveDoc(next.document);
      }
      set(next);
    });
  }
  function startFrom(doc: Project) {
    if (
      confirm(
        "Replace the working draft with this brief? Published versions and browser originals will stay available.",
      )
    ) {
      saveDoc(doc);
      modify(draftFrom(doc));
      select("Prepare");
    }
  }
  function convert(event: Activity) {
    const text = prompt(
      "Review the wording to add to the brief and included work.",
      event.data.text || event.data.label,
    )?.trim();
    if (!text) return;
    saveDoc(applyClarification(document, text));
    modify({ ...draft, items: [...draft.items, newItem("included", text)] });
    select("Prepare");
  }
  const tabs = ["Prepare", "Share", "Inbox", "Agreement", "History"];
  const stale = isOutdated(document) || !!(document.blueprint && isBlueprintOutdated(document));
  return (
    <>
      <div className={row}>
        <Button
          variant="outline"
          onClick={() => {
            if (!dirty || confirm("Discard unpublished edits?")) back();
          }}
        >
          Projects
        </Button>
        <h2 className={title}>{p.document.name || "Untitled"}</h2>
        <span>{latest ? "Version " + p.version : "Private draft"}</span>
        <Button disabled={busy} variant="outline" onClick={refresh}>
          Refresh activity
        </Button>
      </div>
      <nav className={row}>
        {tabs.map((t) => (
          <Button
            key={t}
            disabled={!latest && t !== "Prepare"}
            variant={tab === t ? "default" : "outline"}
            onClick={() => select(t)}
          >
            {t}
            {t === "Inbox" ? " (" + replies.filter((e) => pending(e, p.events)).length + ")" : ""}
          </Button>
        ))}
      </nav>
      {dirty && (
        <p role="status" className="rounded bg-unclear-surface p-3">
          Unpublished edits are held in this tab. Publish to save them as a new agreement version.
        </p>
      )}
      {conflict && (
        <section className={card}>
          <h2>A newer version is available. Compare before continuing.</h2>
          <Agreement scope={conflict.versions[0].scope} version={conflict.version} approvals={[]} />
          <Button
            onClick={() => {
              if (confirm("Discard this draft and load the latest version?")) {
                set(conflict);
                edit(conflict.versions[0].scope);
                saveDoc(conflict.document);
                compare(undefined);
                mark(false);
              }
            }}
          >
            Load latest version
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              set(conflict);
              compare(undefined);
            }}
          >
            Keep my draft for manual reconciliation
          </Button>
        </section>
      )}
      {tab === "Prepare" && (
        <section className={card}>
          <h2 className={title}>Prepare client scope</h2>
          <p>
            Review each line. Remove anything private or unnecessary. Only these fields and the illustrated
            proposals below will appear to clients.
          </p>
          <details>
            <summary className="cursor-pointer font-semibold">Private project and browser comparison</summary>
            <p className="my-3 whitespace-pre-wrap">{p.document.request}</p>
            <p>Saved brief · {p.document.updatedAt}</p>
            {p.document.brief?.entries
              .filter((x) => !x.removed)
              .map((x) => (
                <p className="my-1" key={x.id}>
                  {x.text}
                </p>
              ))}
            <Button variant="outline" onClick={() => startFrom(p.document)}>
              Use saved brief
            </Button>
            {local && (
              <>
                <p className="mt-4">Browser brief · {local.updatedAt}</p>
                {local.brief?.entries
                  .filter((x) => !x.removed)
                  .map((x) => (
                    <p className="my-1" key={x.id}>
                      {x.text}
                    </p>
                  ))}
                <Button
                  disabled={local.request !== p.document.request}
                  variant="outline"
                  onClick={() => startFrom(local)}
                >
                  Use browser brief
                </Button>
              </>
            )}
          </details>
          {stale && (
            <p className="text-destructive">
              Brief or Blueprint is outdated. Update it in the original project and use the updated browser brief
              before sharing.
            </p>
          )}
          <label className="block">
            Project name
            <input
              className={input}
              value={draft.title}
              onChange={(e) => modify({ ...draft, title: e.target.value })}
            />
          </label>
          <label className="block">
            Overview
            <textarea
              className={input}
              value={draft.overview}
              placeholder="What will this project accomplish?"
              onChange={(e) => modify({ ...draft, overview: e.target.value })}
            />
          </label>
          {draft.items.map((item, index) => {
            const update = (patch: Partial<typeof item>) =>
              modify({ ...draft, items: draft.items.map((i, n) => (n === index ? { ...i, ...patch } : i)) });
            return (
              <div className="grid gap-2 border-t pt-3 sm:grid-cols-[13rem_1fr_auto]" key={item.id}>
                <select
                  className={input + " self-start"}
                  value={item.kind}
                  disabled={item.kind === "proposal"}
                  aria-label={"Section " + (index + 1)}
                  onChange={(e) => update({ kind: e.target.value as Kind })}
                >
                  {Object.entries(sections)
                    .filter(([k]) => k !== "proposal" || item.kind === k)
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                </select>
                <div>
                  <textarea
                    aria-label={"Scope item " + (index + 1)}
                    className={input}
                    value={item.text}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                  {item.preview?.map((b, n) => (
                    <p className="p-2 text-sm" key={n}>
                      <b>{b.heading}</b> · {b.lines.join(" · ")}
                    </p>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  onClick={() => modify({ ...draft, items: draft.items.filter((i) => i !== item) })}
                >
                  Remove
                </Button>
              </div>
            );
          })}
          <div className={row}>
            <Button
              variant="outline"
              onClick={() => modify({ ...draft, items: [...draft.items, newItem("question")] })}
            >
              + Add item
            </Button>
            <Button
              disabled={
                busy ||
                !!conflict ||
                stale ||
                !draft.title.trim() ||
                !draft.overview.trim() ||
                !draft.items.length ||
                draft.items.some((i) => !i.text.trim())
              }
              onClick={() => {
                if (
                  confirm(
                    "Publish these reviewed items to all active links? Both parties will need to approve this version.",
                  )
                )
                  void change("/publish", { document, scope: draft });
              }}
            >
              Publish version {p.version + 1}
            </Button>
          </div>
        </section>
      )}
      {tab === "Share" && (
        <section className={card}>
          <h2 className={title}>Share published scope</h2>
          <p>
            Anyone with a link can use its permissions on the current and future published versions. Send
            privately. Revoke old links when access changes.
          </p>
          <div className={row}>
            <select
              aria-label="Link permission"
              className={input + " sm:max-w-64"}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              {Object.entries(modes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <label>
              Days{" "}
              <input
                type="number"
                className="w-20 rounded border p-2"
                min={1}
                max={90}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </label>
            <Button
              disabled={busy || dirty || days < 1 || days > 90}
              onClick={() => change("/links", { mode, days })}
            >
              Create link
            </Button>
          </div>
          {url && (
            <div className="space-y-2 rounded bg-secondary p-4">
              <p>Copy now. This link is shown once.</p>
              <input className={input} readOnly value={url} onFocus={(e) => e.target.select()} />
              <Button
                onClick={() =>
                  run(async () => {
                    await navigator.clipboard.writeText(url);
                    alert("Link copied");
                  })
                }
              >
                Copy link
              </Button>
              <a className="ml-4 underline" href={url} target="_blank" rel="noreferrer">
                Open review
              </a>
              {url.startsWith("http://") && <p>Local testing only. Other devices need a hosted HTTPS address.</p>}
            </div>
          )}
          {p.links.map((l) => (
            <div className={row + " border-t pt-3"} key={l.id}>
              <strong>{modes[l.mode]}</strong>
              {l.revoked ? (
                "Revoked"
              ) : l.expires * 1000 <= clock ? (
                "Expired"
              ) : (
                <>
                  Expires {date(l.expires)}
                  <Button variant="outline" disabled={busy} onClick={() => change("/links/" + l.id + "/revoke")}>
                    Revoke
                  </Button>
                </>
              )}
            </div>
          ))}
        </section>
      )}
      {tab === "Inbox" && (
        <div className="space-y-4">
          <details className={card}>
            <summary className="cursor-pointer font-semibold">{unanswered.length} awaiting client input</summary>
            {unanswered.map((i) => (
              <p key={i.id}>{i.text}</p>
            ))}
          </details>
          <h2 className={title}>Client responses</h2>
          {!replies.length && <p>No responses yet. Refresh activity to check for updates.</p>}
          {replies.map((e) => {
            const decision = p.events.find((d) => d.data.response === e.id);
            return (
              <section className={card} key={e.id}>
                <p className="text-sm">
                  Version {e.version} · {date(e.at)} ·{" "}
                  {decision ? label(decision.data.action) : "Awaiting your review"}
                </p>
                <h3 className="font-semibold">{e.data.label}</h3>
                <p className="whitespace-pre-wrap">
                  <strong>
                    {
                      {
                        accept: "Proposal accepted",
                        reject: "Proposal rejected",
                        change: "Changes requested",
                        clarify: "Clarification",
                      }[e.data.action]
                    }
                  </strong>{" "}
                  {e.data.text}
                </p>
                {!decision ? (
                  <>
                    <div className={row}>
                      {["accepted", "rejected"].map((action) => (
                        <Button
                          key={action}
                          disabled={busy}
                          variant="outline"
                          onClick={() => change("/review", { response: e.id, action })}
                        >
                          {action === "accepted" ? "Accept clarification" : "Reject"}
                        </Button>
                      ))}
                    </div>
                    <input
                      className={input}
                      placeholder="Ask a follow-up question"
                      value={review[e.id] || ""}
                      onChange={(x) => setReview({ ...review, [e.id]: x.target.value })}
                    />
                    <Button
                      disabled={busy || dirty || !review[e.id]?.trim()}
                      onClick={() => {
                        if (confirm("Publish this question in a new version for all active links?"))
                          void change("/review", { response: e.id, action: "follow_up", question: review[e.id] });
                      }}
                    >
                      Publish follow-up
                    </Button>
                  </>
                ) : (
                  decision.data.action === "accepted" &&
                  document.brief &&
                  e.data.action !== "reject" && (
                    <Button variant="outline" onClick={() => convert(e)}>
                      Add reviewed requirement to brief draft
                    </Button>
                  )
                )}
              </section>
            );
          })}
        </div>
      )}
      {tab === "Agreement" && latest && (
        <div className="mx-auto max-w-3xl space-y-4">
          <Agreement scope={latest.scope} version={p.version} approvals={approvals(p.version)} />
          {!approvals(p.version).some((a) => a.role === "freelancer") && (
            <Button
              disabled={busy || dirty}
              onClick={() => {
                if (confirm("Approve scope version " + p.version + " as the freelancer?"))
                  void change("/approve", { version: p.version });
              }}
            >
              Approve as freelancer · Version {p.version}
            </Button>
          )}
        </div>
      )}
      {tab === "History" && (
        <section className={card}>
          <h2 className={title}>Published versions</h2>
          {p.versions.map((v) => (
            <details key={v.version}>
              <summary className="cursor-pointer font-semibold">
                Version {v.version} · {date(v.at)}
              </summary>
              <Agreement scope={v.scope} version={v.version} approvals={approvals(v.version)} />
            </details>
          ))}
          <h2 className={title}>Activity</h2>
          {p.events.map((e) => (
            <p className="border-t pt-3" key={e.id}>
              V{e.version} · {date(e.at)} · <b>{e.kind}</b> {label(e.data.role || e.data.mode || e.data.action)}{" "}
              {e.data.label || e.data.question}
            </p>
          ))}
        </section>
      )}
    </>
  );
}
