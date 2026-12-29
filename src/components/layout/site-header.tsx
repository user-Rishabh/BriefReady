"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/layout/logo";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { Button } from "@/components/ui/button";
import { siteNav } from "@/lib/site";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {siteNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-[0.9375rem] text-muted-foreground transition-colors hover:text-foreground",
                pathname === item.href && "font-semibold text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          <Button asChild size="sm" className="ml-3">
            <Link href="/dashboard">Get Started</Link>
          </Button>
        </nav>

        <MobileMenu className="md:hidden">
          {(close) => (
            <>
              {siteNav.map((item) => (
                <Link key={item.href} href={item.href} onClick={close} className="block border-b py-3.5">
                  {item.label}
                </Link>
              ))}
              <Button asChild size="lg" className="mt-5 w-full">
                <Link href="/dashboard" onClick={close}>
                  Get Started
                </Link>
              </Button>
            </>
          )}
        </MobileMenu>
      </div>
    </header>
  );
}
