"""Note Tuần registry sentences (US-26, #1114): coverage, lint, and the approval gate.

The sentences live in ``copy_registry.json`` as ``week.*``, pending until Codex approves. The week
serves one only when it is approved; until then it keeps the placeholder frames, so the flag-off
route and every existing test are unchanged. These tests simulate an approved set by patching the
reader of approved lines, never by editing the registry.
"""

from __future__ import annotations

import json
import os
import re
from collections.abc import Callable, Iterator
from datetime import date, timedelta
from pathlib import Path

import pytest

from app.domains.astro.models import BodyName
from app.domains.content.copy_approval import (
    REGISTRY_VERSION,
    CopyEntry,
    copy_digest,
    load_registry,
    text_lint_problems,
)
from app.domains.readings import clarity_lint as lint
from app.domains.readings import week_copy
from app.domains.readings.date_only_sky import SKY_BODIES
from app.domains.readings.week_note import (
    _BODY_LABEL,
    FactorKind,
    Tone,
    WeekFactor,
    WeekPrecision,
    _claim_for,
    build_week,
    render,
)
from tests.week_note.test_week_claim_safety import FORBIDDEN
from tests.week_note.test_week_note_domain import (
    KEY,
    OWNER,
    SNAPSHOT,
    _approx_chart,
    _chart,
    _contact,
    _date_only,
    _fake_sky,
)

TONES = ("easy", "tense", "neutral")
# A week-long contact needs a body that stays near one place for most of seven days.
NOT_DURABLE = {"moon"}


def _registry_week() -> dict[str, CopyEntry]:
    return {key: entry for key, entry in load_registry().items() if key.startswith("week.")}


def _expected_ids() -> set[str]:
    bodies = {body.value for body in _BODY_LABEL}
    moving = bodies - NOT_DURABLE
    sky = {body for body in SKY_BODIES if body not in NOT_DURABLE}
    ids = {f"week.transit.{b}.{t}" for b in moving for t in TONES}
    ids |= {f"week.natal.{b}" for b in bodies}
    ids |= {f"week.stable.{b}" for b in bodies}
    ids |= {f"week.sky.{b}.{t}" for b in sky for t in TONES}
    ids |= {
        f"week.headline.{g}.{n:02d}"
        for g in ("easy", "tense", "mixed", "steady")
        for n in (1, 2, 3)
    }
    ids |= {f"week.summary.{p.value}" for p in WeekPrecision}
    return ids


@pytest.fixture
def approved(monkeypatch: pytest.MonkeyPatch) -> Callable[[dict[str, str] | None], dict[str, str]]:
    """Make the week read an approved set (all registry texts, or the given one)."""

    def apply(lines: dict[str, str] | None = None) -> dict[str, str]:
        texts = lines if lines is not None else {k: e.text for k, e in _registry_week().items()}
        monkeypatch.setattr(
            week_copy,
            "_approved_with_digest",
            lambda: {key: (text, copy_digest(text)) for key, text in texts.items()},
        )
        return texts

    return apply


# ------------------------------------------------------------------ the registry itself


def test_every_week_id_the_code_can_ask_for_is_in_the_registry() -> None:
    assert _expected_ids() <= set(_registry_week())


def test_no_week_entry_is_unknown_to_the_code() -> None:
    assert set(_registry_week()) - _expected_ids() == set()


def test_all_week_entries_are_pending_until_codex_approves_them() -> None:
    # Approval is Codex's, not this change's: a line approved by hand here would be a finding.
    bad = [key for key, entry in _registry_week().items() if entry.status != "pending"]
    assert bad == [] or all(_registry_week()[key].approver == "codex" for key in bad)


