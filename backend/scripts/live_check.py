"""Runs every sample message through the real Gemini API and checks the results.

From the backend folder:
  python -m scripts.live_check           all samples
  python -m scripts.live_check bakery    only the named samples
"""

import asyncio
import sys

from app.core.config import get_settings
from app.core.errors import AnalysisError
from app.schemas.requirements import SECTION_CATEGORIES, ExtractionResponse
from app.services.extraction_service import extract_requirements
from app.services.llm_service import GeminiService
from tests.samples import SAMPLES

PAUSE_SECONDS = 15  # Keeps the check under free-tier limits per minute.

# Categories each sample must produce, and categories it must not.
EXPECTED: dict[str, tuple[set[str], set[str]]] = {
    "bakery": (
        {"project_type", "business_domain", "page", "budget", "deadline", "design_preference"},
        {"authentication", "deliverable"},
    ),
    "clear_and_detailed": ({"page", "budget", "deadline", "technology_preference", "deliverable"}, set()),
    "short_and_vague": ({"project_type"}, {"budget", "page", "authentication", "deliverable"}),
    "missing_budget": ({"page", "deadline"}, {"budget"}),
    "subjective_terms": ({"design_preference"}, {"budget", "deadline"}),
    "conflicting": ({"deadline"}, {"budget"}),
    "many_features": ({"integration"}, {"budget", "deadline"}),
    "unusual": ({"performance"}, {"budget", "deadline"}),
}


def find_problems(name: str, result: ExtractionResponse) -> list[str]:
    items = [entry for section in SECTION_CATEGORIES for entry in getattr(result, section)]
    found = {str(entry.category) for entry in items}
    required, forbidden = EXPECTED[name]

    problems = [f"quote not in message: {entry.source_text!r}" for entry in items if entry.source_text not in SAMPLES[name]]
    problems += [f"expected but not found: {category}" for category in sorted(required - found)]
    problems += [f"should not be there: {category}" for category in sorted(forbidden & found)]
    if name == "bakery" and sum(entry.category == "page" for entry in items) != 3:
        problems.append("expected exactly 3 pages")
    if name == "conflicting" and sum(entry.category == "deadline" for entry in items) < 2:
        problems.append("expected both deadlines")
    if name == "clear_and_detailed":
        categories = {entry.source_text: str(entry.category) for entry in items}
        problems += [
            f"{quote!r} should not be {category}"
            for quote, category in categories.items()
            if ("Pune" in quote and category == "platform_constraint")
            or ("mobile phones" in quote and category == "performance")
        ]
    return problems


async def main(names: list[str]) -> int:
    unknown = [name for name in names if name not in SAMPLES]
    if unknown:
        print(f"Unknown sample: {', '.join(unknown)}. Choose from: {', '.join(SAMPLES)}")
        return 2

    llm = GeminiService(get_settings())
    failed = 0
    service_errors_in_a_row = 0

    for index, name in enumerate(names or SAMPLES):
        message = SAMPLES[name]
        if index:
            await asyncio.sleep(PAUSE_SECONDS)
        print(f"\n=== {name}\n{message}")
        try:
            result = await extract_requirements(message, llm)
        except AnalysisError as error:
            print(f"  FAIL  {error.code}: {error.message}")
            failed += 1
            service_errors_in_a_row += 1
            if not error.retryable or service_errors_in_a_row == 2:
                print("\nStopped early to save your daily quota. This is a service problem, not a wrong result.")
                return 1
            continue
        service_errors_in_a_row = 0

        for section in SECTION_CATEGORIES:
            for entry in getattr(result, section):
                mark = "  (interpreted)" if entry.extraction_type == "interpreted" else ""
                print(f"  {entry.category:<24} {entry.requirement}  <-  {entry.source_text!r}{mark}")
        for warning in result.extraction_warnings:
            print(f"  warning: {warning.message}")

        problems = find_problems(name, result)
        failed += bool(problems)
        print("  PASS" if not problems else "\n".join(f"  FAIL  {problem}" for problem in problems))

    print(f"\n{'All samples passed.' if not failed else f'{failed} sample(s) need a look.'}")
    return 1 if failed else 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(asyncio.run(main(sys.argv[1:])))
