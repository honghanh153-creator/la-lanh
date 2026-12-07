"""Every Daily action has a size and a picture group (#699 AC2, AC3). Synthetic ids only."""

from __future__ import annotations

from collections import Counter
from dataclasses import replace

import pytest

from app.domains.content.copy_approval import copy_digest, load_registry
from app.domains.readings import action_tags, daily_psychology, lighter_action
from app.domains.readings.action_tags import (
    ActionTag,
    normal_issue_of,
    normal_tags,
    store_gaps,
    tag_of,
)
from app.domains.readings.daily_psychology import DAILY_ISSUES
from app.domains.readings.lighter_action import ACTION_SHAPES, ISSUE_LIGHT_CATALOG, light_slots

ISSUE_KEYS = tuple(issue.key for issue in DAILY_ISSUES)
DIGESTS = {key: copy_digest(entry.text) for key, entry in load_registry().items()}
NORMAL = {key: digest for key, digest in DIGESTS.items() if normal_issue_of(key) is not None}


def _with_tags(monkeypatch: pytest.MonkeyPatch, tags: dict[str, tuple[str, str]]) -> None:
    monkeypatch.setattr(action_tags, "normal_tags", lambda: tags)


def test_every_daily_issue_has_a_light_and_a_normal_action_all_tagged() -> None:
    assert store_gaps(ISSUE_KEYS, DIGESTS) == []
    assert set(normal_tags()) == set(NORMAL)
    for issue in ISSUE_KEYS:
        assert light_slots(issue)
        assert any(normal_issue_of(key) == issue for key in NORMAL)


def test_only_action_sentences_count_as_normal_actions() -> None:
    assert normal_issue_of("daily.action.quick-reply.01") == "quick-reply"
    assert normal_issue_of("daily.bundle.quick-reply.02.action") == "quick-reply"
    for other in (
        "daily.bundle.quick-reply.02.scene",
        "daily.bundle.quick-reply.02.headline",
        "daily.scene.quick-reply.01",
        "lighter.issue.quick-reply.01",
        "daily.action.quick-reply",
    ):
        assert normal_issue_of(other) is None


def test_a_tag_gives_size_and_picture_group_for_both_kinds() -> None:
    normal_id = sorted(NORMAL)[0]
    assert tag_of(normal_id, ISSUE_KEYS) == ActionTag("normal", normal_tags()[normal_id][1])
    light_id, _digest, shape = light_slots(ISSUE_KEYS[0])[0]
    assert tag_of(light_id, ISSUE_KEYS) == ActionTag("light", shape)
    assert tag_of("daily.scene.quick-reply.01", ISSUE_KEYS) is None
    for entry_id in NORMAL:
        tag = tag_of(entry_id, ISSUE_KEYS)
        assert tag is not None and tag.weight == "normal" and tag.shape in ACTION_SHAPES


def test_goes_red_for_an_issue_without_a_normal_action() -> None:
    issue = ISSUE_KEYS[0]
    without = {key: digest for key, digest in DIGESTS.items() if normal_issue_of(key) != issue}
    gaps = store_gaps(ISSUE_KEYS, without)
    assert f"{issue}: no normal action" in gaps
    # Its tags now point at nothing, and that is named too.
    assert all(gap == f"{issue}: no normal action" or "tagged but not in" in gap for gap in gaps)


def test_goes_red_for_an_issue_without_a_light_action(monkeypatch: pytest.MonkeyPatch) -> None:
    issue = ISSUE_KEYS[0]
    without = {key: slots for key, slots in ISSUE_LIGHT_CATALOG.items() if key != issue}
    monkeypatch.setattr(lighter_action, "ISSUE_LIGHT_CATALOG", without)
    assert store_gaps(ISSUE_KEYS, DIGESTS) == [f"{issue}: no light action"]


