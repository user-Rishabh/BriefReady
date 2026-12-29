const steps = [
  {
    title: "Submit the client request",
    description: "Paste the message from email, WhatsApp or anywhere else. The original wording is kept.",
  },
  {
    title: "Review what is clear and unclear",
    description: "Each point is marked Confirmed, Unclear or Missing. You check it and correct it.",
  },
  {
    title: "Prepare the project brief",
    description: "Confirmed points become the scope and the deliverables. Open points stay visibly open.",
  },
  {
    title: "Clarify details with the client",
    description: "Copy a ready message with your questions, send it yourself and approve the brief when it is right.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="border-t">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <h2 id="how-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
          How it works
        </h2>
        <ol className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="border-t border-foreground pt-4">
              <span aria-hidden="true" className="text-2xl font-bold">
                {index + 1}
              </span>
              <h3 className="mt-2 text-lg leading-snug font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
