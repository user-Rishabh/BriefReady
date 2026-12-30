"""Deterministic Visual Blueprint builder for Phase 6.

Constructs an interactive 'Website with Holes' (or app/dashboard/overview blueprint)
strictly from reviewed Phase 3 items and optional Phase 5 collisions.
"""

import re

from app.schemas.blueprint import (
    BlueprintCollision,
    BlueprintContainer,
    BlueprintElement,
    BlueprintRequest,
    BlueprintResponse,
    BlueprintSummary,
    ElementKind,
    ElementStatus,
    ProjectCategory,
    Provenance,
)
from app.schemas.brief import ReviewedItem
from app.schemas.classification import NOT_MENTIONED
from app.services.blueprint_validation_service import settle_reviewed_items, validate_blueprint_response

_DASHBOARD_WORDS = re.compile(
    r"\b(?:dashboard|admin panel|analytics|metrics|kpi|reporting|charts?|graphs?|control panel|back[- ]?office)\b",
    re.IGNORECASE,
)
_MOBILE_WORDS = re.compile(
    r"\b(?:mobile app|ios|android|app store|play store|react native|flutter|iphone|ipad)\b",
    re.IGNORECASE,
)
_ECOMMERCE_WORDS = re.compile(
    r"\b(?:e-?commerce|online store|online shop|cart|checkout|catalog|catalogue|sell online|shop)\b",
    re.IGNORECASE,
)
_WEB_APP_WORDS = re.compile(
    r"\b(?:web app|web application|saas|portal|platform|workspace|crm|erp|booking system)\b",
    re.IGNORECASE,
)
_WEBSITE_WORDS = re.compile(
    r"\b(?:website|web site|landing page|site|company site|portfolio|brochure)\b",
    re.IGNORECASE,
)

_CONSTRAINT_CATEGORIES = {
    "budget",
    "deadline",
    "design_preference",
    "technology_preference",
    "other_constraint",
    "design",
    "performance",
    "security",
    "platform_constraint",
    "accessibility",
}

_RESPONSIBILITY_CATEGORIES = {
    "content_responsibility",
    "asset_responsibility",
    "order_management",
    "maintenance",
    "deliverable",
}

_PAGE_CATEGORIES = {"page", "screen"}
_PANEL_CATEGORIES = {"module", "ui_component"}


def infer_project_category(items: list[ReviewedItem], request: str) -> tuple[ProjectCategory, str]:
    """Deterministically infers the project category from reviewed items and request text."""
    type_text = " ".join(
        f"{item.title} {item.description}"
        for item in items
        if str(item.category) in ("project_type", "project_purpose", "business_domain")
    )
    all_text = f"{type_text} {request}"

    has_pages = any(str(item.category) == "page" for item in items)
    has_screens = any(str(item.category) == "screen" for item in items)
    has_auth = any(str(item.category) == "authentication" for item in items)

    if _MOBILE_WORDS.search(all_text):
        return "mobile_app", "Inferred from mobile/screen requirements."
    if _DASHBOARD_WORDS.search(all_text):
        return "dashboard", "Inferred from dashboard, analytics, or admin panel requirements."
    if _ECOMMERCE_WORDS.search(all_text) and (_WEBSITE_WORDS.search(all_text) or has_pages):
        return "ecommerce_website", "Inferred from online store, cart, or e-commerce website requirements."
    if _WEB_APP_WORDS.search(all_text) or (has_auth and has_screens):
        return "web_app", "Inferred from web application, portal, or workflow requirements."
    if has_screens and not _WEBSITE_WORDS.search(all_text):
        return "mobile_app", "Inferred from mobile/screen requirements."
    if _WEBSITE_WORDS.search(all_text) or has_pages:
        return "business_website", "Inferred from website and page requirements."
    return "other", "Project type could not be determined reliably; showing a structured requirements overview."


def _provenance_for(item: ReviewedItem) -> Provenance:
    if item.classification == "confirmed":
        if item.edited_by_user and (item.source_text is None or item.ai_classification != "confirmed"):
            return "user_approved"
        return "client_confirmed"
    return "ai_suggested"


def _kind_for(category: str) -> ElementKind:
    if category in _CONSTRAINT_CATEGORIES:
        return "constraint"
    if category in _RESPONSIBILITY_CATEGORIES:
        return "responsibility"
    if category in ("ui_component", "module"):
        return "component"
    if category in ("feature", "user_action", "workflow", "integration", "payment_or_ordering", "authentication"):
        return "feature"
    return "section"


