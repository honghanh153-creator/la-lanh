"""Stop a persona run that cannot give a number (R17, lesson L126).

Two silent failures cost a night on 20.12.2026: a run with ``--only`` ids that matched nobody wrote
``personas: 0`` and exited 0, and a fresh worktree without the native chart library turned every
person into a 503 row. Both now end the run with exit code 2 and one plain sentence.

The collection tools (``persona_sim``, ``persona_weeknote``, ``persona_reach``) check the chart
library too. The scoring tools (``persona_l4``, ``persona_content``) read a finished run, so they
call the check with ``check_library=False``: an empty set or a run of failed rows stops them, a
scoring machine without the library does not.
"""

from __future__ import annotations

import os
import platform
import sys
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
EXIT_NO_RESULT = 2


def chart_library() -> Path:
    """The path the chart engine loads (same rule as ``SwissEphemerisNative``)."""

    suffix = "dylib" if platform.system() == "Darwin" else "so"
    return Path(
        os.getenv(
            "LA_LANH_SWISSEPH_LIBRARY_PATH",
            ROOT / "vendor" / "swisseph" / "build" / f"libswe.{suffix}",
        )
    )


def _failed(row: Mapping[str, Any]) -> bool:
    """An error, status 0, or an HTTP error status (>= 400), even with no error field."""

    status = row.get("status")
    http_error = isinstance(status, int) and not isinstance(status, bool) and status >= 400
    return bool(row.get("error")) or status == 0 or http_error


def problems(
    personas: Sequence[Any],
    rows: Sequence[Mapping[str, Any]] | None = None,
    *,
    library: Path | None = None,
    check_library: bool = True,
) -> list[str]:
    """Plain-language reasons this run cannot give a number. Empty when it can."""

    found: list[str] = []
    path = library if library is not None else chart_library()
    if check_library and not path.is_file():
        found.append(f"thư viện lá số chưa build: {path}. Chạy `make -C vendor/swisseph`.")
    if not personas:
        found.append(
            "không chọn được người giả nào (kiểm --personas và --only; mặc định là bộ 100 người)."
        )
    if rows is not None and personas:
        if not rows:
            found.append("chạy xong mà không có dòng kết quả nào.")
        elif all(_failed(row) for row in rows):
            first = rows[0]
            found.append(
                "mọi dòng đều lỗi: "
                + str(first.get("error") or f"status {first.get('status')}")[:160]
            )
    return found


def require(
    personas: Sequence[Any],
    rows: Sequence[Mapping[str, Any]] | None = None,
    *,
    library: Path | None = None,
    check_library: bool = True,
) -> None:
    """Exit 2 with the reasons, so a night script cannot read an empty run as a result."""

    found = problems(personas, rows, library=library, check_library=check_library)
    if found:
        for line in found:
            print(f"persona: không có số đo: {line}", file=sys.stderr)
        raise SystemExit(EXIT_NO_RESULT)
