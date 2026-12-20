"""Stop a persona run that cannot give a number (R17, lesson L126).

Two silent failures cost a night on 20.12.2026: a run with ``--only`` ids that matched nobody wrote
``personas: 0`` and exited 0, and a fresh worktree without the native chart library turned every
person into a 503 row. Both now end the run with exit code 2 and one plain sentence.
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


def problems(
    personas: Sequence[Any],
    rows: Sequence[Mapping[str, Any]] | None = None,
    *,
    library: Path | None = None,
) -> list[str]:
    """Plain-language reasons this run cannot give a number. Empty when it can."""

    found: list[str] = []
    path = library if library is not None else chart_library()
    if not path.is_file():
        found.append(f"thư viện lá số chưa build: {path}. Chạy `make -C vendor/swisseph`.")
    if not personas:
        found.append(
            "không chọn được người giả nào (kiểm --personas và --only; mặc định là bộ 100 người)."
        )
    if rows is not None and personas:
        if not rows:
            found.append("chạy xong mà không có dòng kết quả nào.")
        elif all(row.get("error") or row.get("status") == 0 for row in rows):
            found.append("mọi dòng đều lỗi: " + str(rows[0].get("error", "status 0"))[:160])
    return found


def require(
    personas: Sequence[Any],
    rows: Sequence[Mapping[str, Any]] | None = None,
    *,
    library: Path | None = None,
) -> None:
    """Exit 2 with the reasons, so a night script cannot read an empty run as a result."""

    found = problems(personas, rows, library=library)
    if found:
        for line in found:
            print(f"persona: không có số đo: {line}", file=sys.stderr)
        raise SystemExit(EXIT_NO_RESULT)
