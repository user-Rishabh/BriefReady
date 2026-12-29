import type { NavItem } from "@/types/navigation";

export const siteConfig = {
  name: "BriefReady",
  headline: "Turn unclear client requests into clear project briefs.",
  description:
    "Understand what your client actually wants, identify missing details and prepare a project scope before development begins.",
};

export const siteNav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
];

export const NEW_ANALYSIS_PATH = "/projects/new";
export const PROJECTS_PATH = "/projects";
