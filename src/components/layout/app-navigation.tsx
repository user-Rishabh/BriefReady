"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, FolderOpen, LayoutDashboard, Plus, Settings, Users } from "lucide-react";

import { Logo } from "@/components/layout/logo";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { NEW_ANALYSIS_PATH, PROJECTS_PATH } from "@/lib/site";
import { cn } from "@/lib/utils";

const workspaceItems = [
  { label: "Overview", href: "/dashboard", Icon: LayoutDashboard },
  { label: "All Projects", href: PROJECTS_PATH, Icon: FolderOpen },
  { label: "New Analysis", href: NEW_ANALYSIS_PATH, Icon: Plus },
];

const accountItems = [
  { label: "Client Reviews", href: "/collaborate", Icon: Users },
  { label: "Settings", href: "/settings", Icon: Settings },
];

const items = [...workspaceItems, ...accountItems];

/** An open project belongs to All Projects. */
function activeHref(pathname: string) {
  const exact = items.find(({ href }) => href === pathname);
  if (exact) return exact.href;
  return pathname.startsWith(`${PROJECTS_PATH}/`) ? PROJECTS_PATH : null;
}

interface AppLinksProps {
  active: string | null;
  onNavigate?: () => void;
}

function AppLinks({ active, onNavigate }: AppLinksProps) {
  const renderList = (list: typeof items) => (
    <ul className="space-y-1">
      {list.map(({ label, href, Icon }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={active === href ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-md px-3 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              active === href && "bg-secondary font-semibold text-foreground",
            )}
          >
            <Icon aria-hidden="true" className="size-5 shrink-0" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Browser Workspace
        </p>
        {renderList(workspaceItems)}
      </div>
      <div className="border-t pt-4">
        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Client Portal &amp; App
        </p>
        {renderList(accountItems)}
      </div>
    </div>
  );
}

function CurrentAppLinks({ onNavigate }: { onNavigate?: () => void }) {
  return <AppLinks active={activeHref(usePathname())} onNavigate={onNavigate} />;
}

function WebsiteLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      className="flex min-h-11 items-center gap-3 rounded-md px-3 text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
      Back to website
    </Link>
  );
}

/** For large screens. */
export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card px-3 py-5 lg:flex">
      <div className="px-3">
        <Logo href="/dashboard" />
      </div>
      <nav aria-label="Main" className="mt-7">
        <Suspense fallback={<AppLinks active={null} />}>
          <CurrentAppLinks />
        </Suspense>
      </nav>
      <div className="mt-auto">
        <WebsiteLink />
      </div>
    </aside>
  );
}

/** For phones and tablets. */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background lg:hidden">
      <div className="flex h-16 items-center justify-between px-5 sm:px-8">
        <Logo href="/dashboard" />
        <MobileMenu>
          {(close) => (
            <>
              <Suspense fallback={<AppLinks active={null} onNavigate={close} />}>
                <CurrentAppLinks onNavigate={close} />
              </Suspense>
              <div className="mt-2 border-t pt-2">
                <WebsiteLink onNavigate={close} />
              </div>
            </>
          )}
        </MobileMenu>
      </div>
    </header>
  );
}
