"""Capture real ``GET /v1/daily-note`` bodies for the #1118 AC2 skip line (synthetic personas).

Run from ``apps/api``:
``uv run python ../../docs/reviews/2026-12-31-1118-skip-line-evidence/capture_skip_line_daily.py OUT``
Each body is the first day of the persona's window on which a small action is served, taken from
the real app in-process with the reading service on and no flag changed. The shift-worker sets are
the only Daily bundles left approved in a temporary registry view, as in
``tests/content/test_shift_worker_served_cards.py``.
"""

from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))

import pytest  # noqa: E402

from tests.content import test_shift_worker_served_cards as cards  # noqa: E402

READERS = {
    "date-only": ("daily.bundle.changed-plan.14", "P719"),
    "approximate": ("daily.bundle.automatic-caretaking.13", "P294"),
    "exact": ("daily.bundle.decision-fatigue.14", "P257"),
}


def main(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    with pytest.MonkeyPatch.context() as patch, tempfile.TemporaryDirectory() as tmp:
        cards.seeded_profiles.__wrapped__(patch)
        cards._only_shift_bundles(patch)
        for name, (bundle_id, person_id) in READERS.items():
            card = cards._card_of(bundle_id, person_id, Path(tmp))
            active = card["reading_projection"]["active"]
            (out / f"{name}.json").write_text(
                json.dumps(card, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
            )
            print(
                name,
                person_id,
                active["purpose"],
                active["mode"],
                "experiment:",
                active["experiment"] and active["experiment"]["permission"],
                "|",
                active["sections"]["micro_action"],
            )


if __name__ == "__main__":
    main(Path(sys.argv[1]))
