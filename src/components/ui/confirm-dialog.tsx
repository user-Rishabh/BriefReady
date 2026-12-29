"use client";

import { useEffect, useId, useRef } from "react";

import { Button } from "@/components/ui/button";

export interface DialogAction {
  label: string;
  onSelect: () => void;
}

interface ConfirmDialogProps {
  title: string;
  children: React.ReactNode;
  /** The first action is shown as the main one. */
  actions: DialogAction[];
  onClose: () => void;
}

/** Render it to open it. Escape and Cancel close it without doing anything. */
export function ConfirmDialog({ title, children, actions, onClose }: ConfirmDialogProps) {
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
      className="m-auto w-[calc(100%-2.5rem)] max-w-lg rounded-lg border border-input bg-card p-6 text-foreground backdrop:bg-foreground/40"
    >
      <h2 id={titleId} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-2 max-h-[50vh] space-y-3 overflow-y-auto leading-relaxed break-words text-muted-foreground">
        {children}
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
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
