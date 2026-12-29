import type { Requirement } from "@/types/requirement";

export const EXAMPLE_REQUEST =
  "Need a modern website for my bakery ASAP. Home, menu and contact page. People should be able to order cakes. I'll send photos. Budget 25k.";

/** Written by hand for the landing page illustration. This is not AI output. */
export const exampleRequirements: Requirement[] = [
  {
    id: "style",
    title: "Visual style",
    status: "unclear",
    quote: "modern",
    explanation: "Modern means something different to everyone. Ask for one or two sites they like.",
  },
  {
    id: "deadline",
    title: "Launch date",
    status: "unclear",
    quote: "ASAP",
    explanation: "This could be three days or three weeks. Ask for a date.",
  },
  {
    id: "pages",
    title: "Three pages",
    status: "confirmed",
    quote: "Home, menu and contact page",
    explanation: "The client named each page, so they can go straight into the brief.",
  },
  {
    id: "ordering",
    title: "Cake ordering",
    status: "unclear",
    quote: "order cakes",
    explanation: "An order form, a WhatsApp button and online payment all fit these words. Ask which one.",
  },
  {
    id: "photos",
    title: "Photos",
    status: "confirmed",
    quote: "I'll send photos",
    explanation: "The client is responsible for the photos.",
  },
  {
    id: "budget",
    title: "Budget",
    status: "unclear",
    quote: "25k",
    explanation: "The amount is there, but the currency is not. Ask before quoting.",
  },
  {
    id: "copy",
    title: "Page text",
    status: "missing",
    explanation: "Nobody has said who writes the words on each page.",
  },
];
