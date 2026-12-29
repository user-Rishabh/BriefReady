"""Tests the Interpretation Lab with the real Gemini API, using your key.

From the backend folder:
  python -m scripts.live_lab                    the bakery request (at least 4 AI calls)
  python -m scripts.live_lab gym_app law_firm   the named requests
  python -m scripts.live_lab all                all 24 requests (at least 96 AI calls)
  python -m scripts.live_lab --list             the names

It checks facts that code can check: three separate runs, the same settings, real quotes and correct counts.
Whether a disagreement makes sense has to be judged by a person, so read the output.
"""

import asyncio
import sys
from uuid import uuid4

from app.api.routes.interpretation import without_fallback
from app.core.config import get_settings
from app.core.errors import AnalysisError
from app.schemas.collision import ComparisonRequest, ComparisonResponse
from app.schemas.interpretation import RUN_NUMBERS, InterpretationRequest, InterpretationRun
from app.services.collision_comparison_service import compare_runs
from app.services.interpretation_service import run_interpretation
from app.services.llm_service import GeminiService
from tests.interpretation_cases import CASES

PAUSE_SECONDS = 20  # Keeps the check under free-tier limits per minute.
STATUS = {
    "agree": "AGREE",
    "same_guess": "SAME GUESS, NOT CONFIRMED",
    "partially_agree": "PARTIALLY AGREE",
    "disagree": "DISAGREE",
    "cannot_determine": "CANNOT DETERMINE",
}


def find_problems(message: str, runs: list[InterpretationRun], result: ComparisonResponse) -> list[str]:
    problems = []
    if len({run.run_id for run in runs}) != 3:
        problems.append("the runs are not separate")
    if any(run.settings != runs[0].settings for run in runs):
        problems.append("the runs have different settings")
    for run in runs:
        problems += [f"quote not in message: {item.source_text!r}" for item in run.items if item.source_text and item.source_text not in message]
    if result.score.comparable + result.score.cannot_determine != len(result.decisions):
        problems.append("the counts do not add up")
    if not any(len([p for p in d.positions if p.state != "not_mentioned"]) > 1 for d in result.decisions):
        problems.append("no item was matched across runs")
    return problems


def show(runs: list[InterpretationRun], result: ComparisonResponse) -> None:
    settings = runs[0].settings
    print(f"  model {settings.model}, thinking {settings.thinking_level}, prompt {settings.prompt_version}")
    for run in runs:
        seconds = (run.finished_at - run.started_at).total_seconds()
        print(f"  run {run.run_number}: {len(run.items)} items in {seconds:.1f} s, output {run.output_hash}")
    if result.identical_runs:
        print("  note: two runs returned exactly the same text")
    for decision in result.decisions:
        print(f"\n  [{STATUS[decision.status]}] {decision.title}")
        for position in decision.positions:
            text = "; ".join(position.descriptions) or "(not mentioned)"
            print(f"    {position.run_number}: {text}  ({', '.join(position.interpretation_types) or '-'})")
        print(f"    {decision.explanation} {decision.why}")
        print(f"    Ask: {decision.question}")
    score = result.score
    print(f"\n  {score.consistent} of {score.comparable} comparable decisions were understood the same way.")
    print(f"  {score.same_guess} of those {score.consistent} are shared guesses. {score.cannot_determine} could not be determined.")


async def main(names: list[str]) -> int:
    by_name = {case.name: case for case in CASES}
    if names == ["--list"]:
        print("\n".join(f"{case.name:<18} {case.kind}" for case in CASES))
        return 0
    names = list(by_name) if names == ["all"] else names or ["bakery"]
    unknown = [name for name in names if name not in by_name]
    if unknown:
        print(f"Unknown request: {', '.join(unknown)}. Use --list to see the names.")
        return 2

    settings = get_settings()
    llm = GeminiService(without_fallback(settings))
    failed = 0
    for index, name in enumerate(names):
        message = by_name[name].message
        if index:
            await asyncio.sleep(PAUSE_SECONDS)
        print(f"\n=== {name}\n{message}")
        session = uuid4()
        runs = await asyncio.gather(
            *(
                run_interpretation(InterpretationRequest(request=message, session_id=session, run_number=number), llm, settings)
                for number in RUN_NUMBERS
            ),
            return_exceptions=True,
        )
        broken = [run for run in runs if isinstance(run, BaseException)]
        if broken:
            for error in broken:
                if not isinstance(error, AnalysisError):
                    raise error
                print(f"  FAIL  a run failed: {error.code}: {error.message}")
            print("\nStopped early to save your quota. This is a service problem, not a wrong result.")
            return 1
        try:
            result = await compare_runs(ComparisonRequest(request=message, runs=runs), llm, settings)
        except AnalysisError as error:
            print(f"  FAIL  the comparison failed: {error.code}: {error.message}")
            return 1
        show(runs, result)
        problems = find_problems(message, runs, result)
        failed += bool(problems)
        print("  PASS" if not problems else "\n".join(f"  FAIL  {problem}" for problem in problems))

    print(f"\n{'All checks passed. Now read the decisions yourself.' if not failed else f'{failed} request(s) need a look.'}")
    return 1 if failed else 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(asyncio.run(main(sys.argv[1:])))
