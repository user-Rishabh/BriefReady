import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { useOpenProject } from "@/components/project/project-shell";
import { Button } from "@/components/ui/button";
import { stagePath, stages, type StageKey } from "@/lib/stages";

interface StagePageProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

/** The heading of one step, and its content. */
export function StagePage({ title, description, children }: StagePageProps) {
  return (
    <div className="mt-9 max-w-3xl">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-2 leading-relaxed text-muted-foreground">{description}</p>
      {children}
    </div>
  );
}

interface StageSectionProps {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}

export function StageSection({ id, title, description, children }: StageSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-10">
      <h3 id={`${id}-title`} className="text-xl font-semibold">
        {title}
      </h3>
      {description && <p className="mt-1 leading-relaxed text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}

interface StageFooterProps {
  stage: StageKey;
  /** Says what the button does. */
  hint: string;
  /** The way forward. Left out on the last step. */
  children?: React.ReactNode;
}

/** The end of every step: back on the left, forward on the right. */
export function StageFooter({ stage, hint, children }: StageFooterProps) {
  const { id } = useOpenProject();
  const previous = stages[stages.findIndex(({ key }) => key === stage) - 1];

  return (
    <div className="mt-12 border-t pt-6">
      <p className="leading-relaxed text-muted-foreground">{hint}</p>
      <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {previous ? (
          <Button asChild variant="ghost" className="sm:-ml-4">
            <Link href={stagePath(id, previous.key)}>
              <ArrowLeft aria-hidden="true" />
              Back to {previous.label}
            </Link>
          </Button>
        ) : (
          <span />
        )}
        {children}
      </div>
    </div>
  );
}
