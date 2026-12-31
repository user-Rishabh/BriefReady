interface PageHeaderProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
