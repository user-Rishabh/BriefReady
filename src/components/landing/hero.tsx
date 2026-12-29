import Link from "next/link";

import { LiveDemo } from "@/components/landing/live-demo";
import { Button } from "@/components/ui/button";
import { NEW_ANALYSIS_PATH, siteConfig } from "@/lib/site";

export function Hero() {
  return (
    <section className="bg-primary text-primary-foreground [&_:focus-visible]:outline-current">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-12">
        <div>
          <h1 className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.03em] sm:text-[3.25rem]">
            {siteConfig.headline}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-primary-foreground/85">{siteConfig.description}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-card text-primary hover:bg-card/90">
              <Link href={NEW_ANALYSIS_PATH}>Analyse a Client Request</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/60 bg-transparent hover:bg-primary-foreground/10"
            >
              <Link href="/#how-it-works">See How It Works</Link>
            </Button>
          </div>
        </div>
        <LiveDemo />
      </div>
    </section>
  );
}
