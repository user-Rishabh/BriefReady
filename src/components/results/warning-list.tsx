interface WarningListProps {
  title: string;
  warnings: { code: string; message: string }[];
}

export function WarningList({ title, warnings }: WarningListProps) {
  if (warnings.length === 0) return null;

  return (
    <section className="mt-9">
      <h4 className="text-lg font-semibold">{title}</h4>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
        {warnings.map((warning, index) => (
          <li key={`${warning.code}-${index}`}>{warning.message}</li>
        ))}
      </ul>
    </section>
  );
}
