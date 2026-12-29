import { BriefSection, type BriefSectionConfig } from "@/components/brief/brief-section";
import type { Brief } from "@/types/brief";

const sections: BriefSectionConfig[] = [
  {
    title: "Project overview",
    groups: [{ key: "overview", empty: "The client did not describe the project itself." }],
    add: { label: "Add to overview", section: "overview" },
  },
  {
    title: "Confirmed scope",
    groups: [
      { key: "scope", empty: "Nothing is confirmed yet." },
      { key: "exclusions", title: "Not included, as the client asked" },
    ],
    add: { label: "Add agreed requirement", section: "scope" },
  },
  {
    title: "Unresolved requirements",
    groups: [{ key: "unresolved", empty: "Nothing is open." }],
  },
  {
    title: "Project constraints",
    groups: [{ key: "constraints", empty: "No constraints are known." }],
    add: { label: "Add agreed constraint", section: "constraints" },
  },
  {
    title: "Responsibilities",
    groups: [
      { key: "client_responsibilities", title: "Client", empty: "Nothing is agreed." },
      { key: "developer_responsibilities", title: "Developer", empty: "Nothing is agreed." },
      { key: "undecided_responsibilities", title: "Not yet decided", empty: "Nothing is waiting for a decision." },
    ],
    add: { label: "Add agreed responsibility", section: "client_responsibilities", chooseSide: true },
  },
];

interface BriefDocumentProps {
  brief: Brief;
  onChange: (change: (brief: Brief) => Brief) => void;
}

export function BriefDocument({ brief, onChange }: BriefDocumentProps) {
  return (
    <div className="mt-6 divide-y rounded-lg border bg-card px-4 sm:px-6">
      {sections.map((config) => (
        <BriefSection key={config.title} brief={brief} config={config} onChange={onChange} />
      ))}
    </div>
  );
}
