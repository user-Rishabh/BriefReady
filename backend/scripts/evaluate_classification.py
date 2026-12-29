"""Measures classification with the real AI on the dataset in tests/classification_cases.py.

From the backend folder:
  python -m scripts.evaluate_classification                 all cases, one AI call each
  python -m scripts.evaluate_classification bakery_sample   only the named cases

Method: the AI and the rules classify hand-written points, and the result is compared with labels
written by the BriefReady team. Points marked "?" are not scored. The dataset is small and written by
one team, so quote the result as "x of y points on our own test set", not as general accuracy.
"""

import asyncio
import sys
from collections import Counter

from app.core.config import get_settings
from app.core.errors import AnalysisError
from app.schemas.classification import ClassificationResponse
from app.schemas.requirements import ExtractionResponse
from app.services.classification_service import classify_requirements
from app.services.llm_service import GeminiService
from tests.classification_cases import CASES, Case, build_extraction, labels

PAUSE_SECONDS = 15  # Keeps the check under free-tier limits per minute.


def score(case: Case, result: ClassificationResponse) -> tuple[Counter, list[str]]:
    counts: Counter = Counter()
    problems: list[str] = []
    placed = {item.id: item for item in [*result.confirmed, *result.unclear]}

    for id_, label in labels(case).items():
        item = placed.get(id_)
        if item is None or item.source_text not in case.message:
            counts["bad evidence"] += 1
            problems.append(f"bad evidence: {id_}")
            continue
        if label == "?":
            continue
        expected = "confirmed" if label == "C" else "unclear"
        counts["points"] += 1
        if item.classification == expected:
            counts["correct"] += 1
        elif expected == "unclear":
            counts["false confirmed"] += 1
            problems.append(f"wrongly confirmed: {item.source_text!r}")
        else:
            counts["over-cautious"] += 1
            problems.append(f"should be confirmed: {item.source_text!r} ({item.reason})")

    suggested = {str(item.category) for item in result.missing}
    counts["gaps expected"] += len(case.must_miss)
    counts["gaps found"] += len(case.must_miss & suggested)
    counts["wrong gaps"] += len(case.must_not_miss & suggested)
    problems += [f"gap not found: {area}" for area in sorted(case.must_miss - suggested)]
    problems += [f"wrong gap: {area}" for area in sorted(case.must_not_miss & suggested)]
    return counts, problems


async def main(names: list[str]) -> int:
    known = {case.name for case in CASES}
    if unknown := [name for name in names if name not in known]:
        print(f"Unknown case: {', '.join(unknown)}. Choose from: {', '.join(sorted(known))}")
        return 2

    cases = [case for case in CASES if not names or case.name in names]
    llm = GeminiService(get_settings())
    totals: Counter = Counter()
    done = 0
    service_errors_in_a_row = 0

    for index, case in enumerate(cases):
        if index:
            await asyncio.sleep(PAUSE_SECONDS)
        print(f"\n=== {case.name}\n{case.message}")
        extraction = ExtractionResponse.model_validate(build_extraction(case))
        try:
            result = await classify_requirements(case.message, extraction, llm)
        except AnalysisError as error:
            print(f"  NOT MEASURED  {error.code}: {error.message}")
            service_errors_in_a_row += 1
            if not error.retryable or service_errors_in_a_row == 2:
                print("\nStopped early to save your daily quota.")
                break
            continue
        service_errors_in_a_row = 0
        done += 1

        for item in [*result.confirmed, *result.unclear, *result.missing]:
            quote = f"  <-  {item.source_text!r}" if item.source_text else ""
            print(f"  {item.classification.upper():<10}{item.title}{quote}")
            if item.question:
                options = f"  [{' / '.join(item.options)}]" if item.options else ""
                print(f"            {item.question}{options}")
        for warning in result.validation_warnings:
            print(f"  rule: {warning.message}")

        counts, problems = score(case, result)
        totals += counts
        print("  OK" if not problems else "\n".join(f"  CHECK  {problem}" for problem in problems))

    print(f"\nMeasured {done} of {len(cases)} cases")
    print(f"  Points classified as expected:     {totals['correct']} of {totals['points']}")
    print(f"  Wrongly confirmed:                 {totals['false confirmed']}")
    print(f"  Too cautious (should be confirmed): {totals['over-cautious']}")
    print(f"  Expected gaps found:               {totals['gaps found']} of {totals['gaps expected']}")
    print(f"  Wrong gaps suggested:              {totals['wrong gaps']}")
    print(f"  Points with bad evidence:          {totals['bad evidence']}")
    print("Read the questions above yourself: their quality is not scored.")
    return 0 if done == len(cases) else 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(asyncio.run(main(sys.argv[1:])))
