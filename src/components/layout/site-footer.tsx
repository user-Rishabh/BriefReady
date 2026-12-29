import Link from "next/link";

import { Logo } from "@/components/layout/logo";
import { NEW_ANALYSIS_PATH, PROJECTS_PATH, siteConfig, siteNav } from "@/lib/site";

const links = [
  ...siteNav,
  { label: "All Projects", href: PROJECTS_PATH },
  { label: "New Analysis", href: NEW_ANALYSIS_PATH },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <Logo />
          <p className="mt-3 leading-relaxed text-muted-foreground">{siteConfig.description}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            AI can misread a message, so you check every point. Projects are saved in your browser only.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
