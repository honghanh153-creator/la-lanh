from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from app.domains.astro.models import BodyName, RelationshipDimension
from app.domains.radar.reading import (
    AREAS,
    ASPECT_CHANNELS,
    ASPECT_LABELS,
    BODY_LABELS,
    BODY_SHARED_ROLES,
    BODY_WEIGHT,
    CONTEXTS,
    FACTOR_COPY,
    FALLBACK_CONTEXTS,
    FIT_COPY,
    HEADLINES,
    SUGGESTIONS,
    TENSION_COPY,
    THEME_PLAIN,
    TIER_LABELS,
)
from app.domains.readings.companion import companion_metrics, validate_companion_catalog
from app.domains.readings.daily_psychology import (
    DAILY_ISSUES,
    PSYCHOLOGY_SOURCES,
    issue_source_ids,
)
from app.domains.readings.daily_psychology import (
    source_ids as psychology_source_ids,
)
from app.domains.readings.interpretive_lenses import (
    CURRENT_FORCES,
    ELEMENTS,
    HOUSE_MODES,
    METHODOLOGY_SOURCE_IDS,
    MODALITIES,
    PLANET_PERSPECTIVES,
    EditorialMode,
    InterpretiveLens,
)
from app.domains.readings.knowledge import (
    ASPECTS,
    HOUSES,
    LENS_ACTIONS,
    LENS_HOOKS,
    LENS_MANIFESTATIONS,
    PLANETS,
    SIGNS,
)
from app.domains.readings.models import INTERPRETATION_KNOWLEDGE_VERSION, BackgroundLens
from app.domains.readings.review_agent import BANNED_CORE_FRAGMENTS
from app.domains.relationships.knowledge import (
    BOOK_SOURCES,
    EDITORIAL_CONCEPTS,
    RELATIONSHIP_KNOWLEDGE_VERSION,
    VOICE_PROFILES,
)
from app.domains.tarot.knowledge import BOOK_SOURCES as TAROT_BOOK_SOURCES

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_BASELINE = REPOSITORY_ROOT / "docs" / "operations" / "content-matrix-baseline.json"
RADAR_THEME_KEYS = {
    "communication",
    "emotional",
    "attraction",
    "pace",
    "clarity",
    "freedom",
    "intensity",
    "visibility",
}


def current_metrics() -> dict[str, int]:
    return {
        "daily_planets": len(PLANETS),
        "daily_signs": len(SIGNS),
        "daily_houses": len(HOUSES),
        "daily_aspects": len(ASPECTS),
        "daily_interpretive_lenses": len(InterpretiveLens),
        "daily_editorial_modes": len(EditorialMode),
        "daily_semantic_cycle_days": len(InterpretiveLens) * len(EditorialMode) * 3 * 7,
        "daily_methodology_sources": len(METHODOLOGY_SOURCE_IDS),
        "daily_psychology_sources": len(PSYCHOLOGY_SOURCES),
        "daily_psychology_issue_families": len(DAILY_ISSUES),
        "relationship_sources": len(BOOK_SOURCES),
        "relationship_concepts": len(EDITORIAL_CONCEPTS),
        "relationship_dimensions": len(RelationshipDimension),
        "relationship_voice_profiles": len(VOICE_PROFILES),
        "radar_themes": len(THEME_PLAIN),
        "radar_contexts": len(CONTEXTS),
        "tarot_sources": len(TAROT_BOOK_SOURCES),
        **companion_metrics(),
    }


