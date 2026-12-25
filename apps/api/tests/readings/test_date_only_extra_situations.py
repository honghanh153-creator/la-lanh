"""Date-only pool widening (#841 follow-up): more Sun-sign angles from the copy registry.

Each angle is served only once its sentence is approved. The registry's own state changes as copy
batches approve angles, so the pending case and the all-approved case use explicit registries
(``_with_sun_angles``) and the live registry is checked as it is (#701)."""

from __future__ import annotations

import json
import re
from datetime import date
from uuid import UUID

import pytest

from app.domains.astro.models import DateOnlySunResult, ZodiacSign
from app.domains.content import copy_approval
from app.domains.content.copy_approval import (
    REGISTRY_PATH,
    copy_digest,
    load_registry,
    parse_registry,
)
from app.domains.readings import daily_psychology
from app.domains.readings.daily_personalization import (
    PLACEMENT_ISSUES,
    SIGN_ELEMENTS,
    SIGN_MODALITIES,
    SUN_EXTRA_ISSUES,
    SUN_ISSUES,
    SUN_MODALITY_ISSUES,
    SupportedSituation,
    eligible_daily_situations,
)
from app.domains.readings.daily_psychology import DAILY_ISSUES, DAILY_PSYCHOLOGY_MATRIX_VERSION
from app.domains.readings.daily_rotation import VARIETY_KEY_VERSION, day_index
from app.domains.readings.gates import evaluate_candidate
from app.domains.readings.models import DailyVariety, ReadingPlan, ReadingPurpose
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from tests.readings.test_application import _date_only_snapshot

DAY = date(2026, 11, 21)
WORDS = re.compile(r"\b(?:sẽ|chắc chắn|định mệnh|số phận|vũ trụ|năng lượng)\b", re.IGNORECASE)


def _source(sign: str) -> DateOnlySunResult:
    result = _date_only_snapshot(UUID(int=1), UUID(int=2)).result
    assert isinstance(result, DateOnlySunResult)
    zodiac = ZodiacSign(sign)
    return result.model_copy(update={"status": "certain", "sign": zodiac, "candidates": (zodiac,)})


def _plan(sign: str) -> ReadingPlan:
    return ReadingPlanner().plan(
        _source(sign),
        purpose=ReadingPurpose.DAILY_NOTE,
        editorial_seed=DAY.isoformat(),
        daily_variety=DailyVariety(
            key_version=VARIETY_KEY_VERSION,
            catalog_version=DAILY_PSYCHOLOGY_MATRIX_VERSION,
            seed="0" * 32,
            day_index=day_index(DAY),
        ),
    )


def _base(sign: str) -> set[str]:
    return {
        SUN_ISSUES[sign],
        PLACEMENT_ISSUES["sun"][SIGN_ELEMENTS[sign]],
        SUN_MODALITY_ISSUES[SIGN_MODALITIES[sign]],
    }


def _sun_angle_ids() -> set[str]:
    return {
        f"situation.sun.{sign}.{issue}"
        for sign, extras in SUN_EXTRA_ISSUES.items()
        for issue in extras
    }


def _with_sun_angles(monkeypatch: pytest.MonkeyPatch, status: str) -> None:
    """The whole live registry, with every ``situation.sun.*`` angle set to ``status``.

    Everything else (headline bundles, other approved copy) stays as it is, so only the angles'
    phase differs from what the app serves."""

    raw = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    entries = []
    for item in raw["entries"]:
        if item["id"].startswith("situation.sun."):
            item = {key: item[key] for key in ("id", "category", "text")} | {"status": status}
            if status == "approved":
                digest = copy_digest(item["text"])
                item |= {"approver": "codex", "date": "2026-11-21", "digest": digest}
        entries.append(item)
    registry = parse_registry({"version": raw["version"], "entries": entries})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def _approve(monkeypatch: pytest.MonkeyPatch) -> None:
    entries = [
        {
            "id": entry.id,
            "category": entry.category,
            "text": entry.text,
            "status": "approved",
            "approver": "codex",
            "date": "2026-11-21",
            "digest": copy_digest(entry.text),
        }
        for entry in load_registry().values()
        if entry.id.startswith("situation.sun.")
    ]
    registry = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": entries})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)


