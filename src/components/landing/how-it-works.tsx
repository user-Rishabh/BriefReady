const steps = [
  {
    title: "Paste the client request",
    description: "Copy the message from email, WhatsApp or anywhere else. The original wording stays visible.",
  },
  {
    title: "Extract project requirements",
    description: "Pages, features, dates, limits and responsibilities are pulled out as separate points.",
  },
  {
    title: "Identify confirmed, unclear and missing information",
    description: "Confirmed and unclear points quote the client's exact words. Missing points show what nobody mentioned.",
  },
  {
    title: "Compare independent interpretations",
    description: "Three separate readings of the same request show where people would build different things.",
  },
  {
    title: "Resolve gaps and prepare the final brief",
    description: "Send the client a short list of questions, add their answers and finish with a brief you can both use.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[4fr_7fr] lg:gap-16 lg:py-28">
        <div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">
            From a messy message to a clear agreement, without hidden guesses.
          </p>
        </div>
        <ol>
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="grid grid-cols-[2.5rem_1fr] border-t py-6 first:border-t-0 first:pt-0 sm:grid-cols-[4rem_1fr]"
            >
              <span aria-hidden="true" className="text-2xl leading-tight font-bold tabular-nums">
                {index + 1}
              </span>
              <div>
                <h3 className="text-xl leading-snug font-semibold">{step.title}</h3>
                <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
