import Link from "next/link";

import { LiveDemo } from "@/components/landing/live-demo";
import { Button } from "@/components/ui/button";
import { NEW_ANALYSIS_PATH, siteConfig } from "@/lib/site";

export function Hero() {
  return (
    <section className="border-b border-border bg-secondary/50 text-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-12">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
            Project Request Crash-Test
          </p>
          <h1 className="font-serif text-3xl leading-[1.12] font-bold tracking-[-0.02em] sm:text-4xl lg:text-[2.75rem]">
            {siteConfig.headline}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{siteConfig.description}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href={NEW_ANALYSIS_PATH}>Analyse a Client Request</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/#how-it-works">See How It Works</Link>
            </Button>
          </div>
        </div>
        <LiveDemo />
      </div>
    </section>
  );
}
