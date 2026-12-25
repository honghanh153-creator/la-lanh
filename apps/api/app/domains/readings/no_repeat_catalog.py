"""Edition 1 of the no-repeat Daily: which lines it uses, pinned by number and digest.

Frozen once released, like the lists in ``lighter_action``: a card is a function of the calendar
day and these tables, so appending to or reordering one would move lines between days and could
bring a line back too soon. New copy goes in a new edition (see ``no_repeat``).

* ``NO_REPEAT_BUNDLES``: whole bundles (headline, scene, action), by registry number. The four
  situations with a chip pack (``situation_variants``) leave its bundles out, so a line the device
  may swap in is never also a card of another day.
* ``NO_REPEAT_TAKEAWAYS``: explanation endings, by ``takeaway_variants`` number (1 is in code).
  Walked from the last to the first: the one in code and those already served stand first.
* ``COMPANION_PAIRS``: Lá's ``la.issue`` pairs. Pair 02 of ``missing-context`` is left out: it says
  "người kia muốn", which the Daily gate refuses as mind reading.
* ``NO_REPEAT_SITUATIONS``: registry sentences that may make a topic part of a reader's six.
* ``DAY_ACTION_CATALOG``: small actions of a day, not of a topic, by mood kind.
* ``LENS_ISSUES``: the topics of each angle a reader can choose, by their arena in ``DAILY_ISSUES``.
"""

from __future__ import annotations

from app.domains.readings.models import BackgroundLens

NO_REPEAT_EDITION = 1
# Every issue has this many takeaways, meaning slots and companion lines in the edition.
SLOTS_PER_ISSUE = 5

