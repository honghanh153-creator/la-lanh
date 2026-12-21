"""Week 3 milestone, "no sentence states more than the data holds" (#1116/#1117, plan §Tuần 3).

A reader with a birth date only, or with an approximate birth time, must not be read as if the
chart were exact. This test renders the real deterministic readings (every sign, every reader-chosen
lens, Daily plus the three other reading purposes) for both groups and scans every sentence the
reader could see: hook, thesis, scene, transit, action, disclaimer, Lá's lines and each evidence
claim. Two rules, both machine checks, not a score:

* no sentence of certainty ("chắc chắn", "nhất định", "luôn luôn", fate words);
* nothing that needs an exact time: no house, rising sign, angle or Midheaven wording, and no
  house, angle or aspect factor in the plan.

The scanner is itself pinned against sentences that must be caught, so a loosened pattern turns
the test red. Synthetic charts only.
"""

import re
import unicodedata
from collections import Counter
from collections.abc import Iterator
from datetime import date, timedelta

import pytest

from app.domains.astro.models import DateOnlySunResult, NatalChart, TimePrecision, ZodiacSign
from app.domains.readings.companion import companion_issue_entry
from app.domains.readings.companion_pool import roast_companion_line
from app.domains.readings.models import (
    BackgroundLens,
    FactorKind,
    ReadingCandidate,
    ReadingPlan,
    ReadingPurpose,
)
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from scripts.review_content_release import _date_only, _full_chart

# Words that claim certainty or fate. Matched on text folded to lower case without marks.
CERTAINTY = re.compile(
    r"chac chan|nhat dinh|chac hang|chac la\b|luon luon|se luon|se xay ra|dam bao|"
    r"khong the sai|dinh menh|so phan"
)
# A negated or hedged form ("chưa chắc là", "không nhất định") says less, not more.
NEGATED = re.compile(
    r"\b(?:chua|khong|chang|dau phai|khong phai)\s+(?:chac chan|chac hang|chac la|nhat dinh)\b"
)
# Wording that only an exact birth time can support.
NEEDS_EXACT_TIME = re.compile(
    r"cung moc|cung len\b|thien dinh|\bascendant\b|\brising\b|\bmidheaven\b|\bmc\b|\basc\b|"
    r"\bnha so \d|\bnha thu \d|\bnha \d{1,2}\b|\bhouse\b"
)
EXACT_TIME_FACTORS = {FactorKind.HOUSE_PLACEMENT, FactorKind.ANGLE, FactorKind.NATAL_ASPECT}
LENSES = [
    lens for lens in BackgroundLens if lens not in (BackgroundLens.AUTO, BackgroundLens.MONEY)
]
PURPOSES = list(ReadingPurpose)


def _fold(text: str) -> str:
    stripped = "".join(
        char
        for char in unicodedata.normalize("NFD", text.casefold())
        if unicodedata.category(char) != "Mn"
    )
    return stripped.replace("đ", "d")


def violations(text: str, *, allow_time_words: bool = False) -> list[str]:
    folded = _fold(text)
    found = []
    if CERTAINTY.search(NEGATED.sub(" ", folded)):
        found.append("certainty")
    if not allow_time_words and NEEDS_EXACT_TIME.search(folded):
        found.append("needs_exact_time")
    return found


def default_companion_lines(
    candidate: ReadingCandidate, purpose: ReadingPurpose
) -> Iterator[tuple[str, str]]:
    """Lá's line the reader actually sees on a Daily card, resolved as the projection does.

    The planner call below has no daily variety, so ``candidate.companion`` stays empty and
    ``application._companion_line`` falls back to the authored line of the card's issue (and the
    roast wording of that line). Scan that, not only the candidate fields.
    """

    if purpose is not ReadingPurpose.DAILY_NOTE:
        return
    blueprint = candidate.semantic_blueprint
    direct = (
        candidate.companion
        or companion_issue_entry(blueprint.mechanism_key if blueprint else None).line.direct
    )
    yield "companion_default", direct
    yield "companion_default_roast", roast_companion_line(direct)


