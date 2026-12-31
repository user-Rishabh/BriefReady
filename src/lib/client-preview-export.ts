import { isBlueprintOutdated, userStateOf } from "@/lib/blueprint";
import { projectTitle } from "@/lib/brief";
import type {
  AlternativePreview,
  ProjectCategory,
  UserProposal,
} from "@/types/blueprint";
import type { Project } from "@/types/project";

export interface SelectedProposalItem {
  elementId: string;
  elementTitle: string;
  proposal: UserProposal;
  alternative: AlternativePreview | null;
  question: string;
}

export interface ClientPreviewData {
  title: string;
  projectTypeLabel: string;
  outdated: boolean;
  confirmed: { title: string; description: string; quote: string | null }[];
  unclear: { title: string; description: string; reason: string | null; question: string | null }[];
  missing: { title: string; description: string; reason: string | null; question: string | null }[];
  proposals: SelectedProposalItem[];
  questions: string[];
}

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  business_website: "Website",
  ecommerce_website: "Online Store",
  web_app: "Web Application",
  mobile_app: "Mobile Application",
  dashboard: "Dashboard",
  other: "Project Overview",
};

/** Escapes user-generated text so exported HTML is safe from script injection. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Returns only proposals explicitly selected by the user for client discussion. */
export function selectedProposalsOf(project: Project): SelectedProposalItem[] {
  const blueprint = project.blueprint;
  if (!blueprint) return [];

  const items: SelectedProposalItem[] = [];
  for (const element of blueprint.generated.elements) {
    const uState = userStateOf(blueprint, element.id);
    if (!uState.proposal) continue;

    const cachedAlts = blueprint.alternativesByElement[element.id]?.alternatives ?? [];
    const alternative = cachedAlts.find((alt) => alt.id === uState.proposal?.alternativeId) ?? null;
    const question = (uState.customQuestion || element.question || "").trim();

    items.push({
      elementId: element.id,
      elementTitle: element.title,
      proposal: uState.proposal,
      alternative,
      question,
    });
  }
  return items;
}

/**
 * Extracts strictly client-facing preview data.
 * Excludes private user notes, unselected AI suggestions, Phase 5 collisions, and internal metadata.
 */
export function buildClientPreviewData(project: Project): ClientPreviewData {
  const blueprint = project.blueprint;
  const title = projectTitle(project);
  if (!blueprint) {
    return {
      title,
      projectTypeLabel: "Project Overview",
      outdated: false,
      confirmed: [],
      unclear: [],
      missing: [],
      proposals: [],
      questions: [],
    };
  }

  const proposals = selectedProposalsOf(project);
  const proposedIds = new Set(proposals.map((p) => p.elementId));

  const confirmed: ClientPreviewData["confirmed"] = [];
  const unclear: ClientPreviewData["unclear"] = [];
  const missing: ClientPreviewData["missing"] = [];
  const questionSet = new Set<string>();

  for (const el of blueprint.generated.elements) {
    const uState = userStateOf(blueprint, el.id);
    const customQ = (uState.customQuestion || el.question || "").trim();

    if (el.status === "confirmed") {
      confirmed.push({
        title: el.title,
        description: el.description,
        quote: el.source_text,
      });
    } else if (el.status === "unclear") {
      unclear.push({
        title: el.title,
        description: el.description,
        reason: el.reason,
        question: customQ || null,
      });
      if (customQ) questionSet.add(customQ);
    } else if (el.status === "missing") {
      missing.push({
        title: el.title,
        description: el.description,
        reason: el.reason,
        question: customQ || null,
      });
      if (customQ) questionSet.add(customQ);
    }

    if (proposedIds.has(el.id) && customQ) {
      questionSet.add(customQ);
    }
  }

  return {
    title,
    projectTypeLabel: CATEGORY_LABELS[blueprint.generated.project_category],
    outdated: isBlueprintOutdated(project),
    confirmed,
    unclear,
    missing,
    proposals,
    questions: [...questionSet],
  };
}

