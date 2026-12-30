"""Generates illustrative, non-functional visual alternatives for unresolved requirements.

Prefers deterministic templates over AI calls. Uses AI only when use_ai=True is explicitly
requested and no deterministic template matches, then validates output via blueprint_validation_service.
"""

import re

from pydantic import ValidationError

from app.schemas.visual_preview import (
    AlternativePreview,
    AlternativesRequest,
    AlternativesResponse,
    ComparisonRow,
    PreviewBlock,
    PreviewField,
)
from app.services.blueprint_validation_service import validate_alternatives
from app.services.llm_json import ask_for_json
from app.services.llm_service import LLMService
from app.services.privacy import ContactMask

_ORDERING_PATTERN = re.compile(r"\b(?:order|ordering|book|booking|reserv|purchase|buy|cake|menu)\b", re.IGNORECASE)
_AUTH_PATTERN = re.compile(r"\b(?:log ?-?in|sign ?-?(?:in|up)|account|auth|password|member|role)\b", re.IGNORECASE)
_DESIGN_PATTERN = re.compile(r"\b(?:design|style|look|modern|simple|clean|theme|layout|brand)\b", re.IGNORECASE)
_CONTACT_PATTERN = re.compile(r"\b(?:contact|enquir|inquir|reach|support|feedback)\b", re.IGNORECASE)
_DASHBOARD_PATTERN = re.compile(r"\b(?:dashboard|analytics|report|chart|metric|kpi|table)\b", re.IGNORECASE)

_AI_SCHEMA = {
    "type": "object",
    "properties": {
        "alternatives": {
            "type": "array",
            "minItems": 2,
            "maxItems": 3,
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "title": {"type": "string"},
                    "summary": {"type": "string"},
                    "blocks": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "heading": {"type": "string"},
                                "items": {"type": "array", "items": {"type": "string"}},
                            },
                            "required": ["heading", "items"],
                        },
                    },
                    "undecided_details": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["id", "title", "summary", "blocks", "undecided_details"],
            },
        },
        "comparison": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "dimension": {"type": "string"},
                    "values": {"type": "object", "additionalProperties": {"type": "string"}},
                },
                "required": ["dimension", "values"],
            },
        },
    },
    "required": ["alternatives", "comparison"],
}

_SYSTEM_PROMPT = """\
You suggest 3 illustrative, non-functional implementation alternatives for one unclear software requirement.
Rules:
- Each alternative must be clearly illustrative and never imply it is confirmed or already built.
- Do NOT invent budgets, prices, currencies, or delivery timelines.
- List undecided details that still need client confirmation.
- Keep descriptions concise and non-technical.\
"""


async def generate_alternatives(
    body: AlternativesRequest, llm: LLMService | None = None
) -> AlternativesResponse:
    """Returns deterministic visual alternatives when a pattern matches, or AI-assisted ones if requested."""
    matched = _match_template(body)
    if matched is not None:
        alts, comparison = matched
        return AlternativesResponse(
            element_id=body.element_id,
            original_requirement=body.description,
            alternatives=validate_alternatives(alts),
            comparison=comparison,
            source="template",
        )

    if body.use_ai and llm is not None:
        ai_result = await _generate_ai_alternatives(body, llm)
        if ai_result is not None:
            return ai_result

    alts, comparison = _generic_alternatives(body)
    return AlternativesResponse(
        element_id=body.element_id,
        original_requirement=body.description,
        alternatives=validate_alternatives(alts),
        comparison=comparison,
        source="template",
    )


