interface EmptyStateProps {
  title: string;
  children: React.ReactNode;
  /** The next thing to do. */
  action: React.ReactNode;
  as?: "h1" | "h2" | "h3";
}

export function EmptyState({ title, children, action, as: Heading = "h2" }: EmptyStateProps) {
  return (
    <div className="mt-8 rounded-lg border-2 border-dashed px-6 py-12 text-center">
      <Heading className="text-xl font-semibold">{title}</Heading>
      <div className="mx-auto mt-2 max-w-md leading-relaxed text-muted-foreground">{children}</div>
      <div className="mt-6">{action}</div>
    </div>
  );
}
