"""24 client requests for the Interpretation Lab, with hand-written AI replies.

The replies are invented to test the rules. They are not real AI output, so they say nothing about real accuracy.
"""

from dataclasses import dataclass, field

from tests.samples import SAMPLES


@dataclass
class Topic:
    """One decision. readings holds one (description, type, quote) per run, or None if the run does not mention it."""

    title: str
    category: str
    readings: list[tuple[str, str, str | None] | None]
    expected: str
    letters: str = "aaa"
    certain: bool = True
    stated: bool = False


@dataclass
class LabCase:
    name: str
    kind: str
    message: str
    topics: list[Topic] = field(default_factory=list)


def said(text, quote):
    return (text, "explicit", quote)


def guess(text, quote=None):
    return (text, "inferred", quote)


def unsure(text, quote=None):
    return (text, "unresolved", quote)


def same(reading):
    return [reading] * 3


CASES = [
    LabCase("bakery", "ambiguous ordering", SAMPLES["bakery"], [
        Topic("Pages", "page", [
            said("Home, menu and contact pages", "Home, menu and contact page"),
            said("Three pages: home, menu, contact", "Home, menu and contact page"),
            said("Home page, menu page and contact page", "Home, menu and contact page"),
        ], "agree", stated=True),
        Topic("Cake ordering method", "workflow", [
            guess("Customers fill in an order form", "order cakes"),
            guess("Customers message the bakery on WhatsApp", "order cakes"),
            guess("Customers pay in an online checkout", "order cakes"),
        ], "disagree", "abc"),
        Topic("Photos", "client_responsibility", same(said("The client sends the photos", "I'll send photos")), "agree", stated=True),
        Topic("Page text", "unassigned_responsibility", [
            guess("The client writes the text"), guess("The client writes all page text"), guess("We write the text"),
        ], "partially_agree", "aab"),
    ]),
    LabCase("dental_clinic", "detailed specification", SAMPLES["clear_and_detailed"], [
        Topic("Technology", "technology", same(said("Build it with WordPress", "Please use WordPress")), "agree", stated=True),
        Topic("Budget", "budget", same(said("Rs 60,000", "Rs 60,000")), "agree", stated=True),
        Topic("Deadline", "deadline", same(said("Live by 15 March 2027", "live by 15 March 2027")), "agree", stated=True),
        Topic("Appointment booking", "workflow", same(said("A form that emails the reception", "a form that emails our reception")), "agree", stated=True),
    ]),
    LabCase("nice_website", "very short message", SAMPLES["short_and_vague"], [
        Topic("Purpose", "objective", same(unsure("What the website is for")), "cannot_determine"),
        Topic("Pages", "page", [guess("One landing page"), guess("Home, about and contact"), guess("Home, about, services, blog and contact")], "disagree", "abc"),
        Topic("Contact form", "feature", same(guess("Visitors can send a message through a contact form")), "same_guess"),
    ]),
    LabCase("photographer", "vague website", SAMPLES["missing_budget"], [
        Topic("Deadline", "deadline", same(said("By the end of January", "by end of January")), "agree", stated=True),
        Topic("Selling prints", "feature", [guess("Visitors can order prints"), None, None], "cannot_determine"),
    ]),
    LabCase("yoga_studio", "vague website", SAMPLES["subjective_terms"], [
        Topic("Visual style", "design", [
            guess("White space, thin type and one photo", "clean and classy"),
            guess("Dark colours with gold details", "premium looking"),
            guess("A lot of white space and light type", "clean"),
        ], "partially_agree", "aba"),
    ]),
    LabCase("soap_store", "conflicting deadlines", SAMPLES["conflicting"], [
        Topic("Deadline", "deadline", [
            said("Finish by Friday", "Finish by Friday"), said("Take two weeks", "take two weeks if you need it"),
            unsure("Friday or two weeks", "Finish by Friday"),
        ], "disagree", "abc"),
        Topic("Customer accounts", "feature", [
            said("No login", "No login needed"), said("Customers log in", "Customers should log in"),
            said("Customers log in to see orders", "log in to see their orders"),
        ], "partially_agree", "abb"),
    ]),
    LabCase("gym_app", "detailed specification", SAMPLES["many_features"], [
        Topic("Payment", "feature", same(said("Members pay by card", "pay by card")), "agree", stated=True),
        Topic("Platform", "technology", [guess("An iPhone and Android app", "an app"), guess("A web app", "an app"), guess("An iPhone and Android app", "an app")], "partially_agree", "aba"),
    ]),
    LabCase("mood_website", "vague website", SAMPLES["unusual"], [
        Topic("Reading the mood", "behaviour", same(unsure("How a website can read thoughts", "through their thoughts")), "cannot_determine"),
        Topic("Blog", "page", [guess("Add a blog", "Maybe add a blog"), guess("Leave the blog out", "Maybe add a blog"), unsure("Whether a blog is wanted", "Maybe add a blog")], "disagree", "abc"),
    ]),
    LabCase("tiffin_service", "ambiguous ordering", "I run a tiffin service in Nagpur. Make a website where people can order daily meals.", [
        Topic("Kind of order", "workflow", [
            guess("A monthly subscription", "order daily meals"), guess("One meal at a time", "order daily meals"),
            guess("Customers subscribe for a month", "order daily meals"),
        ], "partially_agree", "aba"),
    ]),
    LabCase("flower_shop", "ambiguous ordering", "Website for my flower shop please. Customers choose a bouquet and place an order for delivery.", [
        Topic("Delivery area", "other_constraint", [guess("Within the city"), guess("Anywhere in the country"), None], "disagree", "abc"),
        Topic("Choosing a bouquet", "user_action", same(said("Customers choose a bouquet", "Customers choose a bouquet")), "agree", stated=True),
    ]),
    LabCase("tuition_fees", "ambiguous payment", "Need a site for my tuition classes. Parents should be able to pay fees easily.", [
        Topic("Payment method", "feature", [
            guess("UPI payment link", "pay fees easily"), guess("Card payment on the site", "pay fees easily"),
            guess("Bank details shown on a page", "pay fees easily"),
        ], "disagree", "abc"),
    ]),
    LabCase("donation_page", "ambiguous payment", "Our animal shelter wants a page to collect donations. Some people give every month.", [
        Topic("Monthly donations", "feature", [
            guess("Automatic monthly payment", "give every month"), guess("A reminder each month", "give every month"),
            guess("The card is charged each month by itself", "give every month"),
        ], "partially_agree", "aba"),
    ]),
    LabCase("school_portal", "unclear user roles", "Build a portal for our school where teachers and parents can see marks and notices.", [
        Topic("Who enters marks", "user_action", [guess("Teachers enter marks"), guess("The office enters marks"), None], "disagree", "abc"),
        Topic("Accounts", "feature", same(guess("Everyone gets a login")), "same_guess"),
    ]),
    LabCase("housing_society", "unclear user roles", "We want an app for our housing society. The committee and residents will use it for complaints.", [
        Topic("Who closes a complaint", "workflow", [guess("The committee"), guess("The resident"), unsure("Who may close it")], "disagree", "abc"),
    ]),
    LabCase("event_page", "conflicting deadlines", "Event website needed by Monday. The event is on 20 June, so there is no hurry at all.", [
        Topic("Deadline", "deadline", [
            said("Monday", "by Monday"), said("Before 20 June", "The event is on 20 June"), said("By Monday", "needed by Monday"),
        ], "partially_agree", "aba"),
    ]),
    LabCase("restaurant_menu", "unclear responsibilities", "Please make a website for my restaurant with a menu that changes every week.", [
        Topic("Who updates the menu", "unassigned_responsibility", [
            guess("The owner updates it in an admin area", "a menu that changes every week"),
            guess("We update it every week", "a menu that changes every week"),
            guess("The owner sends it and we update it", "a menu that changes every week"),
        ], "disagree", "abc"),
    ]),
    LabCase("law_firm", "unclear responsibilities", "New website for our law firm. Four lawyers, each with a profile. The text still has to be written.", [
        Topic("Who writes the text", "unassigned_responsibility", [
            guess("The lawyers", "The text still has to be written"), guess("The developer", "The text still has to be written"),
            guess("A copywriter", "The text still has to be written"),
        ], "disagree", "abc"),
        Topic("Lawyer profiles", "page_section", same(said("Four profiles", "Four lawyers, each with a profile")), "same_guess"),
    ]),
    LabCase("shopify_store", "technology preference", "Set up a Shopify store for my jewellery brand with about 40 products. Use the Dawn theme.", [
        Topic("Theme", "technology", same(said("The Dawn theme", "Use the Dawn theme")), "agree", stated=True),
        Topic("Adding products", "unassigned_responsibility", [guess("We add 40 products"), guess("The client adds the products"), guess("We enter all products")], "partially_agree", "aba"),
    ]),
    LabCase("react_dashboard", "technology preference", "Internal dashboard in React with Supabase. Show daily sales from our Excel sheet.", [
        Topic("Data source", "external_dependency", [
            guess("Someone uploads the Excel sheet each day", "our Excel sheet"), guess("The sheet is read automatically", "our Excel sheet"),
            guess("A daily upload by hand", "our Excel sheet"),
        ], "partially_agree", "aba"),
    ]),
    LabCase("one_line_app", "very short message", "Make an app like Uber for plumbers.", [
        Topic("Assigning a plumber", "workflow", [guess("The nearest plumber accepts"), guess("The customer picks one from a list"), guess("An operator sends one")], "disagree", "abc"),
        Topic("Live map", "feature", [guess("The plumber moves on a map", "like Uber"), guess("The customer sees the plumber on a map", "like Uber"), None], "partially_agree"),
    ]),
    LabCase("landing_copy", "clear request", "One landing page in English. I will write the text and send the logo. Budget is $500, ready by 1 May 2027.", [
        Topic("Budget", "budget", same(said("$500", "Budget is $500")), "agree", stated=True),
        Topic("Language", "other_constraint", same(said("English", "in English")), "agree", stated=True),
    ]),
    LabCase("travel_blog", "clear request", "Travel blog on WordPress with Home, Blog and About pages. No shop. I add the posts myself.", [
        Topic("Home page", "page", same(said("Home", "Home, Blog and About pages")), "agree", stated=True),
        Topic("Blog page", "page", same(said("Blog", "Home, Blog and About pages")), "agree", stated=True),
        Topic("Shop", "feature", same(said("No shop", "No shop")), "agree", stated=True),
    ]),
    LabCase("salon_booking", "ambiguous ordering", "Hair salon website, customers should book a time slot. Two stylists work here.", [
        Topic("Confirming a booking", "behaviour", [
            guess("Booked at once", "book a time slot"), guess("The salon confirms by hand", "book a time slot"), guess("Confirmed right away", "book a time slot"),
        ], "cannot_determine", "aba", certain=False),
    ]),
    LabCase("hindi_message", "vague website", "मेरी किराने की दुकान के लिए एक अच्छी वेबसाइट बनाओ, लोग सामान मंगवा सकें।", [
        Topic("Getting the goods", "workflow", [guess("Home delivery", "सामान मंगवा सकें"), guess("Customers collect the goods", "सामान मंगवा सकें"), guess("Delivered to the home", "सामान मंगवा सकें")], "partially_agree", "aba"),
    ]),
]


def run_reply(case: LabCase, run_number: int) -> dict:
    items = []
    for topic in case.topics:
        reading = topic.readings[run_number - 1]
        if reading:
            text, kind, quote = reading
            items.append({"title": topic.title, "description": text, "category": topic.category,
                          "interpretation_type": kind, "source_text": quote, "confidence": "medium"})
    # Every run needs at least one item, even if it mentions none of the topics.
    return {"items": items or [filler(run_number)]}


def filler(run_number: int) -> dict:
    return {"title": f"Other detail {run_number}", "description": f"Only run {run_number} says this", "category": "outcome",
            "interpretation_type": "inferred", "source_text": None, "confidence": "low"}


def comparison_reply(case: LabCase, runs: list[dict]) -> dict:
    decisions = []
    for topic in case.topics:
        members = [
            {"item_id": item["id"], "meaning": letter}
            for run, letter in zip(runs, topic.letters)
            for item in run["items"]
            if item["title"] == topic.title
        ]
        decisions.append({"title": topic.title, "members": members, "certain": topic.certain, "stated_by_client": topic.stated,
                          "why": "The message does not say how.", "question": f"What would you like for this: {topic.title}?"})
    return {"decisions": decisions}