async def _generate_ai_alternatives(
    body: AlternativesRequest, llm: LLMService
) -> AlternativesResponse | None:
    mask = ContactMask(body.request)
    prompt = (
        f"Requirement title: {mask.hide_in(body.title)}\n"
        f"Requirement description: {mask.hide_in(body.description)}\n"
        f"Category: {body.category}\n"
        f"Project type: {body.project_category}\n"
        f"Original quote: {mask.hide_in(body.source_text or 'Not specified')}"
    )
    try:
        data = await ask_for_json(
            llm,
            system=_SYSTEM_PROMPT,
            prompt=prompt,
            schema=_AI_SCHEMA,
            is_expected=lambda d: isinstance(d.get("alternatives"), list) and len(d["alternatives"]) >= 2,
        )
        alts = [AlternativePreview.model_validate(raw) for raw in data["alternatives"][:3]]
        comparison = [ComparisonRow.model_validate(raw) for raw in data.get("comparison", [])]
        return AlternativesResponse(
            element_id=body.element_id,
            original_requirement=body.description,
            alternatives=validate_alternatives(alts),
            comparison=comparison,
            source="ai",
        )
    except (ValidationError, Exception):
        return None


def _match_template(
    body: AlternativesRequest,
) -> tuple[list[AlternativePreview], list[ComparisonRow]] | None:
    text = f"{body.title} {body.description} {body.category}"
    if body.category == "payment_or_ordering" or _ORDERING_PATTERN.search(text):
        return _ordering_alternatives(body)
    if body.category == "authentication" or _AUTH_PATTERN.search(text):
        return _auth_alternatives()
    if body.category in ("design_preference", "design") or _DESIGN_PATTERN.search(text):
        return _design_alternatives()
    if _CONTACT_PATTERN.search(text):
        return _contact_alternatives()
    if body.project_category == "dashboard" or _DASHBOARD_PATTERN.search(text):
        return _dashboard_alternatives()
    return None


def _ordering_alternatives(
    body: AlternativesRequest,
) -> tuple[list[AlternativePreview], list[ComparisonRow]]:
    subject = body.title.strip() or "Order"
    alts = [
        AlternativePreview(
            id="alt-website-form",
            title="Website Order Form",
            summary="Customers fill out a structured request form directly on the website; no online payment.",
            preview_kind="form",
            blocks=[
                PreviewBlock(
                    heading=f"{subject} — Form Preview",
                    fields=[
                        PreviewField(label="Customer name", value="Placeholder input", field_type="text"),
                        PreviewField(label="Item / selection", value="Select option", field_type="select"),
                        PreviewField(label="Quantity", value="1", field_type="text"),
                        PreviewField(label="Preferred date", value="Date picker placeholder", field_type="text"),
                        PreviewField(label="Action", value="Submit request (non-functional)", field_type="button"),
                    ],
                )
            ],
            undecided_details=["Required form fields", "Where submissions are sent (email or sheet)"],
        ),
        AlternativePreview(
            id="alt-whatsapp",
            title="WhatsApp Ordering",
            summary="Website displays items and opens a pre-filled WhatsApp message for manual confirmation.",
            preview_kind="messaging",
            blocks=[
                PreviewBlock(
                    heading="WhatsApp Handoff Preview",
                    items=[
                        "Item details & notes shown on page",
                        "Button: 'Order via WhatsApp' (illustrative)",
                        'Example chat: "Hi, I would like to order..."',
                    ],
                )
            ],
            undecided_details=["Business WhatsApp number", "Manual payment & confirmation process"],
        ),
        AlternativePreview(
            id="alt-online-checkout",
            title="Online Checkout",
            summary="Full product selection, shopping cart, and online payment checkout flow.",
            preview_kind="checkout",
            blocks=[
                PreviewBlock(
                    heading="Cart & Checkout Preview",
                    items=[
                        "Product selection & quantity",
                        "Cart summary panel",
                        "Checkout form & payment placeholder (no live gateway)",
                    ],
                )
            ],
            undecided_details=["Payment provider (e.g. Stripe / Razorpay)", "Tax, shipping, and order management"],
        ),
    ]
    comparison = [
        ComparisonRow(
            dimension="Ordering location",
            values={"alt-website-form": "Website", "alt-whatsapp": "WhatsApp", "alt-online-checkout": "Website"},
        ),
        ComparisonRow(
            dimension="Payment",
            values={
                "alt-website-form": "Not specified",
                "alt-whatsapp": "External / manual",
                "alt-online-checkout": "Payment integration needed",
            },
        ),
        ComparisonRow(
            dimension="Customer experience",
            values={
                "alt-website-form": "Structured form",
                "alt-whatsapp": "Direct conversation",
                "alt-online-checkout": "Full checkout",
            },
        ),
        ComparisonRow(
            dimension="Additional decisions",
            values={
                "alt-website-form": "Form fields, notification email",
                "alt-whatsapp": "Contact number, reply workflow",
                "alt-online-checkout": "Payment provider, cart rules",
            },
        ),
    ]
    return alts, comparison