def test_every_week_sentence_passes_the_copy_and_clarity_lint() -> None:
    problems: list[str] = []
    for key, entry in _registry_week().items():
        text = entry.text
        found = list(text_lint_problems(text))
        for name, count in (
            ("jargon", lint.count_jargon(text)),
            ("coined label", lint.count_coined_labels(text)),
            ("engine metaphor", lint.count_engine_metaphors(text)),
            ("meta talk", lint.count_meta_talk(text)),
            ("hedge", lint.count_hedges(text)),
            ("placeholder", lint.count_placeholders(text)),
            ("house/sign/aspect word", lint.count_house_sign_aspect_words(text)),
            ("long sentence", lint.count_long_sentences(lint.sentences(text))),
            ("past event claim", lint.count_past_action_claims(lint.sentences(text))),
        ):
            if count:
                found.append(name)
        if lint.english_words(text):
            found.append("english word")
        if any(lint.assumes_circumstances(s) for s in lint.sentences(text)):
            found.append("assumes the reader's circumstances")
        if FORBIDDEN.search(text):
            found.append("diagnosis, fate, forecast or high-stakes advice (AC-W22)")
        if found:
            problems.append(f"{key}: {', '.join(found)}")
    assert problems == []


# Owner's copy rules for the week (20.12): the app sets no deadline, names no tiredness it
# cannot know, says nothing about birth time or time zone, and never promises an event.
_DEADLINE = re.compile(
    r"\bhạn\b|đúng hạn|hạn chót|trong hôm nay|trước tối|trước khi hết ngày|cuối ngày"
    r"|\bngay\b",
    re.IGNORECASE,
)
_NO_TIREDNESS = re.compile(r"\bmệt\b|kiệt sức|đuối", re.IGNORECASE)
_NO_BIRTH_TIME = re.compile(r"giờ sinh|múi giờ|nơi sinh|ngày sinh", re.IGNORECASE)
_NO_PROMISE = re.compile(r"\bsẽ\b|chắc chắn|nhất định|tuần này bạn sẽ", re.IGNORECASE)


def test_week_sentences_follow_the_owners_copy_rules() -> None:
    problems: list[str] = []
    for key, entry in _registry_week().items():
        for rule, pattern in (
            ("app-chosen deadline", _DEADLINE),
            ("tiredness without knowing the mood", _NO_TIREDNESS),
            ("birth time, birthplace or time zone", _NO_BIRTH_TIME),
            ("promise of an event", _NO_PROMISE),
        ):
            if pattern.search(entry.text):
                problems.append(f"{key}: {rule}")
    assert problems == []


# The review of #1303 (AC-W22): a line that predicts how the week will go, what others will do or
# what effort will earn is a forecast even without a future marker ("hay đi êm", "được đền đáp").
# A transit alone gives no evidence for such an outcome, so a line may only say what is worth
# looking at ("hợp để …") or describe the reader's own habit, then offer one small thing to try.
_OUTCOME_FORECAST = re.compile(
    r"đền đáp|cơ hội|đi êm|\bêm\b|suôn sẻ|thuận lợi|may mắn|hay được|được người|trôi chảy"
    r"|hay trôi|trôi hơn|thoải mái hơn|hay thấy thoải mái|hơn bạn nghĩ|việc nặng|hay thấy chật"
    r"|\bchật\b|dễ hơn|tốt hơn|thành công|kết quả"
    r"|bị nhắc|có thêm|thêm chỗ|chỗ để thử|mọi chuyện|nhẹ hơn|nhìn thẳng được|có sức|mềm hơn bạn"
    r"|bạn mềm hơn|bạn nhìn",
    re.IGNORECASE,
)


def test_no_week_sentence_forecasts_an_outcome_without_a_future_marker() -> None:
    # This is a keyword net over phrases seen in two review rounds. It does not prove that the
    # whole set meets AC-W22: a forecast worded in a new way passes it. The set is therefore read
    # line by line by the reviewer before any sentence is approved (see copy-pending.md).
    problems = [
        f"{key}: {m.group(0)}"
        for key, entry in _registry_week().items()
        if (m := _OUTCOME_FORECAST.search(entry.text))
    ]
    assert problems == []


_READER_FIRST = re.compile(r"^(Tuần này|Cả tuần) hợp\b|\bbạn\b|\bmình\b")


