"""US-21 AC15-AC18: the situation pack of a Daily card (#706 chip, chosen on the device)."""

from __future__ import annotations

import json
import re
from pathlib import Path
from uuid import UUID

import pytest

from app.domains.content.copy_approval import BUNDLE_PARTS, BUNDLE_PREFIX
from app.domains.readings import situation_variants as sv
from app.domains.readings.models import ReadingContentProjection, SituationVariantProjection
from app.domains.readings.situation_variants import (
    SITUATION_BUNDLES,
    SITUATION_VARIANTS_SERVED,
    situation_variants_for,
)

PBS = "psychology:perfect-before-start"
CAP = "psychology:capacity-before-agreement"
REVISION = UUID("11111111-1111-4111-8111-111111111111")
REPO = Path(__file__).resolve().parents[4]
SITUATIONS_TS = REPO / "apps/web/src/features/home/situation/situations.ts"
REGISTRY = REPO / "apps/api/app/domains/content/copy_registry.json"

CHIP_VALUES = {"job_search", "study_and_work", "money_tight", "family_pressure"}


def _fake(monkeypatch: pytest.MonkeyPatch, issue: str, numbers: tuple[int, ...]) -> None:
    def approved(situation: str) -> dict[int, tuple[str, str, str]]:
        if situation != issue:
            return {}
        return {n: (f"Tiêu đề {n}.", f"Cảnh {n}.", f"Việc {n}.") for n in numbers}

    monkeypatch.setattr(sv, "approved_bundle_ordinals", approved)


def test_serving_is_off_until_a_release_decision() -> None:
    assert SITUATION_VARIANTS_SERVED is False


def test_off_means_no_pack_whatever_is_approved(monkeypatch: pytest.MonkeyPatch) -> None:
    _fake(monkeypatch, "perfect-before-start", (13,))
    assert situation_variants_for(REVISION, PBS, card_hook="x") is None