def _auth_alternatives() -> tuple[list[AlternativePreview], list[ComparisonRow]]:
    alts = [
        AlternativePreview(
            id="alt-email-password",
            title="Email & Password Accounts",
            summary="Standard account registration with email, password, and reset flow.",
            preview_kind="auth",
            blocks=[
                PreviewBlock(
                    heading="Account Sign-In Preview",
                    fields=[
                        PreviewField(label="Email", value="user@example.com", field_type="text"),
                        PreviewField(label="Password", value="••••••••", field_type="text"),
                        PreviewField(label="Action", value="Sign in (illustrative)", field_type="button"),
                    ],
                )
            ],
            undecided_details=["User roles & permissions", "Password reset & verification rules"],
        ),
        AlternativePreview(
            id="alt-magic-link",
            title="One-Time Code / Magic Link",
            summary="Passwordless sign-in using an email link or SMS/email verification code.",
            preview_kind="auth",
            blocks=[
                PreviewBlock(
                    heading="Passwordless Preview",
                    fields=[
                        PreviewField(label="Email or phone", value="Placeholder input", field_type="text"),
                        PreviewField(label="Action", value="Send one-time link (illustrative)", field_type="button"),
                    ],
                )
            ],
            undecided_details=["Delivery channel (email vs. SMS)", "Session duration"],
        ),
        AlternativePreview(
            id="alt-guest-access",
            title="No Login (Guest Flow)",
            summary="Users complete actions without creating accounts, using reference IDs if needed.",
            preview_kind="generic",
            blocks=[
                PreviewBlock(
                    heading="Guest Access Preview",
                    items=["Direct access to core flow", "Optional reference number for follow-up"],
                )
            ],
            undecided_details=["Whether saved history is needed later"],
        ),
    ]
    comparison = [
        ComparisonRow(
            dimension="User friction",
            values={
                "alt-email-password": "Medium (registration required)",
                "alt-magic-link": "Low–medium (no password)",
                "alt-guest-access": "Lowest (no sign-in)",
            },
        ),
        ComparisonRow(
            dimension="Saved user data",
            values={
                "alt-email-password": "Full profile & history",
                "alt-magic-link": "Full profile & history",
                "alt-guest-access": "None / session only",
            },
        ),
        ComparisonRow(
            dimension="Additional decisions",
            values={
                "alt-email-password": "Roles, password policy",
                "alt-magic-link": "Email/SMS provider",
                "alt-guest-access": "Confirm accounts are not needed",
            },
        ),
    ]
    return alts, comparison


