import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { RecentProjects } from "@/components/dashboard/recent-projects";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Welcome to BriefReady</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Check a client request before you agree to build it.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/workspace">
            <Plus aria-hidden="true" />
            New Analysis
          </Link>
        </Button>
      </div>
      <RecentProjects />
    </div>
  );
}
