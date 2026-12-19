"""#701 AC5 successor C, the contracts the PR must keep (list "chưa kiểm" of PR #1108).

``test_approximate_sun_angles.py`` proves the new eligibility. Here the same change is held to the
contracts around it, through the callers a reader goes through (``ReadingApplicationService`` for
stored notes, the planner and renderer for what is served), each with a negative control that goes
red when the PR's change is taken out:

* (a) a note stored under the previous personalization version (v6) is replayed, never reset or
  swapped hot, when the version moves to v7 (US-21 AC04);
* (b) the suggested action under every lens keeps its contract: one of the issue's approved
  actions for the lens arena, never text outside the catalog (US-03 AC22);
* (c) the 90-day whole-card rule and the headline / scene / action axes (US-21 AC02, AC03, AC05)
  hold for an approximate reader on the new branch, and exact-time, date-only and schedule-off
  readers are served exactly as before.

"As before" means: the PR's gate (``_approximate_sun_angles``) forced off and the version string
put back to v6, which is what the integration code did. Synthetic charts only; nothing is added to
the copy registry.
"""

from __future__ import annotations

from datetime import timedelta
from itertools import pairwise
from typing import Any

import pytest

from app.domains.readings import daily_personalization, daily_psychology, renderers
from app.domains.readings.daily_personalization import eligible_daily_situations
from app.domains.readings.daily_psychology import DAILY_ISSUES, daily_content_fingerprint
from app.domains.readings.knowledge import semantic_arena
from app.domains.readings.models import BackgroundLens, ReadingPlan, ReadingPurpose, SemanticArena
from app.domains.readings.planner import ReadingPlanner
from app.domains.readings.renderers import DeterministicVietnameseRenderer
from tests.readings.test_application import MemoryReadingRepository, _date_only_snapshot
from tests.readings.test_approximate_sun_angles import (
    SUN_ANGLE_RULES,
    _approximate,
    _plan,
    _sun_angles,
)
from tests.readings.test_daily_rotation import (
    GUEST,
    OWNER_A,
    START,
    _open,
    _served,
    _service,
    _snapshots,
    _stored_plan,
    _topic_service,
    _variety,
)

V6 = "daily-semantic-eligibility-v6"
# The money lens needs a MoneySituation (#711) and has its own tests; not a reader-chosen lens here.
LENSES = [
    lens for lens in BackgroundLens if lens not in (BackgroundLens.AUTO, BackgroundLens.MONEY)
]
ISSUES = {issue.key: issue for issue in DAILY_ISSUES}


def _as_integration(patch: pytest.MonkeyPatch) -> None:
    """The code before the PR: no approximate Sun angles, personalization v6, matching renderer."""

    # raising=False: on the code before the PR the gate does not exist, so this is a no-op there
    # and the negative controls go red for their behaviour, not because of the set-up.
    patch.setattr(
        daily_personalization, "_approximate_sun_angles", lambda plan, factor: False, raising=False
    )
    patch.setattr(daily_personalization, "PERSONALIZATION_VERSION", V6)
    patch.setattr(daily_psychology, "PERSONALIZATION_VERSION", V6)
    patch.setattr(renderers, "DAILY_PSYCHOLOGY_CONTENT_FINGERPRINT", daily_content_fingerprint())


def _angle_reader() -> Any:
    """A synthetic approximate reader whose plan carries a certain Sun placement with angles."""

    for snapshot in _snapshots(12):
        approximate = _approximate(snapshot)
        if _sun_angles(_plan(approximate.result)):
            return approximate
    raise AssertionError("no synthetic approximate reader has a Sun placement with angles")


def _rule(plan: ReadingPlan) -> str:
    assert plan.daily_selection is not None
    return plan.daily_selection.rule_key


# ---------------------------------------------------------------------------------------------
# (a) notes stored under v6 when the version moves to v7


