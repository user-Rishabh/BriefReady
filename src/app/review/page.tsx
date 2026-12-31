"use client";

import { useEffect, useRef, useState } from "react";
import { Agreement } from "@/components/project/agreement";
import { Button } from "@/components/ui/button";
import { api, type Portal } from "@/lib/collaboration";

export default function ReviewPage() {
  const [page, setPage] = useState<Portal>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = useRef("");
  const started = useRef(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function open() {
      const raw = location.hash.slice(1);
      if (raw) {
        history.replaceState(null, "", location.pathname);
        sessionStorage.removeItem("br-review");
        const result = await api<{ session: string }>("/exchange", { token: raw });
        sessionStorage.setItem("br-review", result.session);
      }
      token.current = sessionStorage.getItem("br-review") || "";
      setPage(await api<Portal>("/portal", undefined, token.current));
    }
    open().catch((e) => setError(e.message));
  }, []);
  async function act(path = "", body?: Record<string, string>) {
    if (!page || busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<Portal>(
        "/portal" + path,
        body ? { ...body, version: page.version, revision: page.revision } : undefined,
        token.current,
      );
      setPage(next);
      if (body?.item) setDrafts({ ...drafts, [body.item]: "" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const approved = page?.approvals.some((a) => a.role === "client");
  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-14">
      <div className="mb-8 flex items-center justify-between border-b pb-4">
        <div className="flex items-center gap-2.5">
          <strong className="font-serif text-xl font-bold tracking-tight">BriefReady</strong>
          <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            Client Review Portal
          </span>
        </div>
        {page && (
          <Button disabled={busy} variant="outline" onClick={() => act()}>
            Refresh
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="sticky top-2 z-10 my-4 rounded border bg-card p-4 text-destructive">
          {error}
        </p>
      )}
      {!page && !error && <p>Opening your review…</p>}
      {page && (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {page.mode === "read"
              ? "View only"
              : "Respond to any item or leave it open. Your replies go to the freelancer for review."}
          </p>
          <Agreement
            {...page}
            render={(i) => {
              if (page.mode === "read" || approved) return null;
              const text = drafts[i.id] || "";
              const send = (action: string) => act("/reply", { action, item: i.id, text });
              return (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-primary">
                    {page.answers.includes(i.id) ? "Response sent · Add another" : "Respond"}
                  </summary>
                  <textarea
                    aria-label={"Response for " + i.text}
                    className="my-3 w-full rounded-md border border-border bg-card px-3.5 py-2.5 text-sm transition-colors placeholder:text-muted-foreground hover:border-input focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
                    maxLength={4000}
                    value={text}
                    onChange={(e) => setDrafts({ ...drafts, [i.id]: e.target.value })}
                    placeholder="Your answer or requested changes"
                  />
                  <div className="flex flex-wrap gap-2">
                    {i.kind === "proposal" && (
                      <>
                        <Button disabled={busy} onClick={() => send("accept")}>
                          Accept proposal
                        </Button>
                        <Button variant="outline" disabled={busy} onClick={() => send("reject")}>
                          Reject proposal
                        </Button>
                      </>
                    )}
                    <Button disabled={busy || !text.trim()} onClick={() => send("clarify")}>
                      Send clarification
                    </Button>
                    <Button variant="outline" disabled={busy || !text.trim()} onClick={() => send("change")}>
                      Request changes
                    </Button>
                  </div>
                </details>
              );
            }}
          />
          {page.mode === "approve" && !approved && (
            <Button
              className="mt-5"
              disabled={busy}
              onClick={() => {
                if (confirm("Approve the included scope in version " + page.version + "?"))
                  void act("/approve", {});
              }}
            >
              Approve version {page.version}
            </Button>
          )}
        </>
      )}
    </main>
  );
}
