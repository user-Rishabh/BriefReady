import { date, sections, type Approval, type Scope, type Item, type Kind } from "@/lib/collaboration";

export function Agreement({
  scope,
  version,
  approvals,
  render,
}: {
  scope: Scope;
  version: number;
  approvals: Approval[];
  render?: (item: Item) => React.ReactNode;
}) {
  return (
    <article className="space-y-5 break-words">
      <header className="border-b pb-5">
        <p className="text-sm font-semibold text-primary">Project scope agreement · Version {version}</p>
        <h1 className="my-3 font-serif text-4xl">{scope.title}</h1>
        <p className="whitespace-pre-wrap">{scope.overview}</p>
      </header>
      {(Object.keys(sections) as Kind[]).map((kind) => {
        const items = scope.items.filter((i) => i.kind === kind);
        if (!items.length && !["included", "excluded", "client", "freelancer", "unclear"].includes(kind))
          return null;
        return (
          <section key={kind}>
            <h2 className="mb-2 text-lg font-bold">{sections[kind]}</h2>
            {!items.length && <p className="text-sm text-muted-foreground">None listed</p>}
            {items.map((i) => (
              <div className="mb-3 rounded-lg border bg-card p-4" key={i.id}>
                <p className="whitespace-pre-wrap">{i.text}</p>
                {i.preview?.map((block, n) => (
                  <div className="my-3 rounded-lg border bg-background p-4" key={n}>
                    <strong>{block.heading}</strong>
                    {block.lines.map((line, j) => (
                      <p key={j} className="mt-2 rounded border bg-card p-2 text-sm">
                        {line}
                      </p>
                    ))}
                  </div>
                ))}
                {render?.(i)}
              </div>
            ))}
          </section>
        );
      })}
      <footer className="rounded-lg bg-secondary p-4">
        <strong>{approvals.length === 2 ? "Mutually approved" : "Awaiting approval"}</strong>
        {approvals.map((a) => (
          <p className="capitalize" key={a.role}>
            {a.role} approved · {date(a.at)}
          </p>
        ))}
        <p className="mt-2 text-sm">
          Approval covers this version only. Open questions and proposals remain outside confirmed work. This is a
          project scope record and has no legal contract function.
        </p>
      </footer>
    </article>
  );
}
