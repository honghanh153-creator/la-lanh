"""Capture REAL Daily output for an approximate-time profile near a Sun-sign boundary (#1117 AC2).

Runs the real FastAPI app in-process with the same Settings as scripts/persona_sim.py (local
SQLite, no network, no provider, no production flag), so ``reading_application_service`` is on and
``reading_projection`` is present as in production (the TestClient tests of the PR switch it off).
Synthetic birth data only. Saves the raw ``GET /v1/daily-note`` bodies for the Playwright spec.

    uv run --directory apps/api python <this file> --out <dir> [--switch on|off]

``--switch`` sets LA_LANH_DAILY_NO_WINDOW_STABLE_FACTOR_ENABLED for the run (default on, because
the shipped default is off and the point of the capture is the feature). ``off`` reproduces the
behaviour before the PR and is the red side of the browser check (see the PR body).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = next(p for p in HERE.parents if (p / "apps" / "api").is_dir())
sys.path.insert(0, str(ROOT / "apps" / "api"))

import time_machine  # noqa: E402

from scripts import persona_sim as sim  # noqa: E402

PROFILES = {
    # The Sun enters Aries on this synthetic date: any window of it straddles the boundary.
    "approximate-near-boundary": {"birth_date": "1990-03-21", "approx_window": "evening"},
    # Mid-sign Sun with the same inexact time: still read by sign.
    "approximate-mid-sign": {"birth_date": "1990-09-01", "approx_window": "evening"},
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True)
    parser.add_argument("--switch", choices=("on", "off"), default="on")
    args = parser.parse_args()
    os.environ["LA_LANH_DAILY_NO_WINDOW_STABLE_FACTOR_ENABLED"] = (
        "true" if args.switch == "on" else "false"
    )
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="la-lanh-1117-") as tmp:
        for name, birth in PROFILES.items():
            persona = {
                "id": f"synthetic-{name}",
                "birth": {"precision": "approximate", "birth_place": "Quảng Ngãi", **birth},
            }
            with time_machine.travel(sim._instant(0), tick=False):
                client = sim._client(f"sqlite+aiosqlite:///{tmp}/{name}.db")
                sim._setup(client, persona)
            try:
                with time_machine.travel(sim._instant(0, 1), tick=False):
                    response = client.get("/v1/daily-note")
                response.raise_for_status()
                (out / f"{name}.json").write_text(
                    json.dumps(response.json(), ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
            finally:
                client.__exit__(None, None, None)


if __name__ == "__main__":
    main()
