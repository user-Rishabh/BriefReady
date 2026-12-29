"use client";

import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface TextFormProps {
  label: string;
  initial?: string;
  saveLabel?: string;
  /** Adds a choice below the text. */
  choice?: { label: string; initial: string; options: { value: string; label: string }[] };
  onSave: (text: string, choice: string) => void;
  onCancel: () => void;
}

/** One text field that cannot be saved empty. */
export function TextForm({ label, initial = "", saveLabel = "Save changes", choice, onSave, onCancel }: TextFormProps) {
  const id = useId();
  const [text, setText] = useState(initial);
  const [selected, setSelected] = useState(choice?.initial ?? "");
  const [error, setError] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim() === "") {
      setError(true);
      return;
    }
    onSave(text.trim(), selected);
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-3 py-1">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Textarea
          id={id}
          autoFocus
          rows={2}
          maxLength={500}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(false);
          }}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-2"
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-destructive">
            Write something first.
          </p>
        )}
      </div>
      {choice && (
        <div>
          <Label htmlFor={`${id}-choice`}>{choice.label}</Label>
          <Select
            id={`${id}-choice`}
            className="mt-2"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            {choice.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          {saveLabel}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