def test_the_first_sentence_is_about_the_reader_not_about_events_or_other_people() -> None:
    # Round 2 of the review of #1303 found "một chỗ nhạy cũ hay bị nhắc tới" and "có thêm chỗ để
    # thử": subjects that are things happening to the reader. Every contact sentence either says
    # what the week is good for ("Tuần này hợp …") or has the reader ("bạn", "mình") as its subject.
    problems = []
    for key, entry in _registry_week().items():
        if key.startswith(("week.transit.", "week.sky.")):
            first = entry.text.split(". ")[0]
            if not _READER_FIRST.search(first):
                problems.append(f"{key}: {first}")
    assert problems == []


def test_the_forecast_rule_catches_the_lines_the_review_named() -> None:
    for text in (
        "Tuần này việc bạn làm hay được người khác để ý.",
        "Tuần này chuyện với người thân quen hay đi êm.",
        "Tuần này có cơ hội, cũng có việc cần cân nhắc.",
        "Tuần này làm chắc từng bước hay được đền đáp.",
        "Tuần này có việc nặng, nên chọn trước cái cần làm.",
        "Tuần này một chỗ nhạy cũ hay bị nhắc tới.",
        "Tuần này có thêm chỗ để thử một việc mới.",
    ):
        assert _OUTCOME_FORECAST.search(text), text


def test_every_contact_sentence_is_a_small_thing_the_reader_chooses() -> None:
    # A transit sentence says what is surfacing and then offers one small thing to try; it never
    # tells the reader what will happen.
    for key, entry in _registry_week().items():
        if key.startswith(("week.transit.", "week.stable.", "week.sky.")):
            assert "Thử" in entry.text, key


def test_each_sentence_stands_alone_and_ends_like_a_sentence() -> None:
    for key, entry in _registry_week().items():
        text = entry.text
        assert text[0].isupper() and text[-1] == ".", key
        assert "  " not in text, key


# ------------------------------------------------------------------ the real loader


def _write_registry(path: Path, status: str, text: str) -> None:
    entry: dict[str, str] = {
        "id": "week.summary.exact",
        "category": "reading",
        "text": text,
        "status": status,
    }
    if status == "approved":
        entry.update(approver="codex", date="2026-12-21", digest=copy_digest(text))
    path.write_text(
        json.dumps({"version": REGISTRY_VERSION, "entries": [entry]}, ensure_ascii=False), "utf-8"
    )


