import type { NavItem } from "@/types/navigation";

export const siteConfig = {
  name: "BriefReady",
  tagline: "Crash-test your client's project request before you build it.",
  description:
    "Turn vague client messages into clear, validated project briefs before development begins.",
};

export const navItems: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
  { label: "Dashboard", href: "/dashboard" },
];