/** Appends user-selected proposals to a client message without altering confirmed scope. */
export function appendProposalsToMessage(
  messageText: string,
  chosenProposals: SelectedProposalItem[],
): string {
  if (chosenProposals.length === 0) return messageText;

  const lines = chosenProposals.map((item) => {
    const base = `- ${item.elementTitle} — ${item.proposal.title} (${item.proposal.status}): ${item.proposal.summary}`;
    return item.question ? `${base}\n  Question: ${item.question}` : base;
  });

  const block = `Proposed options to discuss (${chosenProposals[0].proposal.status}):\n${lines.join("\n")}`;
  const trimmed = messageText.trimEnd();
  return trimmed ? `${trimmed}\n\n${block}` : block;
}

export function previewFilename(title: string): string {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project";
  return `${slug}-client-preview.html`;
}

/** Generates a self-contained, read-only HTML document safe to open locally without BriefReady. */
export function generateStandalonePreviewHtml(project: Project): string {
  const data = buildClientPreviewData(project);

  const renderSection = (heading: string, badge: string, badgeClass: string, itemsHtml: string) =>
    itemsHtml
      ? `<section class="card">
          <div class="section-head">
            <h2>${escapeHtml(heading)}</h2>
            <span class="badge ${badgeClass}">${escapeHtml(badge)}</span>
          </div>
          ${itemsHtml}
        </section>`
      : "";

  const confirmedHtml = data.confirmed
    .map(
      (item) => `<div class="item confirmed">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
        ${item.quote ? `<blockquote>“${escapeHtml(item.quote)}”</blockquote>` : ""}
      </div>`,
    )
    .join("");

  const unclearHtml = data.unclear
    .map(
      (item) => `<div class="item unclear">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
        ${item.reason ? `<p class="muted"><strong>Needs clarification:</strong> ${escapeHtml(item.reason)}</p>` : ""}
      </div>`,
    )
    .join("");

  const missingHtml = data.missing
    .map(
      (item) => `<div class="item missing">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
        ${item.reason ? `<p class="muted"><strong>Missing detail:</strong> ${escapeHtml(item.reason)}</p>` : ""}
      </div>`,
    )
    .join("");

  const proposalsHtml = data.proposals
    .map((item) => {
      const previewBlocks =
        item.alternative?.blocks
          .map(
            (block) => `<div class="wireframe">
              <p class="wireframe-title">${escapeHtml(block.heading)}</p>
              ${
                block.fields.length > 0
                  ? `<ul>${block.fields.map((f) => `<li><strong>${escapeHtml(f.label)}:</strong> ${escapeHtml(f.value)}</li>`).join("")}</ul>`
                  : ""
              }
              ${
                block.items.length > 0
                  ? `<ul>${block.items.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("")}</ul>`
                  : ""
              }
            </div>`,
          )
          .join("") ?? "";

      return `<div class="item proposed">
        <div class="item-head">
          <h3>${escapeHtml(item.elementTitle)} — ${escapeHtml(item.proposal.title)}</h3>
          <span class="badge badge-proposed">${escapeHtml(item.proposal.status)}</span>
        </div>
        <p>${escapeHtml(item.proposal.summary)}</p>
        ${previewBlocks}
        ${item.question ? `<p class="muted"><strong>Question for you:</strong> ${escapeHtml(item.question)}</p>` : ""}
      </div>`;
    })
    .join("");

  const questionsHtml =
    data.questions.length > 0
      ? `<ol class="questions">${data.questions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ol>`
      : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(data.title)} — Client Project Preview</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #F5F0E7;
      color: #30271F;
      line-height: 1.5;
      padding: 2rem 1rem;
    }
    .wrap { max-width: 820px; margin: 0 auto; display: grid; gap: 1.25rem; }
    .header { background: #FCFAF6; border: 1px solid #DED4C5; border-radius: 10px; padding: 1.25rem 1.5rem; }
    .header h1 { margin: 0.25rem 0 0.5rem; font-size: 1.5rem; font-family: Georgia, "Times New Roman", serif; }
    .notice {
      background: #EFE8DC;
      color: #705B46;
      border: 1px solid #D5C5AE;
      border-radius: 8px;
      padding: 0.75rem 1rem;
      font-size: 0.875rem;
    }
    .counts { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; font-size: 0.8125rem; }
    .card { background: #FCFAF6; border: 1px solid #DED4C5; border-radius: 10px; padding: 1.25rem 1.5rem; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem; border-bottom: 1px solid #E8DFD0; padding-bottom: 0.625rem; }
    .section-head h2 { margin: 0; font-size: 1.125rem; }
    .badge { display: inline-block; padding: 0.2rem 0.55rem; border-radius: 4px; font-size: 0.75rem; font-weight: 600; }
    .badge-confirmed { background: #EBF2ED; color: #2D5A3F; border: 1px solid #C5DACB; }
    .badge-unclear { background: #FBF1E1; color: #8F5812; border: 1px solid #E8CFA8; }
    .badge-missing { background: #EFE8DC; color: #6E6359; border: 1px dashed #BBAE9C; }
    .badge-proposed { background: #EFE8DC; color: #705B46; border: 1px solid #D5C5AE; }
    .item { border: 1px solid #DED4C5; border-radius: 8px; padding: 0.875rem 1rem; margin-bottom: 0.75rem; }
    .item:last-child { margin-bottom: 0; }
    .item h3 { margin: 0 0 0.35rem; font-size: 0.95rem; }
    .item p { margin: 0.25rem 0; font-size: 0.9rem; }
    .item-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .confirmed { border-color: #C5DACB; background: #F6FAF7; }
    .unclear { border-color: #E8CFA8; background: #FDF9F1; }
    .missing { border-style: dashed; background: #F5F0E7; }
    .proposed { border-color: #D5C5AE; background: #F8F4ED; }
    blockquote { margin: 0.5rem 0 0; padding: 0.35rem 0.75rem; border-left: 3px solid #D5C5AE; background: #F5F0E7; font-style: italic; font-size: 0.85rem; }
    .muted { color: #796F63; font-size: 0.85rem; }
    .wireframe { margin-top: 0.65rem; padding: 0.65rem 0.75rem; border: 1px dashed #BBAE9C; border-radius: 6px; background: #FCFAF6; font-size: 0.85rem; }
    .wireframe-title { font-weight: 600; margin: 0 0 0.35rem; }
    .wireframe ul { margin: 0; padding-left: 1.15rem; }
    .questions { margin: 0; padding-left: 1.25rem; display: grid; gap: 0.5rem; font-size: 0.92rem; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .card, .header { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main class="wrap">
    <header class="header">
      <div class="muted">${escapeHtml(data.projectTypeLabel)} · Read-only client preview</div>
      <h1>${escapeHtml(data.title)}</h1>
      <div class="counts">
        <span class="badge badge-confirmed">${data.confirmed.length} Confirmed</span>
        <span class="badge badge-unclear">${data.unclear.length} Needs clarification</span>
        <span class="badge badge-missing">${data.missing.length} Missing</span>
        ${data.proposals.length > 0 ? `<span class="badge badge-proposed">${data.proposals.length} Proposed options</span>` : ""}
      </div>
    </header>

    <div class="notice">
      <strong>Note:</strong> Confirmed items reflect what has already been agreed. Any proposed options below are illustrative suggestions awaiting your confirmation—nothing is finalized until you reply.
    </div>

    ${renderSection("Confirmed Requirements", "Confirmed", "badge-confirmed", confirmedHtml)}
    ${renderSection("Needs Clarification", "Needs clarification", "badge-unclear", unclearHtml)}
    ${renderSection("Missing Information", "Not yet provided", "badge-missing", missingHtml)}
    ${renderSection("Proposed Options for Discussion", "Awaiting confirmation", "badge-proposed", proposalsHtml)}
    ${renderSection("Questions for You", `${data.questions.length} ${data.questions.length === 1 ? "question" : "questions"}`, "badge-unclear", questionsHtml)}
  </main>
</body>
</html>`;
}
