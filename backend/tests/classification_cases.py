"""Test dataset for classification: client messages with the answers we expect.

The points are written by hand, so that this measures classification and not extraction.
Labels: C = should be confirmed, U = should be unclear, ? = people could reasonably disagree, not scored.
"must_miss" lists gaps that a good answer names. "must_not_miss" lists areas that the client did
mention, or that do not fit the project.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Case:
    name: str
    message: str
    points: list[tuple[str, str, str, str]]  # category, requirement, source_text, label
    must_miss: set[str] = field(default_factory=set)
    must_not_miss: set[str] = field(default_factory=set)


CASES = [
    Case(
        "bakery_sample",
        "Need a modern website for my bakery ASAP. Home, menu and contact page. People should be able to order cakes. I'll send photos. Budget 25k.",
        [
            ("project_type", "Website", "website for my bakery", "C"),
            ("page", "Home page", "Home", "C"),
            ("page", "Menu page", "menu", "C"),
            ("page", "Contact page", "contact page", "C"),
            ("asset_responsibility", "Client will send photos", "I'll send photos", "C"),
            ("design_preference", "Modern website", "modern", "U"),
            ("deadline", "ASAP", "ASAP", "U"),
            ("payment_or_ordering", "People can order cakes", "People should be able to order cakes", "U"),
            ("budget", "Budget 25k", "Budget 25k", "U"),
        ],
        must_miss={"content_responsibility"},
        must_not_miss={"deadline", "budget", "design", "pages", "payment_method", "user_roles"},
    ),
    Case(
        "detailed_website",
        "We need a 5 page website for our dental clinic: Home, About, Services, Blog and Contact. Patients book appointments through a form that emails our reception. We will write all the text and send our logo. Please use WordPress. Budget is Rs 60,000 and it must be live by 15 March 2027.",
        [
            ("project_type", "Website with 5 pages", "5 page website", "C"),
            ("page", "Blog page", "Blog", "C"),
            ("workflow", "Appointment form emails reception", "Patients book appointments through a form that emails our reception", "C"),
            ("content_responsibility", "Client writes the text", "We will write all the text", "C"),
            ("asset_responsibility", "Client sends the logo", "send our logo", "C"),
            ("technology_preference", "WordPress", "Please use WordPress", "C"),
            ("budget", "Rs 60,000", "Budget is Rs 60,000", "C"),
            ("deadline", "Live by 15 March 2027", "live by 15 March 2027", "C"),
        ],
        must_not_miss={"deadline", "budget", "content_responsibility", "pages", "payment_method", "user_roles"},
    ),
    Case(
        "very_vague",
        "Build a nice website quickly please.",
        [
            ("project_type", "Website", "website", "?"),
            ("design_preference", "Nice website", "nice", "U"),
            ("deadline", "Quickly", "quickly", "U"),
        ],
        must_miss={"pages"},
        must_not_miss={"deadline", "design", "payment_method", "user_roles", "delivery"},
    ),
    Case(
        "explicit_deadline",
        "One page website for my salon, with our address and price list. It has to be online by 5 February 2027.",
        [
            ("project_type", "One page website", "One page website", "C"),
            ("ui_component", "Address and price list", "our address and price list", "C"),
            ("deadline", "Online by 5 February 2027", "online by 5 February 2027", "C"),
        ],
        must_miss={"budget"},
        must_not_miss={"deadline", "payment_method", "user_roles"},
    ),
    Case(
        "ambiguous_deadline",
        "Can you make a portfolio website for my paintings? I need it soon, before the season starts.",
        [
            ("project_type", "Portfolio website", "portfolio website for my paintings", "C"),
            ("deadline", "Before the season starts", "I need it soon, before the season starts", "U"),
        ],
        must_miss={"budget"},
        must_not_miss={"deadline", "payment_method"},
    ),
    Case(
        "budget_without_currency",
        "Landing page for my tuition classes with a contact form. My budget is 15000.",
        [
            ("project_type", "Landing page", "Landing page for my tuition classes", "C"),
            ("ui_component", "Contact form", "a contact form", "C"),
            ("budget", "Budget is 15000", "My budget is 15000", "U"),
        ],
        must_miss={"deadline"},
        must_not_miss={"budget", "payment_method", "user_roles"},
    ),
    Case(
        "budget_with_currency",
        "Landing page for my tuition classes with a contact form. My budget is \u20b915,000 in total.",
        [
            ("project_type", "Landing page", "Landing page for my tuition classes", "C"),
            ("budget", "Total budget is \u20b915,000", "My budget is \u20b915,000 in total", "C"),
        ],
        must_miss={"deadline"},
        must_not_miss={"budget"},
    ),
    Case(
        "ambiguous_payment",
        "I sell handmade candles and want an online store. Customers should pay for their orders.",
        [
            ("project_type", "Online store", "online store", "C"),
            ("payment_or_ordering", "Customers pay for orders", "Customers should pay for their orders", "U"),
        ],
        must_not_miss={"payment_method"},
    ),
    Case(
        "explicit_payment",
        "Online store for my candles. Customers pay by UPI or card through Razorpay. No cash on delivery.",
        [
            ("project_type", "Online store", "Online store for my candles", "C"),
            ("payment_or_ordering", "Pay by UPI or card through Razorpay", "Customers pay by UPI or card through Razorpay", "C"),
            ("payment_or_ordering", "No cash on delivery", "No cash on delivery", "C"),
        ],
        must_not_miss={"payment_method"},
    ),
    Case(
        "missing_content_owner",
        "Please build a 4 page website for my law office: Home, Practice Areas, Our Team and Contact. Launch date 1 April 2027. Budget USD 900.",
        [
            ("project_type", "Website with 4 pages", "4 page website for my law office", "C"),
            ("page", "Practice Areas page", "Practice Areas", "C"),
            ("deadline", "Launch on 1 April 2027", "Launch date 1 April 2027", "C"),
            ("budget", "Budget of USD 900", "Budget USD 900", "C"),
        ],
        must_miss={"content_responsibility"},
        must_not_miss={"deadline", "budget", "pages", "payment_method"},
    ),
    Case(
        "explicit_content_owner",
        "Website for my cafe with a menu page and a gallery page. My sister will write the text and I will provide 20 photos.",
        [
            ("project_type", "Website", "Website for my cafe", "C"),
            ("page", "Gallery page", "a gallery page", "C"),
            ("content_responsibility", "Client's sister writes the text", "My sister will write the text", "C"),
            ("asset_responsibility", "Client provides 20 photos", "I will provide 20 photos", "C"),
        ],
        must_not_miss={"content_responsibility", "payment_method", "user_roles"},
    ),
    Case(
        "conflicting_login",
        "Online shop for soaps. No login needed. Customers should log in to see their past orders.",
        [
            ("project_type", "Online shop", "Online shop for soaps", "C"),
            ("authentication", "No login needed", "No login needed", "U"),
            ("authentication", "Customers log in to see past orders", "Customers should log in to see their past orders", "U"),
        ],
    ),
    Case(
        "contradictory_deadlines",
        "Make a wedding invitation website. Finish by Friday, but take two weeks if you need it.",
        [
            ("project_type", "Wedding invitation website", "wedding invitation website", "C"),
            ("deadline", "Finish by Friday", "Finish by Friday", "U"),
            ("deadline", "Two weeks if needed", "take two weeks if you need it", "U"),
        ],
        must_not_miss={"deadline", "payment_method", "delivery"},
    ),
    Case(
        "contradictory_budgets",
        "App for my gym members to see the class timetable. Budget is Rs 40,000. We cannot spend more than Rs 25,000.",
        [
            ("project_type", "App for gym members", "App for my gym members", "C"),
            ("budget", "Budget of Rs 40,000", "Budget is Rs 40,000", "U"),
            ("budget", "No more than Rs 25,000", "We cannot spend more than Rs 25,000", "U"),
        ],
        must_not_miss={"budget"},
    ),
    Case(
        "subjective_design",
        "I want a premium, clean and classy landing page for my yoga studio. Not boring.",
        [
            ("project_type", "Landing page", "landing page for my yoga studio", "C"),
            ("design_preference", "Premium, clean and classy", "premium, clean and classy", "U"),
            ("design_preference", "Not boring", "Not boring", "U"),
        ],
        must_not_miss={"design", "payment_method", "user_roles"},
    ),
    Case(
        "concrete_design",
        "Landing page for my yoga studio. Use dark green #1F4D3A and white, and the Lora font.",
        [
            ("project_type", "Landing page", "Landing page for my yoga studio", "C"),
            ("design_preference", "Dark green #1F4D3A and white", "Use dark green #1F4D3A and white", "C"),
            ("design_preference", "Lora font", "the Lora font", "C"),
        ],
        must_not_miss={"design"},
    ),
    Case(
        "incomplete_function",
        "We run a coaching centre. Need a website where students can book a demo class and get updates.",
        [
            ("project_type", "Website", "website", "C"),
            ("user_action", "Students get updates", "get updates", "U"),
            ("payment_or_ordering", "Students book a demo class", "students can book a demo class", "U"),
        ],
        must_not_miss={"payment_method", "delivery"},
    ),
    Case(
        "defined_roles",
        "School portal. Teachers upload homework, parents can only view it, and the principal can delete anything.",
        [
            ("project_type", "School portal", "School portal", "C"),
            ("user_action", "Teachers upload homework", "Teachers upload homework", "C"),
            ("user_action", "Parents can only view homework", "parents can only view it", "C"),
            ("user_action", "Principal can delete anything", "the principal can delete anything", "C"),
        ],
        must_not_miss={"payment_method", "delivery", "functional_behaviour"},
    ),
    Case(
        "no_budget",
        "Website for my travel agency with 6 tour packages and an enquiry form that emails me. Needed by 20 January 2027.",
        [
            ("project_type", "Website", "Website for my travel agency", "C"),
            ("feature", "Enquiry form that emails the client", "an enquiry form that emails me", "C"),
            ("deadline", "Needed by 20 January 2027", "Needed by 20 January 2027", "C"),
        ],
        must_miss={"budget"},
        must_not_miss={"deadline", "payment_method", "user_roles"},
    ),
    Case(
        "unclear_deliverables",
        "Design a logo for my food truck. Send me all the files at the end.",
        [
            ("project_type", "Logo", "logo for my food truck", "C"),
            ("deliverable", "All the files", "all the files", "U"),
        ],
        must_not_miss={"pages", "payment_method", "user_roles", "delivery"},
    ),
    Case(
        "multiple_stakeholders",
        "Food delivery app for our town. Restaurants add their menus, riders accept deliveries and customers track the rider on a map.",
        [
            ("project_type", "Food delivery app", "Food delivery app for our town", "C"),
            ("user_action", "Restaurants add menus", "Restaurants add their menus", "C"),
            ("user_action", "Riders accept deliveries", "riders accept deliveries", "C"),
            ("feature", "Customers track the rider on a map", "customers track the rider on a map", "C"),
        ],
        must_miss={"budget"},
        must_not_miss={"functional_behaviour"},
    ),
    Case(
        "uncertain_wishes",
        "Simple blog for my recipes. Maybe add a newsletter. Search would be good if possible.",
        [
            ("project_type", "Blog", "blog for my recipes", "C"),
            ("feature", "Possible newsletter", "Maybe add a newsletter", "U"),
            ("feature", "Search if possible", "Search would be good if possible", "U"),
        ],
        must_not_miss={"payment_method", "user_roles", "delivery"},
    ),
    Case(
        "extremely_short",
        "Need an app for my shop.",
        [("project_type", "App", "app for my shop", "?")],
        must_miss={"functional_behaviour"},
        must_not_miss={"user_roles"},
    ),
    Case(
        "nearly_complete",
        "Two page website for our NGO: Home and Donate. Donors pay by card through Stripe. Use our blue #0B4F9C and white brand colours. We write the text and send photos by 10 January 2027. Go live on 1 February 2027. Budget GBP 1,200 including one year of maintenance by you. It is finished when a test donation reaches our account.",
        [
            ("project_type", "Two page website", "Two page website for our NGO", "C"),
            ("payment_or_ordering", "Donors pay by card through Stripe", "Donors pay by card through Stripe", "C"),
            ("design_preference", "Blue #0B4F9C and white brand colours", "Use our blue #0B4F9C and white brand colours", "C"),
            ("content_responsibility", "Client writes the text", "We write the text", "C"),
            ("deadline", "Go live on 1 February 2027", "Go live on 1 February 2027", "C"),
            ("budget", "GBP 1,200 including one year of maintenance", "Budget GBP 1,200 including one year of maintenance by you", "C"),
        ],
        must_not_miss={"deadline", "budget", "design", "content_responsibility", "payment_method", "maintenance", "definition_of_done"},
    ),
]


def build_extraction(case: Case) -> dict:
    """The case's points, in the same shape as the /extract response."""
    from app.schemas.requirements import SECTION_BY_CATEGORY, SECTION_CATEGORIES

    extraction: dict = {section: [] for section in SECTION_CATEGORIES} | {"extraction_warnings": []}
    for number, (category, requirement, source_text, _) in enumerate(case.points, start=1):
        extraction[SECTION_BY_CATEGORY[category]].append(
            {
                "id": f"req-{number}",
                "requirement": requirement,
                "category": category,
                "source_text": source_text,
                "extraction_type": "explicit",
                "notes": None,
            }
        )
    return extraction


def labels(case: Case) -> dict[str, str]:
    return {f"req-{number}": point[3] for number, point in enumerate(case.points, start=1)}
