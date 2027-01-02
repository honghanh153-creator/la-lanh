"""The second shelf: lines for a topic that a reader meets in the Daily and in an angle too.

In edition 1 every view of a topic shares its five lines, so a reader who opens both the Daily and
an angle (Quan hệ, Công việc…) met the explanation and Lá's line again on 6 to 15 days in 30. With
this shelf the angle takes other lines for those shared topics; the Daily keeps its own. Pinned
like ``no_repeat_catalog`` and frozen the same way once released.

* ``SECOND_MEANINGS``: numbers of ``meaning.daily.<issue>.<nn>``, the same for every topic.
* ``SECOND_TAKEAWAYS``: takeaways edition 1 left out, then those written for this shelf (08 to 12).
* ``SECOND_COMPANION_PAIRS``: Lá's ``la.issue`` pairs.
* ``SECOND_BUNDLES``: whole cards for the one topic whose Daily has no bundles. Every action in
  them is for the other person, so Quan hệ keeps its promise.
* ``SECOND_DAY_ACTIONS``: lines of a day that stand in for the topic's own small actions.
"""

from __future__ import annotations

from app.domains.readings.models import BackgroundLens

SECOND_MEANINGS = (11, 12, 13, 14, 15)
SECOND_TAKEAWAYS: dict[str, tuple[int, ...]] = {
    "missing-context": (5, 7, 8, 9, 10),
    "too-many-open-loops": (7, 8, 9, 10, 11),
    "changed-plan": (8, 9, 10, 11, 12),
    "comparison-loop": (7, 8, 9, 10, 11),
    "automatic-caretaking": (7, 8, 9, 10, 11),
    "decision-fatigue": (8, 9, 10, 11, 12),
    "perfect-before-start": (6, 8, 9, 10, 11),
    "group-pressure": (4, 8, 9, 10, 11),
    "avoid-small-conflict": (6, 8, 9, 10, 11),
    "defend-old-choice": (8, 9, 10, 11, 12),
    "capacity-before-agreement": (2, 7, 8, 9, 10),
    "quick-reply": (7, 8, 9, 10, 11),
    "repair-reply": (7, 8, 9, 10, 11),
    "specific-feedback": (5, 7, 8, 9, 10),
    "name-the-need": (6, 8, 9, 10, 11),
}
SECOND_COMPANION_PAIRS: dict[str, tuple[int, ...]] = {
    "missing-context": (11, 12, 13, 14, 15),
    "too-many-open-loops": (11, 12, 13, 14, 15),
    "changed-plan": (11, 12, 13, 14, 15),
    "comparison-loop": (11, 12, 13, 14, 15),
    "automatic-caretaking": (11, 12, 13, 14, 15),
    "decision-fatigue": (11, 12, 13, 14, 15),
    "perfect-before-start": (5, 11, 12, 13, 14),
    "group-pressure": (5, 11, 12, 13, 14),
    "avoid-small-conflict": (5, 11, 12, 13, 14),
    "defend-old-choice": (11, 12, 13, 14, 15),
    "capacity-before-agreement": (6, 11, 12, 13, 14),
    "quick-reply": (5, 11, 12, 13, 14),
    "repair-reply": (11, 12, 13, 14, 15),
    "specific-feedback": (11, 12, 13, 14, 15),
    "name-the-need": (11, 12, 13, 14, 15),
}
SECOND_BUNDLES: dict[BackgroundLens, dict[str, tuple[int, ...]]] = {
    BackgroundLens.RELATIONSHIPS: {"repair-reply": (2, 3, 6, 7, 10)},
    BackgroundLens.COMMUNICATION: {"repair-reply": (2, 3, 6, 7, 10)},
    BackgroundLens.WORK: {"repair-reply": (1, 4, 5, 8, 12)},
}
SECOND_DAY_ACTIONS: dict[str, tuple[tuple[str, str], ...]] = {
    "light": (
        (
            "lighter.day.light.07",
            "b31d818444ba888026d11cbe406616d11a04e1fa298718c71db86884c78223a5",
        ),
        (
            "lighter.day.light.08",
            "54c9b784e173e8a074ccdc37bda5c8dfd3ba77688c4dc40dd5995851e97c0b18",
        ),
        (
            "lighter.day.light.09",
            "fb381ea8a1843da9a9d0d0e8ece42a0125dea959c5bca47dd7c6d1aa661e06a4",
        ),
        (
            "lighter.day.light.10",
            "da503b2ad2bd6e1344538176657566b22aca5f1bf66c1a8fc7ce29e3025607d2",
        ),
        (
            "lighter.day.light.11",
            "e9b9ed6cff502dae55ae6756f9b50bad2727a3a4fd1421f3c470c301a6112547",
        ),
        (
            "lighter.day.light.12",
            "f7596a3183c4e3313e5dcf3701a41428e6033999dbe0788b3bcafe1f4b15c5f5",
        ),
        (
            "lighter.day.light.13",
            "cb3da648eacc8068e761d448a9d330428bfb71ca38ec14c82064e3482dc86cdc",
        ),
        (
            "lighter.day.light.14",
            "73746a182707cc5dac52d661e1a2696d2aca6cd8086048ca14896561f15ca65c",
        ),
        (
            "lighter.day.light.15",
            "c3f221930df349b64a03ca4a52e7bb12174af6ab93139f65947f240b997773c3",
        ),
        (
            "lighter.day.light.16",
            "036a0d6bff80c4b4195fd8813e8103e76674358f0931b2c34a0afbe5665c5030",
        ),
        (
            "lighter.day.light.17",
            "bea3a9738b2db664bac6a53df733a413c65aa7a788eafa5ec62183862eacc4a6",
        ),
        (
            "lighter.day.light.18",
            "1b569d41ba038ebbf9ffeebdf2e93a5068261e09337e2fe039d9ddd79191c23b",
        ),
    ),
    "slow": (
        ("lighter.day.slow.25", "e1f850e29c3bb61f831f3336a031404dd0d290afbe9a09fd9f35aded068a7fce"),
        ("lighter.day.slow.26", "688290d8918a79000866751002be28019fa3dacc740c00571197d38e50733b0c"),
        ("lighter.day.slow.27", "cbedaf9ea9ec077fb99e07a59428dd5b1b6ff7ae771e3a10079e2c906baad93c"),
        ("lighter.day.slow.28", "7fedec940c4f9eca8dc9076de995cd6b25f47909f61d64a57598f5fec3f6f739"),
        ("lighter.day.slow.29", "f76b9da0d4e90b586940df09f549bb272c22e2a69d2d3ab0c3adf9f638ca5d12"),
        ("lighter.day.slow.30", "609a076da981ade967653b5a97f130b11748cf0368d3619c1d5da7addafefe7b"),
    ),
    "clear": (
        (
            "lighter.day.clear.25",
            "78522cb9c26a81c9249930b85fe07a33c96219ff7d6137023bc5fa52160268d9",
        ),
        (
            "lighter.day.clear.26",
            "65130ca067063854d9870745f364e91732ee7cef5e5cb779204c2f23773b31ba",
        ),
        (
            "lighter.day.clear.27",
            "10846d9fcf68ffe23dd4d2b45570236e515c7189da32525035b51668a412ca04",
        ),
        (
            "lighter.day.clear.28",
            "44efb1d0ff8aa7a4e22a476eb0bd456fdb82a69294a0c356a01d8d0555a61e89",
        ),
        (
            "lighter.day.clear.29",
            "7a6a64a918ed8b196c6a4e2b9f6b31f8bc57d6881c3151c45d6324287af15667",
        ),
        (
            "lighter.day.clear.30",
            "416e35ad0ed4cc5b365a6950b662e2495d0a501f73f00b66be94cb539bed4b6f",
        ),
    ),
}
