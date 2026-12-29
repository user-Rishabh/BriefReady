import Link from "next/link";

import { siteConfig } from "@/lib/site";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight">
      <svg viewBox="0 0 24 22" className="h-5 w-auto" aria-hidden="true">
        <rect width="11" height="22" rx="2" fill="currentColor" />
        <rect
          x="14"
          y="1"
          width="9"
          height="20"
          rx="2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      </svg>
      {siteConfig.name}
    </Link>
  );
}
