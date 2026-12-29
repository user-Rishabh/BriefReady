import Link from "next/link";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { NEW_ANALYSIS_PATH, siteConfig } from "@/lib/site";

/** Written by hand from the example request. */
const results = [
  { status: "confirmed", quote: "Home, menu and contact page", text: "Three named pages. Safe to build." },
  { status: "unclear", quote: "People should be able to order cakes", text: "By form, WhatsApp or online payment?" },
  { status: "missing", quote: null, text: "Nobody said who writes the page text." },
] as const;

export function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-5 pt-12 pb-16 sm:px-8 sm:pt-20 lg:grid-cols-[7fr_5fr] lg:items-center lg:gap-16 lg:pb-24">
      <div>
        <h1 className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.03em] sm:text-6xl">
          {siteConfig.headline}
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{siteConfig.description}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href={NEW_ANALYSIS_PATH}>Analyse a Client Request</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/#how-it-works">See How It Works</Link>
          </Button>
        </div>
      </div>
      <ul aria-label="Example of an analysed request" className="divide-y rounded-lg border border-input bg-card px-5 sm:px-6">
        {results.map(({ status, quote, text }) => (
          <li key={status} className="py-5">
            <StatusBadge status={status} />
            {quote && (
              <p className="mt-3 text-lg leading-relaxed">
                <mark className="rounded-sm bg-highlight box-decoration-clone px-1 text-foreground">“{quote}”</mark>
              </p>
            )}
            <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
