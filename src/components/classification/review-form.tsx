"use client";

import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ItemEdits } from "@/lib/review";

interface ReviewFormProps {
  itemId: string;
  values: ItemEdits;
  onSave: (values: ItemEdits) => void;
  onCancel: () => void;
}

export function ReviewForm({ itemId, values, onSave, onCancel }: ReviewFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<ItemEdits>({ defaultValues: values });
  const classification = useWatch({ control, name: "classification" });
  const asksQuestion = classification !== "confirmed";

  return (
    <form
      noValidate
      className="max-w-2xl space-y-4 border-t pt-5"
      onSubmit={handleSubmit(({ classification, description, question }) =>
        onSave({ classification, description: description.trim(), question: question.trim() }),
      )}
    >
      <div>
        <Label htmlFor={`${itemId}-classification`}>Status</Label>
        <Select id={`${itemId}-classification`} className="mt-2" {...register("classification")}>
          <option value="confirmed">Confirmed</option>
          <option value="unclear">Unclear</option>
          <option value="missing">Missing</option>
        </Select>
      </div>
      <div>
        <Label htmlFor={`${itemId}-description`}>Description</Label>
        <Textarea
          id={`${itemId}-description`}
          rows={2}
          maxLength={500}
          className="mt-2"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? `${itemId}-description-error` : undefined}
          {...register("description", {
            validate: (value) => value.trim() !== "" || "Write a description.",
          })}
        />
        {errors.description && (
          <p id={`${itemId}-description-error`} role="alert" className="mt-1 text-sm font-medium text-destructive">
            {errors.description.message}
          </p>
        )}
      </div>
      {asksQuestion && (
        <div>
          <Label htmlFor={`${itemId}-question`}>Question for the client</Label>
          <Textarea
            id={`${itemId}-question`}
            rows={2}
            maxLength={300}
            className="mt-2"
            aria-invalid={errors.question ? true : undefined}
            aria-describedby={errors.question ? `${itemId}-question-error` : undefined}
            {...register("question", {
              validate: (value) => value.trim() !== "" || "Write a question for the client.",
            })}
          />
          {errors.question && (
            <p id={`${itemId}-question-error`} role="alert" className="mt-1 text-sm font-medium text-destructive">
              {errors.question.message}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          Save changes
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