NO_REPEAT_BUNDLES: dict[str, tuple[int, ...]] = {
    "missing-context": (1, 2, 3, 4, 5, 6, 7, 10, 11, 13, 16, 17, 18, 19, 21, 22),
    "too-many-open-loops": (1, 2, 3, 4, 6, 8, 9, 10, 13),
    "changed-plan": (2, 3, 4, 5, 6, 8, 9, 11, 12, 15, 16),
    "comparison-loop": (2, 3, 5, 6, 7, 8, 9, 10),
    "automatic-caretaking": (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 19, 22, 23),
    "decision-fatigue": (3, 7, 10, 11, 12, 19, 20, 22, 23),
    "perfect-before-start": (1, 2, 3, 4, 5, 6, 9, 10),
    "group-pressure": (1, 5, 10, 11, 12, 14),
    "avoid-small-conflict": (1, 2, 3, 4, 5, 6, 9, 11, 12, 13),
    "defend-old-choice": (1, 2, 3, 6, 10, 12),
    "capacity-before-agreement": (1, 2, 3, 4, 7, 9, 10, 12, 15, 16),
    "quick-reply": (1, 3, 4, 5, 6, 8, 9, 10, 11, 14, 16, 17, 19, 20, 21, 22, 23),
    "repair-reply": (),
    "specific-feedback": (1, 2, 3, 7, 13),
    "name-the-need": (1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12),
}
NO_REPEAT_TAKEAWAYS: dict[str, tuple[int, ...]] = {
    "missing-context": (1, 3, 4, 6, 2),
    "too-many-open-loops": (1, 2, 3, 4, 5),
    "changed-plan": (1, 2, 4, 3, 5),
    "comparison-loop": (1, 2, 3, 6, 4),
    "automatic-caretaking": (1, 2, 3, 4, 6),
    "decision-fatigue": (1, 2, 3, 4, 5),
    "perfect-before-start": (1, 2, 5, 3, 4),
    "group-pressure": (1, 2, 3, 5, 6),
    "avoid-small-conflict": (1, 2, 3, 4, 5),
    "defend-old-choice": (1, 2, 4, 3, 5),
    "capacity-before-agreement": (1, 3, 4, 5, 6),
    "quick-reply": (1, 3, 6, 2, 4),
    "repair-reply": (1, 3, 2, 4, 5),
    "specific-feedback": (1, 2, 4, 6, 3),
    "name-the-need": (1, 2, 5, 3, 4),
}
COMPANION_PAIRS: dict[str, tuple[int, ...]] = {
    "missing-context": (1, 3, 4, 5),
    "too-many-open-loops": (1, 2, 3, 4),
    "changed-plan": (1, 2, 3, 4),
    "comparison-loop": (1, 2, 3, 4),
    "automatic-caretaking": (1, 2, 3, 4),
    "decision-fatigue": (1, 2, 3, 4),
    "perfect-before-start": (1, 2, 3, 4),
    "group-pressure": (1, 2, 3, 4),
    "avoid-small-conflict": (1, 2, 3, 4),
    "defend-old-choice": (1, 2, 3, 4),
    "capacity-before-agreement": (1, 2, 3, 4),
    "quick-reply": (1, 2, 3, 4),
    "repair-reply": (1, 2, 3, 4),
    "specific-feedback": (1, 2, 3, 4),
    "name-the-need": (1, 2, 3, 4),
}
LENS_ISSUES: dict[BackgroundLens, tuple[str, ...]] = {
    BackgroundLens.RELATIONSHIPS: (
        "missing-context",
        "changed-plan",
        "automatic-caretaking",
        "group-pressure",
        "avoid-small-conflict",
        "defend-old-choice",
        "capacity-before-agreement",
        "quick-reply",
        "repair-reply",
        "specific-feedback",
        "name-the-need",
    ),
    BackgroundLens.COMMUNICATION: (
        "missing-context",
        "changed-plan",
        "perfect-before-start",
        "group-pressure",
        "avoid-small-conflict",
        "defend-old-choice",
        "capacity-before-agreement",
        "quick-reply",
        "repair-reply",
        "specific-feedback",
        "name-the-need",
    ),
    BackgroundLens.WORK: (
        "missing-context",
        "too-many-open-loops",
        "changed-plan",
        "comparison-loop",
        "decision-fatigue",
        "perfect-before-start",
        "group-pressure",
        "avoid-small-conflict",
        "defend-old-choice",
        "capacity-before-agreement",
        "quick-reply",
        "repair-reply",
        "specific-feedback",
    ),
    BackgroundLens.ENERGY: (
        "too-many-open-loops",
        "comparison-loop",
        "automatic-caretaking",
        "decision-fatigue",
        "capacity-before-agreement",
        "name-the-need",
    ),
    BackgroundLens.SELF_CARE: (
        "too-many-open-loops",
        "comparison-loop",
        "automatic-caretaking",
        "decision-fatigue",
        "capacity-before-agreement",
        "name-the-need",
    ),
}
NO_REPEAT_SITUATIONS: tuple[str, ...] = (
    "situation.pair.chiron-sun.tense",
    "situation.pair.jupiter-sun.coop",
    "situation.pair.mars-neptune.tense",
    "situation.pair.mercury-pluto.tense",
    "situation.pair.moon-saturn.coop",
    "situation.pair.moon-venus.tense",
    "situation.pair.sun-uranus.tense",
    "situation.sun.aquarius.changed-plan",
    "situation.sun.aquarius.specific-feedback",
    "situation.sun.aries.comparison-loop",
    "situation.sun.aries.too-many-open-loops",
    "situation.sun.cancer.avoid-small-conflict",
    "situation.sun.cancer.name-the-need",
    "situation.sun.capricorn.comparison-loop",
    "situation.sun.gemini.missing-context",
    "situation.sun.gemini.quick-reply",
    "situation.sun.leo.comparison-loop",
    "situation.sun.libra.decision-fatigue",
    "situation.sun.pisces.avoid-small-conflict",
    "situation.sun.sagittarius.repair-reply",
    "situation.sun.scorpio.defend-old-choice",
    "situation.sun.scorpio.missing-context",
    "situation.sun.taurus.capacity-before-agreement",
    "situation.sun.taurus.decision-fatigue",
    "situation.sun.virgo.decision-fatigue",
)
DAY_ACTION_CATALOG: dict[str, tuple[tuple[str, str], ...]] = {
    "light": (
        (
            "lighter.day.light.01",
            "869dc47efdbbae0b4e47d736642d666006eae882ff141d84f346fa113ce68fb6",
        ),
        (
            "lighter.day.light.02",
            "46dfd684d247225dd30541e5a325eef05fb4781bf4aba50dc759580e536b1ebb",
        ),
        (
            "lighter.day.light.03",
            "da50bb8ffdb124617a38c4b1ef91d821e2b8f152877615a9fcbbc1429500ef92",
        ),
        (
            "lighter.day.light.04",
            "a940f0903832177d14b3aae04465dcf2a4359fb467fefce53ca6dc999acc5121",
        ),
        (
            "lighter.day.light.05",
            "85690cb4500757c650d1b04b7f5876857855d6149f85b02b114785a7fe4f1b9f",
        ),
        (
            "lighter.day.light.06",
            "e515d33c2a5772e7a95bccc9e6ab0a65149affd7db4d96f2a8145e8df937a38b",
        ),
    ),
    "slow": (
        ("lighter.day.slow.01", "067de5f34d44b1c8ed38147fd743b433628570bb44e39e3f0534133a39d1d35a"),
        ("lighter.day.slow.02", "4944afde3a0b2bd49fafcd64353fc3f33bf9edb0104987e0a71c0f088ef5bea5"),
        ("lighter.day.slow.03", "998277c8f04dce5a8b0bf0a6501824fcaedfab816530d5217494543bdebc8f68"),
        ("lighter.day.slow.04", "877a1e4da5ee193e890cea4fa3b67970c04960cb6c8d5d38324dda4e09847f77"),
        ("lighter.day.slow.05", "9fecdf5c787d67ce72e115b5c6be447d0b24363b38cec9e1d85c1c83e5e35359"),
        ("lighter.day.slow.06", "fc5fd88ba28ed4de5bd5a06b70fbe71572c79b572dd7269b81eb0f0a85a99faa"),
        ("lighter.day.slow.07", "4c580c2775e9b90317e54533807c85e7688f4586b2c97029b54f3b63be52b483"),
        ("lighter.day.slow.08", "2ec175958501582ac9288ec3037ee89ada6092790052f18360eeca9b6c2f13d6"),
        ("lighter.day.slow.09", "44be73fb28ddacfb4331fd2541a16c79c9fa3cb175ae13b554cb59609e6db115"),
        ("lighter.day.slow.10", "9d34f190cbd16aeb6c73398d490027a7e7295f6b19800c4541b6c03d31b5ff9f"),
        ("lighter.day.slow.11", "e4262d131ad05e54577a7290e84cad2c6c9469ecf1575b4d67287833936e794d"),
        ("lighter.day.slow.12", "a43e1d9f78ccb45d5d8b5ab2b81fc81b26576f1191644fe07ca53e89e3a1085e"),
        ("lighter.day.slow.13", "4c4284b96b1d90f9aadde423194b41f8588d70037ca11ead1471fda52c753a4a"),
        ("lighter.day.slow.14", "fd2b674cf9837ae1610be66f26e16990be9cffd14bf39f8088692b7375e63c73"),
        ("lighter.day.slow.15", "82722a9e38272ab1820d29ec68d092f2127c19dfc7cc5dd65f98fb7406669d3e"),
        ("lighter.day.slow.16", "9e3f82297bd257b9d264dd7d48b30f8166608f72bd8c0b11baf4bea7e0e5f84b"),
        ("lighter.day.slow.17", "88ed3c3c3e65c6f1abbd39dcbe4732cc3aec4936d9736fd8017ba0bba228c4da"),
        ("lighter.day.slow.18", "7162d5ccc13409cb25b143c6daaf60775c72720fd8a6d4edc4d65a81fc7e328c"),
        ("lighter.day.slow.19", "186a1c47af5d4f32e8cb6f67fb1c53c09faa8ec8978aa6b6bf0050f0a0f3a891"),
        ("lighter.day.slow.20", "0268a5d17b3c2a80c49301abd9f904b3e14898373ec199b9615d5f30ef0cef55"),
        ("lighter.day.slow.21", "a218b0d45333eb97689f07408cb2224676526a27dce214140e52bfec79bebb71"),
        ("lighter.day.slow.22", "334ac1235678124a406e0f05d6d2e54ef6019e945fe2b2310b0dbcfc1a12d6d4"),
        ("lighter.day.slow.23", "49001e6fd44c49a07814946c505eadf3322d59ff673afbe23b40141559793820"),
        ("lighter.day.slow.24", "50c024db1e649ce8ee7f691d81b2c40eed96bb51e5e938aa8797cd845b31fae4"),
    ),
    "clear": (
        (
            "lighter.day.clear.01",
            "8b975e230454feb559c42b6fb02ebb23941b762d6709f5097c521543423163af",
        ),
        (
            "lighter.day.clear.02",
            "3be118ed8b52f8fccb6e62f6dfb78ac72bcf6d33167b13b21e52f85e5eab5458",
        ),
        (
            "lighter.day.clear.03",
            "ce065e42f32befc84df18ff13f245c2374f010c9feb02ec0d4be58135d14652b",
        ),
        (
            "lighter.day.clear.04",
            "be0a9d1fa81a52fa94ee94fefcad293088f19e189681b0b30efb36e3edbbfc9d",
        ),
        (
            "lighter.day.clear.05",
            "554ba68c75437a089b0b2c97163e71f31089d0a8f7eb1da0d165962ea9dc7f21",
        ),
        (
            "lighter.day.clear.06",
            "92b80d2bcc279ba742c607cc4d8bdf66e18ad89f421db8c5ce5c0e1f195db7c9",
        ),
        (
            "lighter.day.clear.07",
            "a982f3fe39f42327a65d75e098876a8c057c43ca5919c016c52f60595ff503f0",
        ),
        (
            "lighter.day.clear.08",
            "7ca3b8fe94018b4e28b4aaf3e58cad784300a10caa2b3af7e6fc9d17b68b1a2b",
        ),
        (
            "lighter.day.clear.09",
            "a86e0fe4b9a1b520860692a35ef05a38f88b7db42cfc6066fb7d34caa45950e6",
        ),
        (
            "lighter.day.clear.10",
            "c3ef195cff974b901334d063ad9b53135c6499591264a82169b09debfec2def1",
        ),
        (
            "lighter.day.clear.11",
            "e3abd365f8ace1dcc39a4265207e557aed4e77e413b4ca3387a19a3298ffe7fb",
        ),
        (
            "lighter.day.clear.12",
            "28808e826e9109c8a6886564a4a58a7a1aa106b7a586a51e6e07df2236d407f1",
        ),
        (
            "lighter.day.clear.13",
            "f0c479514819cb65a664d256d6e44e2f467165132051721ca024988390dac8f3",
        ),
        (
            "lighter.day.clear.14",
            "e1352be4039368d496c5cd52a5261630f90d5e269a2f7ef60efd84af8a9ee02e",
        ),
        (
            "lighter.day.clear.15",
            "35d48a9bfe47003445e3f03d1fe263630d18d39b2aba00ff730a96fd927ffdf0",
        ),
        (
            "lighter.day.clear.16",
            "9d8b35ef57e713f55aad51580135c5ae346189e7fa43dcef719b430c5983ef2d",
        ),
        (
            "lighter.day.clear.17",
            "9d8db704ad287705afebd8ecd1e30ad58fd2130f3f78dba0d351b120cf7e3aff",
        ),
        (
            "lighter.day.clear.18",
            "456c8422ec13dedc94e737d774a9a7efa6fc52021d5af16c02c2082ed88005b4",
        ),
        (
            "lighter.day.clear.19",
            "1ef66b100f21c1d3e4d039bbda2e79227042901a6a2ec796db530de01ee42daa",
        ),
        (
            "lighter.day.clear.20",
            "d9811e50c545798b2bae59d704391eea14b8b9085c22e9471b5737b4ac2cb059",
        ),
        (
            "lighter.day.clear.21",
            "fbcbfcc29b75abcf4463d9d314e3d2ae47ae5563001832c4ca63f095a92c5ffa",
        ),
        (
            "lighter.day.clear.22",
            "4241b449483edbd19245946ef4aa22dcb8f290cb887749992785b70764ccf01d",
        ),
        (
            "lighter.day.clear.23",
            "809e005bbd2122dcf87c2be197332bb093f240b0a164b1e4a50088cdffe588a2",
        ),
        (
            "lighter.day.clear.24",
            "323cda0b555fe645c899f3367d078049568c2cd220bdfeb0fdc0cdb7e370790f",
        ),
    ),
}