def _matching_collisions(item: ReviewedItem, collisions: list[BlueprintCollision]) -> list[str]:
    if not collisions:
        return []
    haystack = f"{item.title} {item.description} {item.source_text or ''}".casefold()
    matched: list[str] = []
    for collision in collisions:
        if item.source_text and any(
            ev.casefold() in item.source_text.casefold() or item.source_text.casefold() in ev.casefold()
            for ev in collision.evidence
            if ev.strip()
        ):
            matched.append(collision.decision_id)
            continue
        title_words = [w for w in re.findall(r"[a-z0-9]{4,}", collision.title.casefold())]
        if title_words and any(w in haystack for w in title_words):
            matched.append(collision.decision_id)
    return matched


def _match_container(item: ReviewedItem, containers: list[BlueprintContainer]) -> str | None:
    """Finds a page/screen/panel container whose title is mentioned by this item."""
    haystack = f"{item.title} {item.description} {item.source_text or ''}".casefold()
    for container in containers:
        if not container.in_navigation:
            continue
        words = [w for w in re.findall(r"[a-z0-9]{3,}", container.title.casefold()) if w not in ("page", "screen", "panel")]
        if words and any(re.search(rf"\b{re.escape(w)}\b", haystack) for w in words):
            return container.id
    return None


def _page_placeholder(container: BlueprintContainer) -> BlueprintElement:
    """Creates a visible hole for a confirmed page/screen that lacks content or detail specifications."""
    return BlueprintElement(
        id=f"hole-{container.id}",
        title=f"{container.title} details not specified",
        description=(
            f"The client confirmed '{container.title}', but did not specify its exact content, layout, or fields."
        ),
        category="content_responsibility",
        status="missing",
        provenance="ai_suggested",
        source_text=None,
        reason="No specific sections or content details were supplied for this page/screen.",
        question=f"What specific content or sections should appear on {container.title}?",
        options=[],
        container_id=container.id,
        kind="placeholder",
        collision_ids=[],
    )


def build_blueprint(body: BlueprintRequest) -> BlueprintResponse:
    """Builds a Visual Blueprint deterministically from reviewed Phase 3 items and Phase 5 collisions."""
    items = settle_reviewed_items(body.items)
    category, category_reason = infer_project_category(items, body.request)
    title = body.project_name.strip() or _default_title(items)

    containers: list[BlueprintContainer] = []
    elements: list[BlueprintElement] = []

    if category == "other":
        return _build_overview_blueprint(
            title=title,
            category=category,
            category_reason=category_reason,
            items=items,
            collisions=body.collisions,
            request=body.request,
        )

    container_kind = "page" if category in ("business_website", "ecommerce_website") else (
        "panel" if category == "dashboard" else "screen"
    )
    target_categories = _PAGE_CATEGORIES | _PANEL_CATEGORIES if category == "dashboard" else _PAGE_CATEGORIES

    primary_items = [item for item in items if str(item.category) in target_categories]
    for item in primary_items:
        cid = f"container-{item.id}"
        containers.append(
            BlueprintContainer(
                id=cid,
                title=item.title,
                kind=container_kind,
                status=item.classification,
                provenance=_provenance_for(item),
                source_text=item.source_text,
                description=item.title if item.description == NOT_MENTIONED else item.description,
                element_ids=[],
                in_navigation=True,
            )
        )

    if not containers:
        fallback_title = (
            "Main Page (Structure Pending)"
            if container_kind == "page"
            else "Dashboard Workspace (Panels Pending)"
            if container_kind == "panel"
            else "Main Screen (Screens Pending)"
        )
        containers.append(
            BlueprintContainer(
                id="container-pending-main",
                title=fallback_title,
                kind=container_kind,
                status="missing",
                provenance="ai_suggested",
                source_text=None,
                description="No specific pages or screens were named in the reviewed requirements.",
                element_ids=[],
                in_navigation=True,
            )
        )

    features_container = BlueprintContainer(
        id="container-features",
        title="Features & User Flows",
        kind="overview_group",
        status="confirmed",
        provenance="client_confirmed",
        source_text=None,
        description="Functional features, interactions, and integrations across the product.",
        element_ids=[],
        in_navigation=False,
    )
    constraints_container = BlueprintContainer(
        id="container-constraints",
        title="Constraints & Responsibilities",
        kind="overview_group",
        status="confirmed",
        provenance="client_confirmed",
        source_text=None,
        description="Budget, timeline, design preferences, and ownership.",
        element_ids=[],
        in_navigation=False,
    )

    primary_ids = {item.id for item in primary_items}
    for item in items:
        if item.id in primary_ids:
            continue
        cat_str = str(item.category)
        matched_cid = _match_container(item, containers)
        if matched_cid:
            target_cid = matched_cid
        elif cat_str in _CONSTRAINT_CATEGORIES or cat_str in _RESPONSIBILITY_CATEGORIES or cat_str in (
            "project_type",
            "project_purpose",
            "business_domain",
            "target_audience",
            "main_objective",
        ):
            target_cid = constraints_container.id
        else:
            target_cid = features_container.id

        el = _to_element(item, target_cid, body.collisions)
        elements.append(el)

    # Add visible content holes to confirmed pages/screens that have no attached elements yet.
    attached_by_container = {c.id: [] for c in containers}
    for el in elements:
        if el.container_id in attached_by_container:
            attached_by_container[el.container_id].append(el.id)

    for container in containers:
        if container.in_navigation and container.id != "container-pending-main" and not attached_by_container[container.id]:
            hole = _page_placeholder(container)
            elements.append(hole)
            attached_by_container[container.id].append(hole.id)
        container.element_ids = attached_by_container[container.id]

    for extra in (features_container, constraints_container):
        extra.element_ids = [el.id for el in elements if el.container_id == extra.id]
        if extra.element_ids:
            extra.status = _group_status([el for el in elements if el.container_id == extra.id])
            extra.provenance = "client_confirmed" if extra.status == "confirmed" else "ai_suggested"
            containers.append(extra)

    summary = _build_summary(elements, containers, body.collisions)
    response = BlueprintResponse(
        project_category=category,
        project_category_reason=category_reason,
        title=title,
        containers=containers,
        elements=elements,
        collisions=body.collisions,
        summary=summary,
        warnings=[],
    )
    return validate_blueprint_response(response, body.request)


