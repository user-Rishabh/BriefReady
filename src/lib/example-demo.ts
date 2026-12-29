/** Written by hand for the landing page. The visitor answers as the client. This is not AI output. */
export const exampleQuestions: Record<string, { question: string; answers: string[] }> = {
  ordering: { question: "How should people order cakes?", answers: ["Order form", "WhatsApp", "Online payment"] },
  deadline: { question: "When do you need the website?", answers: ["In 2 weeks", "In 1 month", "In 3 months"] },
  budget: { question: "Which currency is the 25k in?", answers: ["Indian rupees", "US dollars"] },
  style: { question: "What does modern mean to you?", answers: ["Clean and simple", "Bold and colourful"] },
  copy: { question: "Who writes the text on each page?", answers: ["I will", "You do it"] },
};

/** The order in which the demo asks. */
export const questionOrder = ["ordering", "deadline", "budget", "style", "copy"];

export const guesses = [
  {
    phrase: "order cakes",
    readings: ["Customers pay online and pick a delivery time", "A menu with a phone number", "A simple order form"],
  },
  {
    phrase: "modern",
    readings: ["Bright, like the shop next door", "Large photos and moving parts", "Plain white with a lot of space"],
  },
  { phrase: "ASAP", readings: ["This weekend", "In about two weeks", "After the current project, next month"] },
];
