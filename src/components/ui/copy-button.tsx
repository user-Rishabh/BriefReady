"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

interface CopyButtonProps {
  label: string;
  getText: () => string;
  /** Runs only when the text has reached the clipboard. */
  onCopied?: () => void;
  variant?: "default" | "outline";
  disabled?: boolean;
}

export function CopyButton({ label, getText, onCopied, variant = "outline", disabled }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(getText());
      setState("copied");
      onCopied?.();
    } catch {
      setState("failed");
    }
  }

  return (
    <Button type="button" size="sm" variant={variant} disabled={disabled} onClick={() => void copy()}>
      {state === "copied" ? <Check aria-hidden="true" className="animate-pop" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">
        {state === "copied" ? "Copied" : state === "failed" ? "Copying was blocked by the browser" : label}
      </span>
    </Button>
  );
}
