import Link from "next/link";

import { BriefPreview } from "@/components/landing/brief-preview";
import { Button } from "@/components/ui/button";

export function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-12 pb-20 sm:px-8 sm:pt-20 lg:pb-28">
      <h1 className="max-w-4xl text-[2.5rem] leading-[1.05] font-bold tracking-[-0.03em] sm:text-6xl lg:text-7xl">
        Crash-test your project request before you build it.
      </h1>
      <div className="mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Turn vague client messages into clear, validated project briefs. Identify missing
          requirements, expose conflicting interpretations and get clarity before development begins.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <Button asChild size="lg">
            <Link href="/workspace">Analyse a Request</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/#how-it-works">Explore How It Works</Link>
          </Button>
        </div>
      </div>
      <BriefPreview />
    </section>
  );
}