def _design_alternatives() -> tuple[list[AlternativePreview], list[ComparisonRow]]:
    alts = [
        AlternativePreview(
            id="alt-minimal-editorial",
            title="Minimal Content-First",
            summary="Clean typography, generous whitespace, and focused reading hierarchy.",
            preview_kind="navigation",
            blocks=[
                PreviewBlock(
                    heading="Layout Preview",
                    items=["Simple top bar", "Single-column hero text", "Clear primary call to action"],
                )
            ],
            undecided_details=["Brand colours & fonts", "Final copy & imagery"],
        ),
        AlternativePreview(
            id="alt-visual-showcase",
            title="Visual Showcase",
            summary="Large imagery banner with visual gallery cards and prominent highlights.",
            preview_kind="navigation",
            blocks=[
                PreviewBlock(
                    heading="Layout Preview",
                    items=["Full-width image hero placeholder", "3-column photo grid", "Highlight banner"],
                )
            ],
            undecided_details=["Who supplies high-res photos", "Number of featured sections"],
        ),
        AlternativePreview(
            id="alt-structured-cards",
            title="Structured Card Grid",
            summary="Scannable cards and clear category blocks for quick browsing.",
            preview_kind="dashboard_panel",
            blocks=[
                PreviewBlock(
                    heading="Layout Preview",
                    items=["Category filter bar", "Uniform item cards", "Compact footer"],
                )
            ],
            undecided_details=["Card fields to display", "Filtering or sorting needs"],
        ),
    ]
    comparison = [
        ComparisonRow(
            dimension="Primary focus",
            values={
                "alt-minimal-editorial": "Written message",
                "alt-visual-showcase": "Photography & brand feel",
                "alt-structured-cards": "Quick scanning & browsing",
            },
        ),
        ComparisonRow(
            dimension="Asset dependency",
            values={
                "alt-minimal-editorial": "Low (mostly text)",
                "alt-visual-showcase": "High (needs quality photos)",
                "alt-structured-cards": "Medium (thumbnails + labels)",
            },
        ),
    ]
    return alts, comparison


def _contact_alternatives() -> tuple[list[AlternativePreview], list[ComparisonRow]]:
    alts = [
        AlternativePreview(
            id="alt-contact-form",
            title="Structured Contact Form",
            summary="Visitors submit name, contact info, and message directly on the page.",
            preview_kind="form",
            blocks=[
                PreviewBlock(
                    heading="Contact Form Preview",
                    fields=[
                        PreviewField(label="Name", value="Placeholder", field_type="text"),
                        PreviewField(label="Email or phone", value="Placeholder", field_type="text"),
                        PreviewField(label="Message", value="Placeholder", field_type="text"),
                        PreviewField(label="Action", value="Send message (illustrative)", field_type="button"),
                    ],
                )
            ],
            undecided_details=["Destination email address", "Spam protection preference"],
        ),
        AlternativePreview(
            id="alt-direct-info",
            title="Direct Contact Details",
            summary="Displays phone, email, hours, and location without a form.",
            preview_kind="generic",
            blocks=[
                PreviewBlock(
                    heading="Contact Info Preview",
                    items=["Phone placeholder", "Email placeholder", "Address / map placeholder"],
                )
            ],
            undecided_details=["Exact address, hours, and phone/email to publish"],
        ),
        AlternativePreview(
            id="alt-callback-request",
            title="Callback / Appointment Request",
            summary="Visitors pick a topic and preferred time slot for a reply.",
            preview_kind="form",
            blocks=[
                PreviewBlock(
                    heading="Callback Preview",
                    fields=[
                        PreviewField(label="Topic", value="Select topic", field_type="select"),
                        PreviewField(label="Preferred time", value="Morning / Afternoon", field_type="select"),
                        PreviewField(label="Action", value="Request callback (illustrative)", field_type="button"),
                    ],
                )
            ],
            undecided_details=["Available hours", "Who follows up"],
        ),
    ]
    comparison = [
        ComparisonRow(
            dimension="Visitor effort",
            values={
                "alt-contact-form": "Fill short form",
                "alt-direct-info": "Click phone/email link",
                "alt-callback-request": "Pick time + contact info",
            },
        ),
        ComparisonRow(
            dimension="Additional decisions",
            values={
                "alt-contact-form": "Form fields & recipient",
                "alt-direct-info": "Confirmed contact details",
                "alt-callback-request": "Time slots & owner",
            },
        ),
    ]
    return alts, comparison


