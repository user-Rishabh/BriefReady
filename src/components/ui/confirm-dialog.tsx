"use client";

import { useEffect, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DialogAction {
  label: string;
  onSelect: () => void;
}

interface ConfirmDialogProps {
  title: string;
  children: React.ReactNode;
  /** The first action is shown as the main one. */
  actions?: DialogAction[];
  closeLabel?: string;
  wide?: boolean;
  onClose: () => void;
}

/** Render it to open it. Escape and Cancel close it without doing anything. */
export function ConfirmDialog({ title, children, actions = [], closeLabel = "Cancel", wide = false, onClose }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-2.5rem)] rounded-lg border border-border bg-card p-6 text-foreground shadow-lg backdrop:bg-foreground/30",
        wide ? "max-w-2xl" : "max-w-lg",
      )}
    >
      <h2 id={titleId} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-2 max-h-[60dvh] space-y-3 overflow-y-auto leading-relaxed break-words text-muted-foreground">
        {children}
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <Button type="button" variant={actions.length > 0 ? "ghost" : "outline"} onClick={onClose}>
          {closeLabel}
        </Button>
        {[...actions].reverse().map(({ label, onSelect }) => (
          <Button
            key={label}
            type="button"
            variant={label === actions[0].label ? "default" : "outline"}
            onClick={() => {
              onClose();
              onSelect();
            }}
          >
            {label}
          </Button>
        ))}
      </div>
    </dialog>
  );
}
