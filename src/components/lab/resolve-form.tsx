"use client";

import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { resolutionLabels } from "@/lib/lab";
import type { ResolutionKind } from "@/types/lab";

const choices: { kind: ResolutionKind; description: string }[] = [
  { kind: "client_confirmed", description: "Your client answered this, for example in a message or a call." },
  { kind: "my_decision", description: "You decided it yourself. It is never shown as something the client agreed to." },
];

interface ResolveFormProps {
  onSave: (kind: ResolutionKind, answer: string) => void;
  onCancel: () => void;
}

/** The answer has to be written. No interpretation can be picked, because none of them came from the client. */
export function ResolveForm({ onSave, onCancel }: ResolveFormProps) {
  const id = useId();
  const [kind, setKind] = useState<ResolutionKind | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!kind) return setError("Choose who decided this.");
    if (answer.trim() === "") return setError("Write the answer.");
    onSave(kind, answer.trim());
  }

  return (
    <form noValidate onSubmit={submit} className="max-w-2xl space-y-4">
      <fieldset>
        <legend className="font-semibold">Who decided this?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {choices.map((choice) => (
            <label
              key={choice.kind}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-4 has-checked:border-primary has-checked:bg-primary-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name={`${id}-kind`}
                checked={kind === choice.kind}
                onChange={() => {
                  setKind(choice.kind);
                  setError(null);
                }}
                className="mt-1 size-4 shrink-0 accent-primary"
              />
              <span>
                <span className="font-semibold">{resolutionLabels[choice.kind]}</span>
                <span className="block text-sm leading-relaxed text-muted-foreground">{choice.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor={`${id}-answer`}>{kind === "client_confirmed" ? "What did the client say?" : "What was decided?"}</Label>
        <Textarea
          id={`${id}-answer`}
          rows={2}
          maxLength={500}
          value={answer}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setAnswer(event.target.value);
            setError(null);
          }}
          className="mt-2"
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save and resolve</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