def sentences(candidate: ReadingCandidate) -> Iterator[tuple[str, str]]:
    for name in ("hook", "thesis", "manifestation", "transit", "micro_action", "disclaimer"):
        value = getattr(candidate, name)
        if value:
            yield name, value
    for name in ("companion", "companion_roast"):
        value = getattr(candidate, name, None)
        if value:
            yield name, value
    yield "evidence_title", candidate.evidence.title
    yield "framework", candidate.evidence.framework_disclosure
    for index, claim in enumerate(candidate.evidence.claims):
        yield f"claim{index}", claim.display_text


@pytest.mark.parametrize(
    "text",
    [
        "Hôm nay chắc chắn bạn sẽ gặp may.",
        "Đây là định mệnh của bạn.",
        "Bạn nhất định phải nói thẳng.",
        "Luôn luôn có một lối ra.",
        "Mình đảm bảo chuyện này sẽ xảy ra.",
        "Cung mọc của bạn là Sư Tử.",
        "Mặt Trời ở nhà 10 nên bạn hợp việc lớn.",
        "Ascendant của bạn nói lên cách bạn bước vào.",
        "Thiên Đỉnh của bạn cho thấy thành công.",
    ],
)
def test_the_scanner_catches_what_it_is_for(text: str) -> None:
    assert violations(text), text


@pytest.mark.parametrize(
    "text",
    [
        "Bạn dễ im lặng cho êm dù trong lòng chưa thoải mái.",
        "Đây là một góc nhìn để bạn tự quyết.",
        "Hôm nay thử nói một câu thật ngắn với người thân trong nhà.",
        "Mặt Trời ở Sư Tử, cung này hay tìm sự ghi nhận.",
        "Câu bật ra đầu tiên chưa chắc là điều bạn thật sự muốn nói.",
        "Bạn không nhất định phải nói ngay.",
    ],
)
def test_the_scanner_lets_plain_sentences_through(text: str) -> None:
    assert violations(text) == [], text


def _approximate(chart: NatalChart) -> NatalChart:
    return chart.model_copy(
        update={"time_precision": TimePrecision.APPROXIMATE, "houses": None, "angles": None}
    )


def _readers() -> Iterator[tuple[str, NatalChart | DateOnlySunResult]]:
    for index, sign in enumerate(ZodiacSign):
        yield f"date-only-{sign.value}", _date_only(sign)
        yield f"approximate-{sign.value}", _approximate(_full_chart(index % 10))


def test_date_only_and_approximate_readings_claim_no_certainty_and_no_exact_time() -> None:
    planner = ReadingPlanner()
    renderer = DeterministicVietnameseRenderer()
    failures: list[tuple[str, str, str, list[str]]] = []
    rendered: Counter[str] = Counter()
    companion_scanned = 0
    for number, (label, chart) in enumerate(_readers()):
        for lens in LENSES:
            for purpose in PURPOSES:
                # No blanket catch: every purpose has a planner path for these readers (a limited
                # plan when factors are few), so an unexpected ValueError must fail the test.
                plan: ReadingPlan = planner.plan(
                    chart,
                    purpose=purpose,
                    background_lens=lens,
                    editorial_seed=(date(2026, 12, 20) + timedelta(days=number)).isoformat(),
                )
                assert not (EXACT_TIME_FACTORS & {factor.kind for factor in plan.factors}), (
                    label,
                    lens,
                    purpose,
                )
                candidate = renderer.render(plan)
                rendered[label.rsplit("-", 1)[0]] += 1
                companion_scanned += purpose is ReadingPurpose.DAILY_NOTE
                for part, text in (
                    *sentences(candidate),
                    *default_companion_lines(candidate, purpose),
                ):
                    found = violations(text)
                    if found:
                        failures.append((label, str(purpose), part, found))
    expected = len(ZodiacSign) * len(LENSES) * len(PURPOSES)
    assert dict(rendered) == {"date-only": expected, "approximate": expected}, rendered
    assert companion_scanned == 2 * len(ZodiacSign) * len(LENSES), companion_scanned
    assert not failures, failures[:10]