def test_the_content_fingerprint_moves_only_when_a_sun_angle_is_approved_or_revised(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Codex P1 on #859: an approved Sun angle is rendered text and widens the pool, so it belongs
    to the Daily content fingerprint (part of the renderer version). A stored date-only note then
    never re-renders with other words under the same revision. While all are pending nothing
    moves."""

    from app.domains.readings.daily_psychology import daily_content_fingerprint

    sun = [entry for entry in load_registry().values() if entry.id.startswith("situation.sun.")]
    # Every angle is here; each phase below is an explicit registry, not the live one.
    assert {entry.id for entry in sun} == _sun_angle_ids()

    def use(status: str, texts: dict[str, str] | None = None) -> None:
        entries = []
        for entry in sun:
            text = (texts or {}).get(entry.id, entry.text)
            item = {"id": entry.id, "category": entry.category, "text": text, "status": status}
            if status == "approved":
                item |= {"approver": "codex", "date": "2026-11-21", "digest": copy_digest(text)}
            entries.append(item)
        registry = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": entries})
        monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: registry)

    empty = parse_registry({"version": copy_approval.REGISTRY_VERSION, "entries": []})
    monkeypatch.setattr(copy_approval, "_runtime_registry", lambda: empty)
    without = daily_content_fingerprint()
    use("pending")
    pending = daily_content_fingerprint()
    assert pending == without
    use("approved")
    approved = daily_content_fingerprint()
    assert approved != pending
    # A restart after a valid revision of one sentence reads the new text: a new fingerprint.
    use("approved", {sun[0].id: "Bạn hay nhận thêm việc khi chưa xem lại lịch của mình."})
    assert daily_content_fingerprint() not in {pending, approved}


def test_every_sign_gets_new_angles_with_plain_sentences() -> None:
    registry = load_registry()
    issues = {issue.key for issue in DAILY_ISSUES}
    assert set(SUN_EXTRA_ISSUES) == set(SUN_ISSUES)
    for sign, extras in SUN_EXTRA_ISSUES.items():
        assert extras and not set(extras) & _base(sign), sign
        assert len(_base(sign) | set(extras)) == 4, sign
        for issue in extras:
            assert issue in issues
            entry = registry[f"situation.sun.{sign}.{issue}"]
            assert entry.category == "reading" and entry.status in {"pending", "approved"}
            if entry.status == "approved":
                # Only a Codex copy batch approves an angle, on this exact text.
                assert entry.approver == "codex" and entry.digest == copy_digest(entry.text)
                assert entry.servable, entry.id
            text = entry.text
            assert text.startswith("Bạn ") and text.endswith(".") and text.count(".") == 1, text
            assert len(text.split()) <= 16 and not WORDS.search(text), text


@pytest.mark.parametrize("sign", tuple(SUN_ISSUES))
def test_pending_angles_never_enter_the_pool(sign: str, monkeypatch: pytest.MonkeyPatch) -> None:
    _with_sun_angles(monkeypatch, "pending")
    keys = {situation.issue_key for situation in eligible_daily_situations(_plan(sign))}
    assert keys == _base(sign)


@pytest.mark.parametrize("sign", tuple(SUN_ISSUES))
def test_approved_angles_give_every_sign_four_situations_and_accepted_cards(
    sign: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    _approve(monkeypatch)
    plan = _plan(sign)
    situations = eligible_daily_situations(plan)
    assert len({situation.issue_key for situation in situations}) == 4
    for situation in situations:
        if situation.issue_key not in SUN_EXTRA_ISSUES[sign]:
            continue

        # Serve this angle and check the card passes the gates.
        def pick(
            _: ReadingPlan, pool: list[SupportedSituation], chosen: SupportedSituation = situation
        ) -> SupportedSituation:
            return chosen

        with pytest.MonkeyPatch.context() as patch:
            patch.setattr(daily_psychology, "_pick", pick)
            card = DeterministicVietnameseRenderer().render(plan)
        assert card.semantic_blueprint is not None
        assert card.semantic_blueprint.mechanism_key == f"psychology:{situation.issue_key}"
        assert evaluate_candidate(plan, card).accepted, (sign, situation.issue_key)


@pytest.mark.parametrize("sign", tuple(SUN_ISSUES))
def test_the_live_registry_serves_exactly_its_approved_angles(sign: str) -> None:
    """What the app serves today: the sign's base situations plus the angles approved in the
    registry, no pending one, and every approved angle renders a card the gates accept."""

    registry = load_registry()
    approved = {
        issue
        for issue in SUN_EXTRA_ISSUES[sign]
        if registry[f"situation.sun.{sign}.{issue}"].servable
    }
    plan = _plan(sign)
    situations = eligible_daily_situations(plan)
    assert {situation.issue_key for situation in situations} == _base(sign) | approved
    for situation in situations:
        if situation.issue_key not in approved:
            continue

        def pick(
            _: ReadingPlan, pool: list[SupportedSituation], chosen: SupportedSituation = situation
        ) -> SupportedSituation:
            return chosen

        with pytest.MonkeyPatch.context() as patch:
            patch.setattr(daily_psychology, "_pick", pick)
            card = DeterministicVietnameseRenderer().render(plan)
        assert card.semantic_blueprint is not None
        assert card.semantic_blueprint.mechanism_key == f"psychology:{situation.issue_key}"
        assert evaluate_candidate(plan, card).accepted, (sign, situation.issue_key)