def test_pack_holds_only_the_choices_of_the_cards_own_issue(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(sv, "SITUATION_VARIANTS_SERVED", True)
    _fake(monkeypatch, "perfect-before-start", (13,))
    pack = situation_variants_for(REVISION, PBS, card_hook="Khác.")
    assert pack == {
        "job_search": SituationVariantProjection(
            hook="Tiêu đề 13.", manifestation="Cảnh 13.", micro_action="Việc 13."
        )
    }
    # Another issue, an unknown key and no key at all have no pack.
    assert situation_variants_for(REVISION, "psychology:quick-reply", card_hook="Khác.") is None
    assert situation_variants_for(REVISION, "transit:moon", card_hook="Khác.") is None
    assert situation_variants_for(REVISION, None, card_hook="Khác.") is None


def test_pack_is_the_same_for_the_same_card_and_leaves_out_the_cards_own_words(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(sv, "SITUATION_VARIANTS_SERVED", True)
    _fake(monkeypatch, "capacity-before-agreement", (13, 14))
    first = situation_variants_for(REVISION, CAP, card_hook="Khác.")
    again = situation_variants_for(REVISION, CAP, card_hook="Khác.")
    assert first == again and first is not None
    assert first["family_pressure"].hook in {"Tiêu đề 13.", "Tiêu đề 14."}
    # The card already says the bundle's headline: the variant would change nothing.
    hook = first["family_pressure"].hook
    assert situation_variants_for(REVISION, CAP, card_hook=hook) is None


def test_choices_are_exactly_the_chip_values_of_the_web() -> None:
    assert set(SITUATION_BUNDLES) == CHIP_VALUES
    web = SITUATIONS_TS.read_text(encoding="utf-8")
    block = re.search(r"SITUATION_STORIES[^=]*=\s*\{(.*)\n\};", web, re.S)
    assert block is not None
    found: dict[str, list[tuple[str, int]]] = {}
    current = ""
    for line in block.group(1).splitlines():
        header = re.match(r"\s{2}(\w+): \[", line)
        if header:
            current = header.group(1)
            found[current] = []
        bundle = re.search(r'bundle: "daily\.bundle\.([a-z-]+)\.(\d+)"', line)
        if bundle:
            found[current].append((bundle.group(1), int(bundle.group(2))))
    assert {key: tuple(value) for key, value in found.items()} == dict(SITUATION_BUNDLES)


def test_every_mapped_bundle_has_its_three_lines_in_the_registry() -> None:
    registry = {e["id"] for e in json.loads(REGISTRY.read_text(encoding="utf-8"))["entries"]}
    for bundles in SITUATION_BUNDLES.values():
        for issue, number in bundles:
            for part in BUNDLE_PARTS:
                assert f"{BUNDLE_PREFIX}{issue}.{number:02d}.{part}" in registry


def test_the_pack_is_a_function_of_the_card_only() -> None:
    import inspect

    assert list(inspect.signature(situation_variants_for).parameters) == [
        "revision_id",
        "mechanism_key",
        "card_hook",
    ]


def test_no_request_can_carry_a_chip_choice() -> None:
    """Canary (#706 AC1, AC3): no route takes the chip; no request holds one of its values."""

    from app.main import create_app

    schema = create_app().openapi()
    text = json.dumps(
        {
            "paths": {
                path: {
                    method: {
                        "parameters": body.get("parameters", []),
                        "requestBody": body.get("requestBody"),
                    }
                    for method, body in methods.items()
                    if isinstance(body, dict)
                }
                for path, methods in schema["paths"].items()
            }
        }
    )
    for value in CHIP_VALUES:
        assert f'"{value}"' not in text
    assert "situation_choice" not in text and "situation_variants" not in text
    request_schemas = {
        name: spec
        for name, spec in schema["components"]["schemas"].items()
        if name.endswith("Request") or name.endswith("Payload")
    }
    for spec in request_schemas.values():
        assert "situation_variants" not in spec.get("properties", {})


def test_the_pack_is_part_of_the_reading_contract_only_as_an_optional_field() -> None:
    field = ReadingContentProjection.model_fields["situation_variants"]
    assert field.default is None


def _content(**extra: object) -> ReadingContentProjection:
    from datetime import UTC, datetime

    from app.domains.astro.models import TimePrecision, Tradition
    from app.domains.readings.models import (
        PlanMode,
        ReadingEvidenceProjection,
        ReadingPurpose,
        ReadingRevisionSource,
        ReadingSectionsProjection,
    )

    return ReadingContentProjection(
        revision_id=REVISION,
        source=ReadingRevisionSource.DETERMINISTIC,
        mode=PlanMode.VIBE_FALLBACK,
        purpose=ReadingPurpose.DAILY_NOTE,
        tradition=Tradition.WESTERN,
        precision=TimePrecision.UNKNOWN,
        sections=ReadingSectionsProjection(
            hook="Chậm lại một nhịp.",
            thesis="Một lớp đọc nhẹ.",
            manifestation="Cảnh.",
            micro_action="Việc nhỏ.",
        ),
        evidence=ReadingEvidenceProjection(title="Căn cứ", claims=("a",), framework_disclosure="b"),
        disclaimer="c",
        created_at=datetime(2026, 12, 21, tzinfo=UTC),
        **extra,  # type: ignore[arg-type]
    )


# The bytes of this reading as the integration branch of 21.12.2026 serialized it, before the
# field existed (made with that code, not with this one). Flag off must still produce exactly these.
LEGACY_BYTES = (
    '{"revision_id":"11111111-1111-4111-8111-111111111111","source":"deterministic","'
    'mode":"vibe_fallback","purpose":"daily_note","tradition":"western","precision":"'
    'unknown","sections":{"hook":"Chậm lại một nhịp.","thesis":"Một lớp đọc nhẹ.","ma'
    'nifestation":"Cảnh.","transit":null,"micro_action":"Việc nhỏ.","companion":null}'
    ',"evidence":{"title":"Căn cứ","claims":["a"],"framework_disclosure":"b"},"discla'
    'imer":"c","created_at":"2026-12-21T00:00:00Z","experiment":null,"lighter_action"'
    ':null,"slow_action":null,"clear_action":null,"alone_action":null,"common_line":n'
    "ull}"
)


def test_flag_off_reading_is_byte_for_byte_what_it_was_before_the_field() -> None:
    """Without a pack the key is absent: the same bytes as before US-21 AC15."""

    content = _content()
    sent = content.model_dump_json()
    assert sent == LEGACY_BYTES
    assert "situation_variants" not in sent
    # A reading that does carry a pack still sends it.
    packed = _content(
        situation_variants={
            "job_search": SituationVariantProjection(hook="a", manifestation="b", micro_action="c")
        }
    )
    assert "situation_variants" in packed.model_dump_json()