def validate_matrix() -> list[str]:
    failures: list[str] = []
    # Lời của Lá: coverage of every Daily issue, both voices, word budgets, forbidden claims.
    failures.extend(validate_companion_catalog())
    expected_bodies = set(BodyName)
    body_maps: dict[str, dict[BodyName, Any]] = {
        "BODY_LABELS": BODY_LABELS,
        "BODY_SHARED_ROLES": BODY_SHARED_ROLES,
        "BODY_WEIGHT": BODY_WEIGHT,
    }
    for name, mapping in body_maps.items():
        if set(mapping) != expected_bodies:
            failures.append(f"{name} does not cover every launch body")

    english_planet_labels = {
        "Mercury",
        "Venus",
        "Mars",
        "Jupiter",
        "Saturn",
        "Uranus",
        "Neptune",
        "Pluto",
    }
    if english_planet_labels.intersection(BODY_LABELS.values()):
        failures.append("Radar body labels mix English planet names into Vietnamese copy")

    if set(ASPECT_CHANNELS) != set(ASPECT_LABELS):
        failures.append("Radar aspect scoring and labels have different coverage")
    # radar-readable-v2: every theme has copy for every context, every context has its tier names
    # and areas, and each theme belongs to exactly one area of each context.
    # AL1 (20.11.2026): coworker and family have no tables of their own; they serve their
    # approved registry lines, else the sentences of the context they fall back to.
    radar_contexts = {"crush", "friend", "partner", "someone"}
    if (
        set(CONTEXTS) != radar_contexts | set(FALLBACK_CONTEXTS)
        or set(TIER_LABELS) != radar_contexts
        or not set(FALLBACK_CONTEXTS.values()) <= radar_contexts
    ):
        failures.append("Radar context copy is incomplete")
    for name, table in (
        ("HEADLINES", HEADLINES),
        ("FIT_COPY", FIT_COPY),
        ("TENSION_COPY", TENSION_COPY),
        ("SUGGESTIONS", SUGGESTIONS),
    ):
        if set(table) != RADAR_THEME_KEYS or any(
            set(row) != radar_contexts for row in table.values()
        ):
            failures.append(f"Radar {name} does not cover every theme and context")
    if set(FACTOR_COPY) != RADAR_THEME_KEYS or set(THEME_PLAIN) != RADAR_THEME_KEYS:
        failures.append("Radar factor copy does not cover the complete theme catalog")
    for context in radar_contexts:
        covered = sorted(theme for _, _, themes in AREAS.get(context, ()) for theme in themes)
        if covered != sorted(RADAR_THEME_KEYS):
            failures.append(f"Radar areas for {context} do not hold each theme exactly once")

    if set(PLANETS) - set(PLANET_PERSPECTIVES):
        failures.append("Some Daily Note planets have no interpretive perspective")
    if set(PLANETS) - set(CURRENT_FORCES):
        failures.append("Some Daily Note planets have no transit/current-force copy")
    if len(SIGNS) != 12 or len(HOUSES) != 12 or len(ELEMENTS) != 4:
        failures.append("Daily Note zodiac/house/element launch coverage regressed")
    if len(MODALITIES) != 3 or len(HOUSE_MODES) != 3:
        failures.append("Daily Note modality or house-mode coverage regressed")
    if len(psychology_source_ids()) != len(PSYCHOLOGY_SOURCES):
        failures.append("Daily psychology source IDs are not unique")
    if issue_source_ids() != psychology_source_ids():
        failures.append("Daily psychology sources and executable issue families are out of sync")
    required_psychology_arenas = {
        "relationships",
        "communication",
        "work",
        "energy",
        "self_care",
    }
    covered_psychology_arenas = {arena.value for issue in DAILY_ISSUES for arena in issue.arenas}
    if not required_psychology_arenas.issubset(covered_psychology_arenas):
        failures.append("Daily psychology issue families do not cover every Home context")

    # The money lens never uses these maps: its words come only from approved
    # `lens.money.*` registry copy (#711), so it is not a hook/manifestation/action lens.
    explicit_background_lenses = set(BackgroundLens) - {BackgroundLens.AUTO, BackgroundLens.MONEY}
    for name, context_mapping in {
        "LENS_HOOKS": LENS_HOOKS,
        "LENS_MANIFESTATIONS": LENS_MANIFESTATIONS,
        "LENS_ACTIONS": LENS_ACTIONS,
    }.items():
        if set(context_mapping) != explicit_background_lenses:
            failures.append(f"{name} does not cover every explicit Daily Note context")

    forbidden_daily_fragments = {
        "rời màn hình vài phút",
        "trực giác có điều muốn nói",
        "góc rộng: chỉ là sắc độ nền",
        *BANNED_CORE_FRAGMENTS,
    }
    daily_atoms = " ".join(
        atom
        for meaning in SIGNS.values()
        for atom in (
            meaning.style,
            meaning.stress,
            meaning.manifestation,
            *meaning.practices,
            *meaning.hooks,
        )
    )
    psychology_atoms = " ".join(
        atom
        for issue in DAILY_ISSUES
        for atom in (
            *issue.headlines,
            *issue.scenes,
            issue.meaning,
            issue.takeaway,
            *issue.advice,
        )
    )
    if any(
        fragment in f"{daily_atoms} {psychology_atoms}".casefold()
        for fragment in forbidden_daily_fragments
    ):
        failures.append("Daily Note catalog contains a retired generic or incoherent fragment")
    if any(
        len(set(meaning.practices)) != len(meaning.practices)
        or len(set(meaning.hooks)) != len(meaning.hooks)
        for meaning in SIGNS.values()
    ):
        failures.append("Daily Note sign catalog repeats a hook or action inside one sign")

    source_ids = {source.source_id for source in BOOK_SOURCES}
    if len(source_ids) != len(BOOK_SOURCES):
        failures.append("Relationship source IDs are not unique")
    concept_ids = {concept.concept_id for concept in EDITORIAL_CONCEPTS}
    if len(concept_ids) != len(EDITORIAL_CONCEPTS):
        failures.append("Relationship concept IDs are not unique")
    registered = {concept_id for source in BOOK_SOURCES for concept_id in source.concept_ids}
    if concept_ids != registered:
        failures.append("Relationship sources and executable concepts are out of sync")
    covered_dimensions = {
        dimension for concept in EDITORIAL_CONCEPTS for dimension in concept.dimensions
    }
    if covered_dimensions != set(RelationshipDimension):
        failures.append("Relationship concepts do not cover every product dimension")
    return failures


