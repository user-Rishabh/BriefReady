"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, Printer, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  buildClientPreviewData,
  generateStandalonePreviewHtml,
  previewFilename,
} from "@/lib/client-preview-export";
import type { Project } from "@/types/project";

interface SharePreviewDialogProps {
  project: Project;
  onClose: () => void;
}

export function SharePreviewDialog({ project, onClose }: SharePreviewDialogProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const data = buildClientPreviewData(project);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handlePrint = () => {
    setNotice(null);
    const html = generateStandalonePreviewHtml(project);
    const win = window.open("", "_blank");
    if (!win) {
      setNotice("Pop-up was blocked by your browser. Use Download HTML instead, then open and print it.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleDownloadHtml = () => {
    setNotice(null);
    const html = generateStandalonePreviewHtml(project);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = previewFilename(data.title);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-lg border bg-background shadow-lg">
        <div className="flex items-center justify-between gap-3 border-b bg-card px-5 py-3.5">
          <div>
            <h3 id="share-preview-title" className="text-base font-bold">
              Share Client Preview
            </h3>
            <p className="text-xs text-muted-foreground">
              Read-only summary you can print as PDF or send as a standalone HTML file.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          {!project.blueprint ? (
            <div className="space-y-3 rounded-lg border border-dashed bg-muted/40 p-4">
              <p className="text-muted-foreground">
                Build your Visual Blueprint first so we can include confirmed sections, unresolved holes, and any
                proposed options in the client preview.
              </p>
              <Button asChild size="sm" onClick={onClose}>
                <Link href={`/projects/${project.id}/blueprint`}>Open Visual Blueprint</Link>
              </Button>
            </div>
          ) : (
            <>
              {data.outdated && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-unclear/30 bg-unclear-surface p-3 text-xs text-unclear"
                >
                  <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-semibold">This preview may be outdated</p>
                    <p>
                      Your reviewed requirements changed after the Visual Blueprint was last built.{" "}
                      <Link
                        href={`/projects/${project.id}/blueprint`}
                        onClick={onClose}
                        className="font-semibold underline"
                      >
                        Refresh in Visual Blueprint
                      </Link>{" "}
                      before exporting so everything matches.
                    </p>
                  </div>
                </div>
              )}

              <div className="rounded-lg border bg-card p-3.5 text-xs">
                <p className="font-semibold text-foreground">Included in this client preview:</p>
                <ul className="mt-2 grid grid-cols-2 gap-1.5 text-muted-foreground">
                  <li>{data.confirmed.length} Confirmed requirements</li>
                  <li>{data.unclear.length} Needs clarification</li>
                  <li>{data.missing.length} Missing details</li>
                  <li>{data.proposals.length} Proposed options</li>
                </ul>
                <p className="mt-2.5 border-t pt-2 text-muted-foreground">
                  Private notes, unselected suggestions, and internal notes are automatically excluded.
                </p>
              </div>

              {notice && (
                <p role="alert" className="rounded-md bg-unclear-surface px-3 py-2 text-xs text-unclear">
                  {notice}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={handlePrint}>
                  <Printer aria-hidden="true" className="size-4" />
                  Print / Save as PDF
                </Button>
                <Button type="button" onClick={handleDownloadHtml}>
                  <Download aria-hidden="true" className="size-4" />
                  Download HTML
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
