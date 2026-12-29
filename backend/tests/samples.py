"""Client messages shared by the automated tests and the live check."""

BAKERY = (
    "Need a modern website for my bakery ASAP. Home, menu and contact page. "
    "People should be able to order cakes. I'll send photos. Budget 25k."
)

SAMPLES = {
    "bakery": BAKERY,
    "clear_and_detailed": (
        "We need a 5 page website for our dental clinic in Pune: Home, About, Services, Blog and Contact. "
        "Patients must be able to book appointments through a form that emails our reception. "
        "It should work well on mobile phones. We will write all the text and send our logo. "
        "Please use WordPress. Budget is Rs 60,000 and it must be live by 15 March 2027. "
        "At the end we want the source files and a short training video."
    ),
    "short_and_vague": "Build a nice website quickly please.",
    "missing_budget": (
        "Looking for a portfolio website for my photography work. Gallery and contact page. Needed by end of January."
    ),
    "subjective_terms": (
        "I want a simple, premium looking landing page for my yoga studio. Something clean and classy, not boring."
    ),
    "conflicting": (
        "Create an online store for handmade soaps. No login needed. Customers should log in to see their orders. "
        "Finish by Friday, but take two weeks if you need it."
    ),
    "many_features": (
        "We want an app for our gym. Members sign up, choose a plan, pay by card and book classes. "
        "Trainers can add classes and mark attendance. Send a reminder by SMS before each class. "
        "Connect it to Google Calendar. An admin dashboard should show monthly revenue."
    ),
    "unusual": (
        "Make a website that reads the visitor's mood through their thoughts and changes the background music. "
        "It must work without internet and load in 0 seconds. Maybe add a blog."
    ),
}