def load_baseline(path: Path) -> dict[str, Any]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or not isinstance(payload.get("metrics"), dict):
        raise ValueError(f"Invalid content-matrix baseline: {path}")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Audit versioned Lá Lành content matrices")
    parser.add_argument("--baseline", type=Path, default=DEFAULT_BASELINE)
    parser.add_argument("--json", action="store_true", help="Print machine-readable evidence")
    args = parser.parse_args()

    metrics = current_metrics()
    failures = validate_matrix()
    baseline = load_baseline(args.baseline)
    baseline_metrics = baseline["metrics"]
    for name, minimum in baseline_metrics.items():
        current = metrics.get(name)
        if not isinstance(minimum, int) or current is None:
            failures.append(f"Unknown or invalid baseline metric: {name}")
        elif current < minimum:
            failures.append(f"{name} regressed from {minimum} to {current}")

    evidence = {
        "status": "failed" if failures else "passed",
        "knowledge_versions": {
            "daily": INTERPRETATION_KNOWLEDGE_VERSION,
            "relationship": RELATIONSHIP_KNOWLEDGE_VERSION,
        },
        "metrics": metrics,
        "failures": failures,
    }
    if args.json:
        print(json.dumps(evidence, ensure_ascii=False, indent=2, sort_keys=True))
    elif failures:
        print("Content matrix audit failed:")
        for failure in failures:
            print(f"- {failure}")
    else:
        print(
            "Content matrix audit passed: "
            f"{metrics['daily_semantic_cycle_days']} daily variants, "
            f"{metrics['relationship_concepts']} relationship concepts, "
            f"{metrics['radar_themes']} Radar themes."
        )
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
