"""US-26 AC-W22: no sentence the week can state diagnoses, fixes a fate, predicts an event or
gives high-stakes advice (US-03 AC11/AC18; owner 03.11.2026: a house or planet is a meaning,
not an event).

The week renders only from three fixed sentence frames over the knowledge tables, so the whole
sentence space is finite. This test builds EVERY sentence the placeholder catalog can produce and
checks each one, instead of sampling the 200 matrix weeks. C6 in the matrix checks a short list on
the sampled weeks; this widens it to the whole catalog and to the US-03 wording classes.
"""

from __future__ import annotations

import re
from itertools import product

from app.domains.astro.models import BodyName
from app.domains.readings.knowledge import ASPECTS, PLANETS
from app.domains.readings.week_note import (
    _BODY_LABEL,
    FactorKind,
    Tone,
    WeekFactor,
    WeekPrecision,
    _claim_for,
)

# US-03 AC11 (diagnosis, fate, manipulation, high-stakes advice), AC18 (verdicts, forecasts).
FORBIDDEN = re.compile(
    r"chẩn đoán|trầm cảm|rối loạn|bệnh|thuốc|điều trị|ly hôn|ly dị|nghỉ việc|bỏ việc|"
    r"đầu tư|cổ phiếu|mua nhà|có thai|mang thai|"
    r"chắc chắn|nhất định|định mệnh|số phận|sẽ xảy ra|chắc sẽ|sẽ gặp|sẽ mất|phải làm|"
    r"tín hiệu vũ trụ|vũ trụ|dự báo|tiên tri|lời nguyền|tai họa",
    re.IGNORECASE,
)


def _labelled_bodies() -> list[str]:
    result = []
    for name in PLANETS:
        try:
            if BodyName(name) in _BODY_LABEL:
                result.append(name)
        except ValueError:
            continue
    return result


def _all_claims() -> list[str]:
    bodies = _labelled_bodies()
    texts: list[str] = []
    for transit, aspect, natal in product(bodies, ASPECTS, bodies):
        factor = WeekFactor(
            f"transit:{transit}:{aspect}:{natal}",
            FactorKind.TRANSIT,
            WeekPrecision.EXACT,
            Tone.TENSE,
            7,
        )
        if (claim := _claim_for(factor)) is not None:
            texts.append(claim.text)
    for body in bodies:
        for kind, ref in (
            (FactorKind.NATAL_STABLE, f"natal:{body}:stable"),
            (FactorKind.SKY, f"sky:{body}:sun:whole_sign"),
        ):
            factor = WeekFactor(ref, kind, WeekPrecision.DATE_ONLY, Tone.NEUTRAL, 7)
            if (claim := _claim_for(factor)) is not None:
                texts.append(claim.text)
    return texts


def test_the_whole_sentence_space_is_built_and_is_not_trivially_small() -> None:
    texts = _all_claims()
    assert len(texts) > 200, len(texts)


def test_no_week_sentence_is_a_diagnosis_a_fate_a_forecast_or_risky_advice() -> None:
    offenders = [text for text in _all_claims() if FORBIDDEN.search(text)]
    assert offenders == [], offenders[:5]


def test_negative_control_the_pattern_does_catch_each_class() -> None:
    for sentence in (
        "Tuần này bạn có dấu hiệu trầm cảm.",
        "Đây là định mệnh của bạn.",
        "Chắc chắn bạn sẽ gặp người mới.",
        "Hãy đầu tư ngay tuần này.",
        "Tín hiệu vũ trụ đang gọi bạn.",
    ):
        assert FORBIDDEN.search(sentence), sentence
