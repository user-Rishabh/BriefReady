import { cn } from "@/lib/utils";

interface StepLayoutProps {
  /** Said by screen readers. The step bar shows it on screen. */
  title: string;
  /** What to do now, or what the button does. */
  hint: React.ReactNode;
  action: React.ReactNode;
  /** Keeps the hint and the button in one row on phones. */
  compact?: boolean;
  children: React.ReactNode;
}

/** One step fills the window. Its content scrolls inside, so the main button is always in sight. */
export function StepLayout({ title, hint, action, compact = false, children }: StepLayoutProps) {
  return (
    <>
      <h2 className="sr-only">{title}</h2>
      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t bg-card px-5 py-3 sm:px-8">
        <div className={cn("min-w-0 flex-1 text-[0.9375rem] text-muted-foreground", !compact && "basis-60")}>{hint}</div>
        <div className={cn("flex flex-wrap items-center gap-2", !compact && "max-sm:w-full max-sm:[&>*]:flex-1")}>{action}</div>
      </div>
    </>
  );
}
