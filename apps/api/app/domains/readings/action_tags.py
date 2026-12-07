"""Size and picture group of every Daily action (#699, part 2).

A light action already carries its picture group in ``lighter_action.ISSUE_LIGHT_CATALOG``. The
normal actions are the sentences ``daily.action.<issue>.<nn>`` and
``daily.bundle.<issue>.<nn>.action`` in ``copy_registry.json``; their tags live beside this module
in ``normal_action_tags.json`` as ``entry id -> [text digest, picture group]``.

The tags describe a sentence. They take no part in choosing which sentence a card shows, so adding
or changing a tag never changes a card. The digest ties a tag to the wording it was given for: a
reworded sentence must be looked at again before its tag counts (``store_gaps`` names it).

Daily also serves normal actions written straight into ``daily_psychology.py`` (the base advice,
``_DAILY_VARIATIONS`` and ``_RELATIONSHIP_ACTIONS``). Those get a stable id
``python.<issue>.<pool>.<first 12 hex of the text digest>`` (``python_actions``), so a reworded
sentence becomes a new id and has no picture group until someone tags it. Their picture groups
live in ``python_action_tags.json``; every served one must have a tag, with no exception list
(#923).

Plan with the options weighed (#699):
https://github.com/honghanh153-creator/la-lanh/issues/699#issuecomment-7125438491
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Literal

from app.domains.content.copy_approval import copy_digest, load_registry
from app.domains.readings.lighter_action import ACTION_SHAPES, light_slots, light_store_gaps

TAGS_PATH = Path(__file__).with_name("normal_action_tags.json")
PYTHON_TAGS_PATH = Path(__file__).with_name("python_action_tags.json")
_NORMAL_ID = re.compile(
    r"^daily\.(?:action\.(?P<loose>[a-z0-9-]+)\.\d+|bundle\.(?P<bundle>[a-z0-9-]+)\.\d+\.action)$"
)


@dataclass(frozen=True, slots=True)
class ActionTag:
    """What one action sentence is: how heavy, and which of the six pictures fits it."""

    weight: Literal["light", "normal"]
    shape: str


def normal_issue_of(entry_id: str) -> str | None:
    """The Daily issue a normal action sentence belongs to, or None for any other entry."""

    match = _NORMAL_ID.match(entry_id)
    return (match.group("loose") or match.group("bundle")) if match else None


@cache
def normal_tags() -> Mapping[str, tuple[str, str]]:
    """``entry id -> (text digest, picture group)`` for every tagged normal action."""

    raw = json.loads(TAGS_PATH.read_text(encoding="utf-8"))
    return {entry_id: (str(digest), str(shape)) for entry_id, (digest, shape) in raw.items()}


def tag_of(entry_id: str, issue_keys: Iterable[str]) -> ActionTag | None:
    """Size and picture group of the action sentence ``entry_id``; None when it has no tag."""

    normal = normal_tags().get(entry_id)
    if normal is not None:
        return ActionTag("normal", normal[1])
    python = python_tags().get(entry_id)
    if python is not None:
        return ActionTag("normal", python)
    for issue_key in issue_keys:
        for light_id, _digest, shape in light_slots(issue_key):
            if light_id == entry_id:
                return ActionTag("light", shape)
    return None


def store_gaps(issue_keys: Iterable[str], registry_digests: Mapping[str, str]) -> list[str]:
    """What the action store lacks: empty when every Daily issue has a light and a normal action
    and every action has a size and one of the six picture groups.

    ``registry_digests`` is ``entry id -> text digest`` for the whole copy store.
    """

    wanted = tuple(issue_keys)
    tags = normal_tags()
    found = light_store_gaps(wanted)
    in_store = {
        entry_id: digest
        for entry_id, digest in registry_digests.items()
        if normal_issue_of(entry_id) is not None
    }
    for issue_key in wanted:
        if not any(normal_issue_of(entry_id) == issue_key for entry_id in in_store):
            found.append(f"{issue_key}: no normal action")
    for entry_id, digest in sorted(in_store.items()):
        if normal_issue_of(entry_id) not in wanted:
            found.append(f"{entry_id}: not a Daily issue")
        tag = tags.get(entry_id)
        if tag is None:
            found.append(f"{entry_id}: no picture group")
        elif tag[1] not in ACTION_SHAPES:
            found.append(f"{entry_id}: picture group must be one of the six")
        elif tag[0] != digest:
            found.append(f"{entry_id}: reworded, check its picture group again")
    found.extend(
        f"{entry_id}: tagged but not in the copy store"
        for entry_id in sorted(tags)
        if entry_id not in in_store
    )
    return found


def python_action_id(issue_key: str, pool: str, text: str) -> str:
    """Stable id of a normal action sentence written in ``daily_psychology.py``."""

    return f"python.{issue_key}.{pool}.{copy_digest(text)[:12]}"


def python_actions() -> dict[str, str]:
    """``stable id -> sentence`` for every normal action Daily serves from Python lists.

    A sentence whose wording is also a normal action of the same issue in the copy store is tagged
    there, so it is left out here. The same words stored under another issue do not hide it.
    """

    from app.domains.readings.daily_psychology import DAILY_ISSUES

    in_store = {
        (normal_issue_of(entry_id), copy_digest(entry.text))
        for entry_id, entry in load_registry().items()
        if normal_issue_of(entry_id) is not None
    }
    found: dict[str, str] = {}
    for issue in DAILY_ISSUES:
        for pool, texts in (("advice", issue.advice), ("relationship", issue.relationship_advice)):
            for text in texts:
                if (issue.key, copy_digest(text)) not in in_store:
                    found[python_action_id(issue.key, pool, text)] = text
    return found


@cache
def python_tags() -> Mapping[str, str]:
    """``stable id -> picture group`` for the tagged Python-served actions."""

    return {
        str(key): str(shape)
        for key, shape in json.loads(PYTHON_TAGS_PATH.read_text(encoding="utf-8")).items()
    }


def python_gaps(served: Mapping[str, str], tags: Mapping[str, str]) -> list[str]:
    """What the Python-served actions lack: empty when each one has one of the six picture groups
    and every tag points at a sentence Daily still serves."""

    found = [f"{entry_id}: no picture group" for entry_id in sorted(served) if entry_id not in tags]
    found.extend(
        f"{entry_id}: picture group must be one of the six"
        for entry_id, shape in sorted(tags.items())
        if shape not in ACTION_SHAPES
    )
    found.extend(
        f"{entry_id}: tagged but not served" for entry_id in sorted(tags) if entry_id not in served
    )
    return found
