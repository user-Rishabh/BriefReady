const readings = [
  { who: "The client means", what: "Pay online and get a delivery date" },
  { who: "The designer draws", what: "A menu with a phone number" },
  { who: "The developer builds", what: "A simple order form" },
];

export function Problem() {
  return (
    <section aria-labelledby="problem-heading" className="border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-20">
        <div>
          <h2 id="problem-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
            One vague message, three different projects
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Client messages leave things out. Everyone fills the gaps with their own guess, and nobody notices until
            the work is done. Then come the wrong expectations, the arguments about price and the rework.
          </p>
        </div>
        <figure>
          <figcaption className="text-lg">
            The client writes: <mark className="rounded-sm bg-highlight px-1 text-foreground">“order cakes”</mark>
          </figcaption>
          <dl className="mt-4 divide-y border-y">
            {readings.map(({ who, what }) => (
              <div key={who} className="grid gap-x-4 py-4 sm:grid-cols-[11rem_1fr]">
                <dt className="text-muted-foreground">{who}</dt>
                <dd className="font-semibold">{what}</dd>
              </div>
            ))}
          </dl>
        </figure>
      </div>
    </section>
  );
}