def _dashboard_alternatives() -> tuple[list[AlternativePreview], list[ComparisonRow]]:
    alts = [
        AlternativePreview(
            id="alt-kpi-table",
            title="KPI Cards + Data Table",
            summary="Top summary numbers paired with a searchable, sortable records table.",
            preview_kind="dashboard_panel",
            blocks=[
                PreviewBlock(
                    heading="Panel Preview",
                    items=["3–4 KPI metric cards (values pending)", "Search & filter bar", "Tabular records list"],
                )
            ],
            undecided_details=["Exact KPIs to display", "Table columns & data source"],
        ),
        AlternativePreview(
            id="alt-charts-trends",
            title="Trend Charts & Filters",
            summary="Time-range selectors with visual chart panels for spotting changes.",
            preview_kind="dashboard_panel",
            blocks=[
                PreviewBlock(
                    heading="Panel Preview",
                    items=["Date range filter", "Line/bar chart placeholders", "Export summary action"],
                )
            ],
            undecided_details=["Metrics to chart", "Export format (CSV/PDF)"],
        ),
        AlternativePreview(
            id="alt-action-queue",
            title="Operations Action Queue",
            summary="Task-oriented view focused on pending items and status updates.",
            preview_kind="dashboard_panel",
            blocks=[
                PreviewBlock(
                    heading="Panel Preview",
                    items=["Pending items queue", "Status filter pills", "Detail inspection drawer"],
                )
            ],
            undecided_details=["Allowed status transitions", "User role permissions"],
        ),
    ]
    comparison = [
        ComparisonRow(
            dimension="Best suited for",
            values={
                "alt-kpi-table": "Lookup & record management",
                "alt-charts-trends": "High-level monitoring",
                "alt-action-queue": "Daily team workflows",
            },
        ),
        ComparisonRow(
            dimension="Additional decisions",
            values={
                "alt-kpi-table": "Columns & pagination",
                "alt-charts-trends": "Chart metrics & cadence",
                "alt-action-queue": "Workflow states & roles",
            },
        ),
    ]
    return alts, comparison


def _generic_alternatives(
    body: AlternativesRequest,
) -> tuple[list[AlternativePreview], list[ComparisonRow]]:
    title = body.title.strip() or "Requirement"
    alts = [
        AlternativePreview(
            id="alt-manual-simple",
            title="Simple / Manual Approach",
            summary=f"Handle '{title}' with a lightweight manual or static setup first.",
            preview_kind="generic",
            blocks=[
                PreviewBlock(
                    heading="Simple Setup Preview",
                    items=["Minimal UI placeholder", "Manual handling by team", "No external integration"],
                )
            ],
            undecided_details=["Confirm if manual handling is acceptable"],
        ),
        AlternativePreview(
            id="alt-guided-structured",
            title="Structured Interactive Flow",
            summary=f"Provide a guided on-screen flow for '{title}' with clear inputs.",
            preview_kind="form",
            blocks=[
                PreviewBlock(
                    heading="Structured Flow Preview",
                    items=["Guided step or form fields", "Clear validation & confirmation state"],
                )
            ],
            undecided_details=["Exact fields, rules, and edge cases"],
        ),
        AlternativePreview(
            id="alt-automated-integrated",
            title="Automated / Integrated Option",
            summary=f"Connect '{title}' to an external service or automated workflow.",
            preview_kind="generic",
            blocks=[
                PreviewBlock(
                    heading="Integrated Flow Preview",
                    items=["External service connector placeholder", "Automated status updates"],
                )
            ],
            undecided_details=["Which external provider or API is required"],
        ),
    ]
    comparison = [
        ComparisonRow(
            dimension="Complexity",
            values={
                "alt-manual-simple": "Low",
                "alt-guided-structured": "Medium",
                "alt-automated-integrated": "Higher (external dependency)",
            },
        ),
        ComparisonRow(
            dimension="Additional decisions",
            values={
                "alt-manual-simple": "Who handles it manually",
                "alt-guided-structured": "Required fields & rules",
                "alt-automated-integrated": "Third-party tool & credentials",
            },
        ),
    ]
    return alts, comparison
