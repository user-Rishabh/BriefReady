import Link from "next/link";

import { Button } from "@/components/ui/button";
import { NEW_ANALYSIS_PATH } from "@/lib/site";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-heading" className="bg-foreground text-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-7 px-5 py-14 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="cta-heading" className="font-serif text-3xl font-bold tracking-tight">
            Check the next request before you start building
          </h2>
          <p className="mt-3 text-lg text-background/80">
            No account needed. Try it with your own message or the example.
          </p>
        </div>
        <Button asChild size="lg" className="bg-background text-foreground hover:bg-background/85">
          <Link href={NEW_ANALYSIS_PATH}>Analyse a Client Request</Link>
        </Button>
      </div>
    </section>
  );
}
