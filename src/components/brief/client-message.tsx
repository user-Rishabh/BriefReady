"use client";

import { useEffect, useRef, useState } from "react";

import { AnalysisError } from "@/components/project/analysis-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AnalysisApiError, writeClientMessage } from "@/lib/analysis-api";
import { isMessageEdited, markCopied, messageBasis, messageInput } from "@/lib/brief";
import { cn } from "@/lib/utils";
import type { Brief, MessageLength } from "@/types/brief";

const lengths: { value: MessageLength; label: string }[] = [
  { value: "concise", label: "Concise" },
  { value: "detailed", label: "Detailed" },
];

interface ClientMessageProps {
  brief: Brief;
  onChange: (change: (brief: Brief) => Brief) => void;
}

export function ClientMessage({ brief, onChange }: ClientMessageProps) {
  const [length, setLength] = useState<MessageLength>("concise");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<{ reword: boolean } | null>(null);
  const [failure, setFailure] = useState<{ message: string; reword: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const message = brief.messages[length];
  const edited = isMessageEdited(message);
  const copiedCurrent = brief.copied?.length === length && brief.copied.basis === messageBasis(brief, length);
  const outdated = message.basis !== messageBasis(brief, length);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      setBusy(false);
    },
    [],
  );

  async function regenerate(reword: boolean) {
    const controller = new AbortController();
    controllerRef.current = controller;
    const basis = messageBasis(brief, length);
    setBusy(true);
    setFailure(null);
    setNotice(null);

    try {
      const result = await writeClientMessage(messageInput(brief), length, reword, controller.signal);
      if (controller.signal.aborted) return;
      onChange((current) => ({
        ...current,
        messages: {
          ...current.messages,
          [length]: { text: result.message, generated: result.message, source: result.source, basis },
        },
      }));
      setNotice(result.notice);
    } catch (error) {
      if (controller.signal.aborted) return;
      setFailure({
        message: error instanceof AnalysisApiError ? error.message : "The message could not be made. Try again.",
        reword,
      });
    }
    setBusy(false);
  }

  const request = (reword: boolean) => (edited ? setConfirming({ reword }) : void regenerate(reword));

  return (
    <div className="flex min-h-full flex-col">
      <fieldset disabled={busy} className="flex w-fit rounded-md border border-input bg-card p-1">
        <legend className="sr-only">Message length</legend>
        {lengths.map(({ value, label }) => (
          <label
            key={value}
            className={cn(
              "cursor-pointer rounded-sm px-4 py-1.5 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
              length === value && "bg-primary text-primary-foreground",
            )}
          >
            <input
              type="radio"
              name="message-length"
              value={value}
              checked={length === value}
              onChange={() => {
                setLength(value);
                setNotice(null);
                setFailure(null);
              }}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>

      {outdated && (
        <p className="mt-4 rounded-md bg-unclear-surface px-4 py-3 text-unclear">
          The brief or questions have changed since this message was made. Update it before you send it.
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-md bg-secondary px-4 py-3">
          {notice}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Label htmlFor="client-message">Message</Label>
        {edited ? <Badge>Edited by you</Badge> : message.source === "ai" && <Badge>Reworded by AI</Badge>}
      </div>
      <Textarea
        id="client-message"
        maxLength={6000}
        readOnly={busy}
        aria-busy={busy}
        value={message.text}
        onChange={(event) => {
          const text = event.target.value;
          onChange((current) => ({
            ...current,
            messages: { ...current.messages, [length]: { ...current.messages[length], text } },
          }));
        }}
        className="mt-2 min-h-48 flex-1 resize-none"
      />
      <p className="mt-2 text-sm text-muted-foreground">
        BriefReady never sends messages. Copy it and send it yourself.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton
          label="Copy message"
          variant={copiedCurrent ? "outline" : "default"}
          getText={() => message.text}
          onCopied={() => onChange((current) => markCopied(current, length))}
          disabled={busy || message.text.trim() === ""}
        />
        {(outdated || edited || message.source === "ai") && (
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => request(false)}>
            {outdated ? "Update message" : "Use standard message"}
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => request(true)}>
          {busy ? "Working" : "Reword with AI"}
        </Button>
      </div>

      <div role="alert">
        {failure && (
          <AnalysisError
            title="Your message was not changed"
            message={failure.message}
            retryable
            onRetry={() => request(failure.reword)}
          />
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title="Replace your edited message?"
          actions={[{ label: "Replace message", onSelect: () => void regenerate(confirming.reword) }]}
          onClose={() => setConfirming(null)}
        >
          <p>You have edited the {length} message. A new version will replace your text.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
