import Link from "next/link";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-24 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight">This page doesn&apos;t exist</h1>
        <p className="mt-3 text-muted-foreground">The link may be old, or the address may have a typo.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/dashboard">Go to your projects</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Go to the home page</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