def test_goes_red_for_a_normal_action_without_a_valid_picture_group(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    tags = dict(normal_tags())
    entry_id = sorted(tags)[0]
    digest, _shape = tags[entry_id]

    _with_tags(monkeypatch, {key: tag for key, tag in tags.items() if key != entry_id})
    assert store_gaps(ISSUE_KEYS, DIGESTS) == [f"{entry_id}: no picture group"]

    for shape in ("", "sleep"):
        _with_tags(monkeypatch, {**tags, entry_id: (digest, shape)})
        assert store_gaps(ISSUE_KEYS, DIGESTS) == [
            f"{entry_id}: picture group must be one of the six"
        ]


def test_goes_red_when_a_sentence_is_reworded_added_or_removed(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    entry_id = sorted(NORMAL)[0]
    reworded = {**DIGESTS, entry_id: copy_digest("Uống một cốc nước rồi mới trả lời.")}
    assert store_gaps(ISSUE_KEYS, reworded) == [
        f"{entry_id}: reworded, check its picture group again"
    ]

    new_id = "daily.action.quick-reply.9999"
    added = {**DIGESTS, new_id: copy_digest("Ghi ra một việc cần làm trước.")}
    assert store_gaps(ISSUE_KEYS, added) == [f"{new_id}: no picture group"]

    stray = "daily.action.no-such-issue.01"
    assert f"{stray}: not a Daily issue" in store_gaps(ISSUE_KEYS, {**DIGESTS, stray: "0" * 64})

    gone = "daily.action.quick-reply.9998"
    _with_tags(monkeypatch, {**normal_tags(), gone: ("0" * 64, "rest")})
    assert store_gaps(ISSUE_KEYS, DIGESTS) == [f"{gone}: tagged but not in the copy store"]


def test_tag_file_is_sorted_and_names_each_sentence_once() -> None:
    raw = action_tags.TAGS_PATH.read_text(encoding="utf-8")
    keys = [line.split('"')[1] for line in raw.splitlines() if line.startswith(' "daily.')]
    assert keys == sorted(keys)
    assert len(keys) == len(set(keys)) == len(NORMAL)
    counts = Counter(shape for _digest, shape in normal_tags().values())
    assert set(counts) <= set(ACTION_SHAPES)


# Normal actions written in daily_psychology.py, not in the copy store (#923).
PYTHON = action_tags.python_actions()


def test_every_python_served_action_in_every_pool_has_a_picture_group() -> None:
    assert action_tags.python_gaps(PYTHON, action_tags.python_tags()) == []
    assert set(action_tags.python_tags()) == set(PYTHON)
    # Both pools of every issue are walked: base advice with its variations, and the
    # relationship actions of the issues that have them.
    pools = Counter(key.split(".")[2] for key in PYTHON)
    assert {key.split(".")[1] for key in PYTHON} == set(ISSUE_KEYS)
    assert pools == {"advice": 120, "relationship": 88}
    for entry_id in PYTHON:
        assert tag_of(entry_id, ISSUE_KEYS) == ActionTag(
            "normal", action_tags.python_tags()[entry_id]
        )


def test_python_tag_file_is_sorted_and_names_each_sentence_once() -> None:
    raw = action_tags.PYTHON_TAGS_PATH.read_text(encoding="utf-8")
    keys = [line.split('"')[1] for line in raw.splitlines() if line.startswith(' "python.')]
    assert keys == sorted(keys)
    assert len(keys) == len(set(keys)) == len(PYTHON)


def test_python_ids_follow_the_wording() -> None:
    text = "Hỏi người kia muốn nói điều gì trước."
    first = action_tags.python_action_id("missing-context", "relationship", text)
    assert first.startswith("python.missing-context.relationship.")
    assert len(first.split(".")[-1]) == 12
    assert first == action_tags.python_action_id("missing-context", "relationship", text)
    assert first != action_tags.python_action_id("missing-context", "relationship", text + " Thôi.")


def _with_pool(
    monkeypatch: pytest.MonkeyPatch, key: str, pool: str, texts: tuple[str, ...]
) -> None:
    def changed(issue: daily_psychology.DailyIssuePattern) -> daily_psychology.DailyIssuePattern:
        if issue.key != key:
            return issue
        if pool == "advice":
            return replace(issue, advice=texts)
        return replace(issue, relationship_advice=texts)

    issues = tuple(changed(issue) for issue in daily_psychology.DAILY_ISSUES)
    monkeypatch.setattr(daily_psychology, "DAILY_ISSUES", issues)


@pytest.mark.parametrize("pool", ["advice", "relationship_advice"])
def test_planted_faults_in_a_real_pool_go_red(monkeypatch: pytest.MonkeyPatch, pool: str) -> None:
    issue = next(i for i in daily_psychology.DAILY_ISSUES if i.key == "missing-context")
    texts = getattr(issue, pool)
    kind = "advice" if pool == "advice" else "relationship"
    tags = action_tags.python_tags()
    old = next(t for t in texts if action_tags.python_action_id(issue.key, kind, t) in PYTHON)
    old_id = action_tags.python_action_id(issue.key, kind, old)

    # A tag removed from a sentence Daily serves.
    without = {key: shape for key, shape in tags.items() if key != old_id}
    assert action_tags.python_gaps(PYTHON, without) == [f"{old_id}: no picture group"]

    # The same sentence reworded: a new id with no tag, and the old tag points at nothing.
    reworded = old + " Chỉ một câu."
    new_id = action_tags.python_action_id(issue.key, kind, reworded)
    _with_pool(monkeypatch, issue.key, pool, tuple(reworded if t == old else t for t in texts))
    assert action_tags.python_gaps(action_tags.python_actions(), tags) == [
        f"{new_id}: no picture group",
        f"{old_id}: tagged but not served",
    ]

    # A new sentence added to the pool.
    added = "Nhắn người kia một câu hỏi ngắn về chỗ chưa rõ nhất."
    added_id = action_tags.python_action_id(issue.key, kind, added)
    _with_pool(monkeypatch, issue.key, pool, (*texts, added))
    assert action_tags.python_gaps(action_tags.python_actions(), tags) == [
        f"{added_id}: no picture group"
    ]


def test_a_python_tag_outside_the_six_groups_goes_red() -> None:
    entry_id = sorted(PYTHON)[0]
    for shape in ("", "sleep"):
        assert action_tags.python_gaps(PYTHON, {**action_tags.python_tags(), entry_id: shape}) == [
            f"{entry_id}: picture group must be one of the six"
        ]


def test_a_copy_store_sentence_hides_only_the_same_issue_python_sentence(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = load_registry()
    issue = next(i for i in daily_psychology.DAILY_ISSUES if i.key == "missing-context")
    text = issue.relationship_advice[0]
    python_id = action_tags.python_action_id(issue.key, "relationship", text)
    assert python_id in PYTHON
    other = next(entry for key, entry in store.items() if normal_issue_of(key) == "quick-reply")

    # The same words stored as another issue's action: the missing-context sentence still counts.
    elsewhere = {**store, "daily.action.quick-reply.9999": replace(other, text=text)}
    monkeypatch.setattr(action_tags, "load_registry", lambda: elsewhere)
    assert python_id in action_tags.python_actions()

    # Stored as a missing-context action: it is tagged there, so it leaves the Python list.
    same = {**store, "daily.action.missing-context.9999": replace(other, text=text)}
    monkeypatch.setattr(action_tags, "load_registry", lambda: same)
    assert python_id not in action_tags.python_actions()