def test_approval_edit_and_withdrawal_reach_the_week_through_the_real_loader(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    # No fixture replaces the reader here: the registry file changes on disk and the week must
    # follow it, never keep the first registry read in the process (review of #1303).
    registry = tmp_path / "copy_registry.json"
    monkeypatch.setattr(week_copy, "REGISTRY_PATH", registry)
    monkeypatch.setattr(week_copy, "_cache", None)

    def served() -> dict[str, str]:
        return dict(week_copy.approved_week_lines())

    def touch(n: int) -> None:
        os.utime(registry, ns=(n, n))  # a file stamp that differs from the one read before

    _write_registry(registry, "pending", "Bản đọc này chỉ nói điều chung của cả tuần với bạn.")
    touch(1_000_000_000)
    assert served() == {}
    assert week_copy.content_version() == "week-content-v1-pending"

    _write_registry(registry, "approved", "Bản đọc này chỉ nói điều chung của cả tuần với bạn.")
    touch(2_000_000_000)
    assert served() == {"week.summary.exact": "Bản đọc này chỉ nói điều chung của cả tuần với bạn."}
    approved_version = week_copy.content_version()
    assert approved_version.startswith("week-content-v2-")

    _write_registry(registry, "approved", "Bản đọc này nói những điều giữ nguyên cả tuần.")
    touch(3_000_000_000)
    assert served() == {"week.summary.exact": "Bản đọc này nói những điều giữ nguyên cả tuần."}
    assert week_copy.content_version() != approved_version

    _write_registry(registry, "pending", "Bản đọc này nói những điều giữ nguyên cả tuần.")
    touch(4_000_000_000)
    assert served() == {}
    assert week_copy.content_version() == "week-content-v1-pending"

    registry.write_text("not json", "utf-8")
    touch(5_000_000_000)
    assert served() == {}  # an unreadable registry serves nothing


# ------------------------------------------------------------------ the approval gate


def _transit_factor(
    transit: str = "saturn", kind: str = "square", natal: str = "sun"
) -> WeekFactor:
    tone = Tone.TENSE if kind in {"square", "opposition"} else Tone.EASY
    return WeekFactor(
        f"transit:{transit}:{kind}:{natal}", FactorKind.TRANSIT, WeekPrecision.EXACT, tone, 7
    )


def test_nothing_approved_keeps_the_placeholder_frames_and_the_pending_version() -> None:
    factor = _transit_factor()
    claim = _claim_for(factor)
    assert claim is not None and claim.text.startswith("Tuần này Sao Thổ và Mặt Trời")
    content = render((factor,), {})
    assert content is not None and content.headline == "Hướng cho tuần này"
    assert week_copy.content_version() == "week-content-v1-pending"


def test_an_approved_transit_uses_both_registry_sentences(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    claim = _claim_for(_transit_factor(), lines)
    assert claim is not None
    assert claim.text == f"{lines['week.transit.saturn.tense']} {lines['week.natal.sun']}"


def test_one_missing_half_falls_back_to_the_placeholder_for_that_factor() -> None:
    lines = {k: e.text for k, e in _registry_week().items()}
    del lines["week.natal.sun"]
    claim = _claim_for(_transit_factor(), lines)
    assert claim is not None and claim.text.startswith("Tuần này Sao Thổ và Mặt Trời")


def test_stable_and_sky_sentences_come_from_the_registry(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    stable = WeekFactor(
        "natal:sun:stable", FactorKind.NATAL_STABLE, WeekPrecision.APPROX, Tone.NEUTRAL, 7
    )
    sky = WeekFactor(
        "sky:saturn:tense:capricorn", FactorKind.SKY, WeekPrecision.DATE_ONLY, Tone.TENSE, 6
    )
    stable_claim, sky_claim = _claim_for(stable, lines), _claim_for(sky, lines)
    assert stable_claim is not None and sky_claim is not None
    assert stable_claim.text == lines["week.stable.sun"]
    assert sky_claim.text == lines["week.sky.saturn.tense"]


def test_headline_and_summary_follow_the_tone_and_the_precision(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    tense = render((_transit_factor(),), lines, 0)
    easy = render((_transit_factor(kind="trine"),), lines, 0)
    steady = render(
        (
            WeekFactor(
                "natal:sun:stable", FactorKind.NATAL_STABLE, WeekPrecision.APPROX, Tone.NEUTRAL, 7
            ),
        ),
        lines,
        0,
    )
    assert tense is not None and easy is not None and steady is not None
    assert tense.headline in {lines[f"week.headline.tense.{n:02d}"] for n in (1, 2, 3)}
    assert easy.headline in {lines[f"week.headline.easy.{n:02d}"] for n in (1, 2, 3)}
    assert steady.headline in {lines[f"week.headline.steady.{n:02d}"] for n in (1, 2, 3)}
    assert tense.summary == lines["week.summary.exact"]
    assert steady.summary == lines["week.summary.approx"]


def test_the_variant_picks_different_headlines_and_is_stable(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    rendered = [render((_transit_factor(),), lines, v) for v in range(6)]
    assert all(content is not None for content in rendered)
    heads = {content.headline for content in rendered if content is not None}
    assert len(heads) == 3
    assert render((_transit_factor(),), lines, 4) == render((_transit_factor(),), lines, 4)


def test_the_content_version_names_the_approved_set(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    version = week_copy.content_version()
    assert version.startswith("week-content-v2-") and version != "week-content-v1-pending"
    del lines["week.natal.sun"]
    approved(lines)
    assert week_copy.content_version() != version


def _constant_sky(*contacts: tuple[str, str, str]):  # type: ignore[no-untyped-def]
    return _fake_sky(lambda _day: tuple(_contact(t, k, n) for t, k, n in contacts))


def _week_for(owner, when: date, sky):  # type: ignore[no-untyped-def]
    return build_week(
        _chart(),
        chart_snapshot_id=SNAPSHOT,
        owner_scope=owner,
        local_date=when,
        sky=sky,
        variety_key=KEY,
        date_only_sky_from=None,
    )


def test_a_built_week_uses_the_registry_text_replays_exactly_and_names_the_version(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    sky = _constant_sky(("saturn", "square", "sun"), ("jupiter", "trine", "venus"))
    first = _week_for(OWNER, date(2026, 12, 14), sky)
    again = _week_for(OWNER, date(2026, 12, 14), sky)
    assert first == again
    assert first.content is not None
    assert first.content.headline in {lines[f"week.headline.mixed.{n:02d}"] for n in (1, 2, 3)}
    assert first.content.summary == lines["week.summary.exact"]
    assert first.versions.content == week_copy.content_version()
    assert first.versions.content.startswith("week-content-v2-")
    for claim in first.content.claims:
        assert "Tuần này Sao" not in claim.text  # no placeholder frame is left


def test_two_weeks_of_one_reader_do_not_repeat_the_same_headline_every_time(
    approved: Callable[..., dict[str, str]],
) -> None:
    approved()
    sky = _constant_sky(("saturn", "square", "sun"))
    weeks = [_week_for(OWNER, date(2026, 12, 14) + timedelta(weeks=n), sky) for n in range(8)]
    heads = {week.content.headline for week in weeks if week.content is not None}
    assert len(heads) >= 2


def test_nothing_approved_a_built_week_is_what_it_was(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(week_copy, "_approved_with_digest", lambda: {})
    sky = _constant_sky(("saturn", "square", "sun"))
    note = _week_for(OWNER, date(2026, 12, 14), sky)
    assert note.content is not None
    assert note.content.headline == "Hướng cho tuần này"
    assert note.versions.content == "week-content-v1-pending"


def test_approx_and_date_only_weeks_use_their_own_sentences(
    approved: Callable[..., dict[str, str]],
) -> None:
    lines = approved()
    approx = build_week(
        _approx_chart(),
        chart_snapshot_id=SNAPSHOT,
        owner_scope=OWNER,
        local_date=date(2026, 12, 14),
        sky=_constant_sky(),
        variety_key=KEY,
        date_only_sky_from=None,
    )
    assert approx.content is not None
    assert approx.content.summary == lines["week.summary.approx"]
    assert all(claim.text in set(lines.values()) for claim in approx.content.claims)
    assert _date_only() is not None


def test_the_body_labels_the_week_needs_are_all_registry_bodies() -> None:
    assert {b.value for b in _BODY_LABEL} >= {"sun", "moon", "true_node", "chiron"}
    assert BodyName("true_node") in _BODY_LABEL


def _iter_week_texts() -> Iterator[str]:
    for entry in _registry_week().values():
        yield entry.text


def test_no_two_week_entries_share_a_sentence() -> None:
    texts = list(_iter_week_texts())
    # The same sentence may only repeat across neutral tones on purpose; flag every repeat.
    repeats = {t for t in texts if texts.count(t) > 1}
    assert repeats == set(), sorted(repeats)[:3]


def test_an_update_during_the_build_cannot_pair_old_text_with_a_new_version(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # AC-W06: the registry changes between two reads while one week is built. The text and the
    # content version of that week must come from the same read.
    before = {key: entry.text for key, entry in _registry_week().items()}
    after = {**before, "week.summary.exact": "Bản đọc này đã đổi chữ giữa chừng."}
    reads = iter([before])

    def reader() -> dict[str, tuple[str, str]]:
        texts = next(reads, after)
        return {key: (text, copy_digest(text)) for key, text in texts.items()}

    monkeypatch.setattr(week_copy, "_approved_with_digest", reader)
    sky = _constant_sky(("saturn", "square", "sun"))
    note = _week_for(OWNER, date(2026, 12, 14), sky)
    assert note.content is not None
    assert note.content.summary == before["week.summary.exact"]
    assert note.versions.content == week_copy.content_version(before)
    assert note.versions.content != week_copy.content_version(after)
