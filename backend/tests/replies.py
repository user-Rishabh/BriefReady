"""Hand-written AI replies for the sample messages. Some contain deliberate mistakes."""

from tests.conftest import item

REPLIES = {
    "bakery": [
        item("project_type", "Website", "website"),
        item("business_domain", "Bakery", "bakery"),
        item("page", "Home page", "Home"),
        item("page", "Menu page", "menu"),
        item("page", "Contact page", "contact page"),
        item("payment_or_ordering", "People can order cakes", "People should be able to order cakes"),
        item("design_preference", "Modern website", "modern website"),
        item("deadline", "ASAP", "ASAP"),
        item("budget", "Budget of 25k", "Budget 25k"),
        item("asset_responsibility", "Client will send photos", "I'll send photos"),
    ],
    "clear_and_detailed": [
        item("project_type", "Website with 5 pages", "5 page website"),
        item("business_domain", "Dental clinic", "dental clinic"),
        *[item("page", f"{name} page", name) for name in ("Home", "About", "Services", "Blog", "Contact")],
        item("workflow", "Appointment form emails reception", "book appointments through a form that emails our reception"),
        item("platform_constraint", "Works well on mobile phones", "work well on mobile phones"),
        item("content_responsibility", "Client writes the text", "We will write all the text"),
        item("asset_responsibility", "Client sends the logo", "send our logo"),
        item("technology_preference", "WordPress", "Please use WordPress"),
        item("budget", "Rs 60,000", "Budget is Rs 60,000"),
        item("deadline", "Live by 15 March 2027", "live by 15 March 2027"),
        item("deliverable", "Source files", "source files"),
        item("deliverable", "Short training video", "a short training video"),
    ],
    "short_and_vague": [
        item("project_type", "Website", "website"),
        item("design_preference", "Nice website", "nice"),
        item("deadline", "Quickly", "quickly"),
        item("page", "Home page", "home page"),
    ],
    "missing_budget": [
        item("project_type", "Portfolio website", "portfolio website"),
        item("page", "Gallery", "Gallery"),
        item("page", "Contact page", "contact page"),
        item("deadline", "End of January", "by end of January"),
        item("budget", "Low budget", "budget"),
    ],
    "subjective_terms": [
        item("project_type", "Landing page", "landing page"),
        item("design_preference", "Simple and premium looking", "simple, premium looking"),
        item("design_preference", "Clean and classy", "clean and classy"),
        item("design_preference", "Not boring", "not boring", "interpreted", "The client gives no example."),
    ],
    "conflicting": [
        item("project_type", "Online store", "online store"),
        item("authentication", "No login needed", "No login needed", notes="Conflicts with customers logging in."),
        item("authentication", "Customers log in to see orders", "Customers should log in to see their orders"),
        item("deadline", "Finish by Friday", "Finish by Friday"),
        item("deadline", "Two weeks if needed", "take two weeks if you need it"),
    ],
    "many_features": [
        item("project_type", "App", "app"),
        item("authentication", "Members sign up", "Members sign up"),
        item("payment_or_ordering", "Members pay by card", "pay by card"),
        item("workflow", "Members book classes", "book classes"),
        item("feature", "Trainers mark attendance", "mark attendance"),
        item("feature", "SMS reminder before each class", "Send a reminder by SMS before each class"),
        item("integration", "Google Calendar", "Connect it to Google Calendar"),
        item("module", "Admin dashboard with monthly revenue", "An admin dashboard should show monthly revenue"),
    ],
    "unusual": [
        item("feature", "Reads the visitor's mood through their thoughts", "reads the visitor's mood through their thoughts"),
        item("performance", "Loads in 0 seconds", "load in 0 seconds"),
        item("platform_constraint", "Works without internet", "work without internet"),
        item("page", "Possibly a blog", "Maybe add a blog", "interpreted", "The client is not sure."),
    ],
}