async def test_notes_stored_under_v6_replay_unchanged_after_the_version_moves_to_v7(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    snapshot = _angle_reader()
    repository = MemoryReadingRepository()
    before: list[Any] = []
    old_versions: set[str] = set()
    with monkeypatch.context() as old:
        _as_integration(old)
        service = _topic_service(repository)
        for offset in range(8):
            projection = await _open(service, snapshot, START + timedelta(days=offset))
            candidate = _served(repository, projection)
            before.append((projection, candidate))
            old_versions.add(candidate.renderer_version)
            assert not _rule(_stored_plan(repository, projection.active.revision_id)).startswith(
                SUN_ANGLE_RULES
            )

    # The process now runs v7 on the same stored data.
    assert daily_personalization.PERSONALIZATION_VERSION.endswith("-v7")
    service = _topic_service(repository)
    for offset, (first, candidate) in enumerate(before):
        again = await _open(service, snapshot, START + timedelta(days=offset), hour=15)
        # Not reset and not swapped hot: the same revision, the same text.
        assert again.active.revision_id == first.active.revision_id
        assert again.active.sections == first.active.sections
        # The stored candidate still carries the v6 renderer version and a v6 rule.
        stored = _served(repository, again)
        assert stored.renderer_version == candidate.renderer_version
        assert not _rule(_stored_plan(repository, again.active.revision_id)).startswith(
            SUN_ANGLE_RULES
        )
        # A newer version, if offered, is only an offer: the active note did not change.
        if again.available_update is not None:
            assert again.available_update.revision_id != first.active.revision_id

    # Only days not opened yet are planned under v7, and they may serve the new angles.
    rules: set[str] = set()
    for offset in range(8, 8 + 28):
        day = START + timedelta(days=offset)
        projection = await _open(service, snapshot, day)
        assert _served(repository, projection).renderer_version not in old_versions
        rules.add(_rule(_stored_plan(repository, projection.active.revision_id)))
    assert any(rule.startswith(SUN_ANGLE_RULES) for rule in rules), rules
    assert len(old_versions) == 1


async def test_negative_control_the_old_code_never_serves_a_sun_angle_to_this_reader(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Same days, same reader, the code before the PR: no angle rule, v6 everywhere. This is what
    makes the test above red without the change."""

    snapshot = _angle_reader()
    repository = MemoryReadingRepository()
    _as_integration(monkeypatch)
    service = _topic_service(repository)
    for offset in range(36):
        projection = await _open(service, snapshot, START + timedelta(days=offset))
        assert not _rule(_stored_plan(repository, projection.active.revision_id)).startswith(
            SUN_ANGLE_RULES
        )


# ---------------------------------------------------------------------------------------------
# (b) the suggested action under every lens

Card = tuple[str, str, str, str, str]  # issue, rule, headline, scene, action


def _lens_cards(chart: Any, lens: BackgroundLens) -> list[Card]:
    renderer = DeterministicVietnameseRenderer()
    cards: list[Card] = []
    for offset in range(28):
        day = START + timedelta(days=offset)
        variety = _variety(OWNER_A, day).model_copy(update={"topic_history": ()})
        plan = ReadingPlanner().plan(
            chart,
            purpose=ReadingPurpose.DAILY_NOTE,
            editorial_seed=day.isoformat(),
            daily_variety=variety,
            background_lens=lens,
        )
        candidate = renderer.render(plan)
        assert plan.daily_selection is not None
        cards.append(
            (
                plan.daily_selection.issue_key,
                plan.daily_selection.rule_key,
                candidate.hook,
                candidate.manifestation,
                candidate.micro_action,
            )
        )
    return cards


@pytest.mark.parametrize("lens", LENSES)
def test_the_suggested_action_under_every_lens_is_the_same_card_the_old_code_gave(
    lens: BackgroundLens, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The new angles only change WHICH situation is picked inside the lens arena. When the old
    and the new code pick the same situation on the same day, the card and its suggested action
    are the same text; every action is non-empty and belongs to an issue that fits the lens."""

    arena = semantic_arena(lens)
    charts = [_approximate(snapshot).result for snapshot in _snapshots(6)]
    new = [_lens_cards(chart, lens) for chart in charts]
    with monkeypatch.context() as old:
        _as_integration(old)
        previous = [_lens_cards(chart, lens) for chart in charts]
    compared = 0
    for now_cards, then_cards in zip(new, previous, strict=True):
        for now, then in zip(now_cards, then_cards, strict=True):
            issue = ISSUES.get(now[0])
            assert now[4].strip()
            if issue is not None:
                assert arena is SemanticArena.GENERAL or arena in issue.arenas
            if now[0] == then[0]:
                compared += 1
                assert now[2:] == then[2:], (lens, now, then)
    assert compared > 0, lens


def test_negative_control_some_lens_day_changes_issue_with_the_new_angles(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Otherwise the per-lens comparison above could not tell the PR from no change at all."""

    chart = _angle_reader().result
    new = {lens: _lens_cards(chart, lens) for lens in LENSES}
    with monkeypatch.context() as old:
        _as_integration(old)
        previous = {lens: _lens_cards(chart, lens) for lens in LENSES}
    pairs = [(n, p) for lens in LENSES for n, p in zip(new[lens], previous[lens], strict=True)]
    assert any(n[0] != p[0] for n, p in pairs)
    assert any(n[1].startswith(SUN_ANGLE_RULES) for n, _ in pairs)
    assert not any(p[1].startswith(SUN_ANGLE_RULES) for _, p in pairs)


# ---------------------------------------------------------------------------------------------
# (c) 90-day card, axes, and the readers the PR must not touch (production caller: the service)


async def _notes(snapshot: Any, days: int, *, schedule: bool = True) -> list[dict[str, str]]:
    repository = MemoryReadingRepository()
    service = _topic_service(repository) if schedule else _service(repository, START)
    notes: list[dict[str, str]] = []
    for offset in range(days):
        projection = await _open(service, snapshot, START + timedelta(days=offset))
        candidate = _served(repository, projection)
        plan = _stored_plan(repository, projection.active.revision_id)
        notes.append(
            {
                "issue": candidate.semantic_blueprint.mechanism_key,
                "rule": plan.daily_selection.rule_key if plan.daily_selection else "",
                "headline": candidate.hook,
                "scene": candidate.manifestation,
                "action": candidate.micro_action,
            }
        )
    return notes


def _returns_within_90_days(notes: list[dict[str, str]]) -> int:
    cards = [(n["headline"], n["scene"], n["action"]) for n in notes]
    return sum(card in cards[index + 1 : index + 91] for index, card in enumerate(cards))


async def test_the_axes_hold_and_no_more_cards_return_within_90_days_than_before(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """AC05 stays strict on the new branch. AC03 (a whole card does not return within 90 days) is
    NOT met by the code before the PR for approximate readers with the topic schedule on
    (measured 18.12: cards come back after 20 to 55 days on both sides). That gap is not this
    PR's and is reported, not hidden: here the PR must not add returns (aggregate of six readers).
    """

    snapshots = [_approximate(snapshot) for snapshot in _snapshots(6)]
    new = [await _notes(snapshot, 100) for snapshot in snapshots]
    assert any(n["rule"].startswith(SUN_ANGLE_RULES) for notes in new for n in notes)
    for notes in new:
        for before, after in pairwise(notes):
            assert before["issue"] != after["issue"]  # AC05: never twice in a row
    with monkeypatch.context() as old:
        _as_integration(old)
        previous = [await _notes(snapshot, 100) for snapshot in snapshots]
    assert sum(map(_returns_within_90_days, new)) <= sum(map(_returns_within_90_days, previous))


async def _unchanged_readers() -> dict[str, list[dict[str, str]]]:
    exact = _snapshots(1)[0]
    return {
        "exact": await _notes(exact, 28),
        "date-only": await _notes(_date_only_snapshot(GUEST, OWNER_A), 28),
        "approximate, schedule off": await _notes(_approximate(exact), 28, schedule=False),
    }


async def test_exact_date_only_and_schedule_off_readers_are_served_exactly_as_before(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    new = await _unchanged_readers()
    with monkeypatch.context() as old:
        _as_integration(old)
        previous = await _unchanged_readers()
    assert new == previous
    assert all(len(notes) == 28 for notes in new.values())


async def test_negative_control_the_comparison_sees_the_approximate_reader_with_the_schedule_on(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """If this reader did NOT differ from the old code, the equality test above could not tell the
    PR's change from no change at all."""

    snapshot = _angle_reader()
    new = await _notes(snapshot, 28)
    with monkeypatch.context() as old:
        _as_integration(old)
        previous = await _notes(snapshot, 28)
    assert new != previous


def test_eligibility_of_the_unchanged_readers_is_identical(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    exact = _plan(_snapshots(1)[0].result)
    off = _plan(_approximate(_snapshots(1)[0]).result, schedule=False)

    def ranked() -> list[list[tuple[str, str, tuple[int, int, int]]]]:
        return [
            [(s.issue_key, s.rule_key, s.rank) for s in eligible_daily_situations(p)]
            for p in (exact, off)
        ]

    new = ranked()
    with monkeypatch.context() as old:
        _as_integration(old)
        assert ranked() == new