def _build_overview_blueprint(
    *,
    title: str,
    category: ProjectCategory,
    category_reason: str,
    items: list[ReviewedItem],
    collisions: list[BlueprintCollision],
    request: str,
) -> BlueprintResponse:
    groups: dict[ElementStatus, BlueprintContainer] = {
        "confirmed": BlueprintContainer(
            id="overview-confirmed",
            title="Confirmed Requirements",
            kind="overview_group",
            status="confirmed",
            provenance="client_confirmed",
            description="Requirements clearly confirmed by the client or approved by you.",
            in_navigation=False,
        ),
        "unclear": BlueprintContainer(
            id="overview-unclear",
            title="Unclear Requirements",
            kind="overview_group",
            status="unclear",
            provenance="ai_suggested",
            description="Requirements that need clarification before building.",
            in_navigation=False,
        ),
        "missing": BlueprintContainer(
            id="overview-missing",
            title="Missing Information",
            kind="overview_group",
            status="missing",
            provenance="ai_suggested",
            description="Important gaps not yet covered in the request.",
            in_navigation=False,
        ),
    }

    elements: list[BlueprintElement] = []
    for item in items:
        cid = groups[item.classification].id
        el = _to_element(item, cid, collisions)
        elements.append(el)
        groups[item.classification].element_ids.append(el.id)

    containers = [c for c in groups.values() if c.element_ids]
    summary = _build_summary(elements, containers, collisions)
    response = BlueprintResponse(
        project_category=category,
        project_category_reason=category_reason,
        title=title,
        containers=containers,
        elements=elements,
        collisions=collisions,
        summary=summary,
        warnings=[],
    )
    return validate_blueprint_response(response, request)


def _to_element(
    item: ReviewedItem, container_id: str, collisions: list[BlueprintCollision]
) -> BlueprintElement:
    return BlueprintElement(
        id=item.id,
        title=item.title,
        description=item.title if item.description == NOT_MENTIONED else item.description,
        category=str(item.category),
        status=item.classification,
        provenance=_provenance_for(item),
        source_text=item.source_text,
        reason=item.reason if item.classification != "confirmed" else None,
        question=item.question if item.classification != "confirmed" else None,
        options=item.options if item.classification != "confirmed" else [],
        container_id=container_id,
        kind=_kind_for(str(item.category)),
        collision_ids=_matching_collisions(item, collisions),
    )


def _group_status(elements: list[BlueprintElement]) -> ElementStatus:
    if any(el.status == "unclear" for el in elements):
        return "unclear"
    if any(el.status == "missing" for el in elements):
        return "missing"
    return "confirmed"


def _build_summary(
    elements: list[BlueprintElement],
    containers: list[BlueprintContainer],
    collisions: list[BlueprintCollision],
) -> BlueprintSummary:
    return BlueprintSummary(
        confirmed_count=sum(1 for el in elements if el.status == "confirmed"),
        unclear_count=sum(1 for el in elements if el.status == "unclear"),
        missing_count=sum(1 for el in elements if el.status == "missing"),
        collision_count=len(collisions),
        total_containers=len(containers),
    )


def _default_title(items: list[ReviewedItem]) -> str:
    for cat in ("business_domain", "project_type", "project_purpose"):
        for item in items:
            if str(item.category) == cat and item.description != NOT_MENTIONED:
                return item.title
    return "Project Blueprint"
