"""Each Daily part says something new (Codex reviews of PR #8, 11-12.10.2026).

Sentence 1 describes the reader's tendency, sentence 2 adds information the
tendency does not contain (a consequence or a reframe), and only the action
says what to do. Two layers of evidence:

- mechanical: advice words outside the action and shared content phrases
  between parts are rejected over every authored combination;
- editorial: ``TAKEAWAY_ROLES`` records, per situation, what new information
  the takeaway adds. It is pinned to the exact text, so any copy change fails
  until someone re-reads the pair and updates the record. Phrase checks alone
  cannot prove two sentences carry different ideas (Codex, second review).
"""

import re
from collections.abc import Iterator
from dataclasses import replace
from itertools import pairwise

import pytest

from app.domains.content.copy_approval import approved_copy, approved_ids
from app.domains.readings.daily_personalization import (
    CAPACITY_AT_WORK_MEANING,
    PAIR_RULES,
    PLACEMENT_MEANINGS,
    REPAIR_REPLY_MEANING,
)
from app.domains.readings.daily_psychology import (
    DAILY_ISSUES,
    NO_PERSONAL_MEANING,
    DailyIssuePattern,
)
from app.domains.readings.takeaway_variants import ROAST_TAKEAWAY_PREFIX, TAKEAWAY_PREFIX

_ISSUES = {issue.key: issue for issue in DAILY_ISSUES}

# situation -> (exact takeaway, role, what it adds beyond the tendency)
TAKEAWAY_ROLES: dict[str, tuple[str, str, str]] = {
    "missing-context": (
        "Tin nhắn ngắn không có nghĩa là người kia đang khó chịu với bạn.",
        "reframe",
        "another explanation for a short reply than annoyance",
    ),
    "too-many-open-loops": (
        "Mỗi lần chuyển việc, bạn mất thêm thời gian để nhớ lại mình đang làm tới đâu.",
        "consequence",
        "the switching cost of starting new tasks",
    ),
    "changed-plan": (
        "Một lịch hẹn bị đổi thường kéo theo cả ngày của bạn, không chỉ một buổi gặp.",
        "consequence",
        "a moved appointment ripples through the whole day",
    ),
    "comparison-loop": (
        "Thứ người khác đăng lên thường là khoảnh khắc đẹp nhất, không phải cả quá trình.",
        "reframe",
        "posts show highlights, not the process being compared",
    ),
    "automatic-caretaking": (
        "Giúp quá sức thường khiến việc của chính bạn bị dồn lại sau.",
        "consequence",
        "your own work piles up, not just 'capacity is limited'",
    ),
    "decision-fatigue": (
        "Khó chọn lúc mệt không có nghĩa là bạn thiếu quyết đoán.",
        "reframe",
        "difficulty comes from tiredness, not a personality flaw",
    ),
    "perfect-before-start": (
        "Người đọc cần một bản nháp, không cần một bản hoàn hảo.",
        "reframe",
        "what the reader actually needs to give feedback",
    ),
    "group-pressure": (
        "Chỗ chưa hiểu hôm nay thường quay lại thành việc phải làm lại sau.",
        "consequence",
        "unclear parts come back as rework",
    ),
    "avoid-small-conflict": (
        "Một câu đồng ý cho xong dễ làm người kia hiểu sai điều bạn muốn.",
        "consequence",
        "the other person misreads what you want",
    ),
    "defend-old-choice": (
        "Đã tốn nhiều công sức không phải lý do để giữ một cách chưa ổn.",
        "reframe",
        "effort already spent is not evidence the method works",
    ),
    "capacity-before-agreement": (
        "Nhận thêm khi lịch đã kín thường khiến việc nào cũng bị làm vội.",
        "consequence",
        "every task gets rushed, not just 'time is limited'",
    ),
    "quick-reply": (
        "Câu bật ra đầu tiên chưa chắc là điều bạn thật sự muốn nói.",
        "reframe",
        "the first reaction differs from what you mean",
    ),
    "repair-reply": (
        "Lỡ nói gắt một câu không có nghĩa là cả cuộc trò chuyện đã hỏng.",
        "reframe",
        "one harsh line does not ruin the conversation",
    ),
    "specific-feedback": (
        "Người đọc thường góp ý theo điều họ thấy, không theo điều bạn đang lo.",
        "reframe",
        "why a vague request gets feedback on the wrong part",
    ),
    "name-the-need": (
        "Lời than mệt thường chỉ nhận lại lời an ủi, chưa phải sự giúp đỡ.",
        "consequence",
        "saying you are tired brings comfort, not concrete help",
    ),
}
# Words that tell the reader what to do belong to the action only.
# "nên" also means "so" and "thử thêm việc" describes a habit, so those two
# count only when they open the sentence or follow "bạn".
_ADVICE = re.compile(
    r"\b(?:có thể|hãy|đừng|cứ việc)\b|(?:^|\bbạn\s+)(?:nên|thử)\b",
    re.IGNORECASE,
)
# The same rule for a sentence the copy registry serves in the explanation. "có thể" is advice
# only when the reader is told what they may do ("Bạn có thể nói ..."); said of a thing ("Giờ hẹn
# đổi một chút cũng có thể làm ...") it states a consequence, which is what a takeaway is for.
_ADVICE_REGISTRY = re.compile(
    r"\b(?:hãy|đừng|cứ việc)\b"
    r"|(?:^|[.!?]\s+)bạn\s+(?:có thể|nên|thử)\b"
    r"|(?:^|\bbạn\s+)(?:nên|thử)\b",
    re.IGNORECASE,
)
# A bare command has no "hãy", "đừng" or "bạn nên", so the pattern above cannot see it. Codex #1395
# (auto-1) found four Roast takeaways that still tell the reader what to do. Three shapes cover
# them, and each is tied to what the shape means:
#   - the sentence ends on the particle "đi" ("... rồi đi tiếp đi.");
#   - the sentence opens with a bare action verb and goes on to a clause "đâu cần ..." or
#     "không cần ..." (an order with permission attached: "Giữ phần dùng được, ..., đâu cần ...");
#   - a "phần X thì <verb>, phần Y thì <verb>" split, which hands out one order per part.
# A sentence that opens with a verb used as a subject ("Hỏi lại một câu thường nhanh hơn ...")
# has none of these and stays allowed. This is a net with holes, not a proof: the hold list in
# scripts/copy-batch-held.json is what stops a reviewed sentence from coming back.
_ACTION_VERBS = (
    "giữ|sửa|chọn|hỏi|nói|gửi|làm|tìm|đổi|bỏ|xem|nhắn|mở|ghi|đọc|chốt|đợi|nghỉ|bấm|từ chối|đồng ý|thử"
)
_BARE_COMMAND = re.compile(
    r"\bđi\s*[.!?]*$"
    rf"|^(?:{_ACTION_VERBS})\b[^.!?]*,\s*(?:đâu|không)\s+cần\b"
    rf"|\bthì\s+(?:{_ACTION_VERBS})\s*,[^.!?]*\bthì\s+(?:{_ACTION_VERBS})\b",
    re.IGNORECASE,
)


def _gives_command(text: str) -> bool:
    """True when any sentence of ``text`` matches the advice words or one of the bare-command shapes."""

    return any(
        _ADVICE_REGISTRY.search(sentence) or _BARE_COMMAND.search(sentence)
        for sentence in re.split(r"(?<=[.!?])\s+", text.strip())
    )


# Grammar and referents; sharing these is not repeating an idea.
_FUNCTION = frozenset(
    "bạn mình của và là không có nghĩa người kia khi thì đã đang một những các cho với "
    "để được rồi chưa vẫn dễ muốn cần nhưng dù mà nếu này đó thường chỉ cả hơn "
    "rất trong về theo".split()
)


def personal_meanings() -> Iterator[tuple[str, str]]:
    """Every authored (issue, tendency sentence) the renderer can pair."""
    yield from PLACEMENT_MEANINGS.items()
    for rule in PAIR_RULES:
        yield rule.tension_issue, rule.tension_meaning
        yield rule.cooperative_issue, rule.cooperative_meaning
        if rule.conjunction_meaning is not None:
            yield rule.conjunction_issue or rule.cooperative_issue, rule.conjunction_meaning
    yield "capacity-before-agreement", CAPACITY_AT_WORK_MEANING
    yield "repair-reply", REPAIR_REPLY_MEANING
    yield "capacity-before-agreement", NO_PERSONAL_MEANING


# Two-syllable words whose second syllable is also a word on its own. Kept whole, so
# "xác nhận lại" (confirm again) does not read as "nhận lại" (receive back).
_COMPOUNDS = frozenset({("xác", "nhận")})


def _words(text: str) -> list[str]:
    syllables = re.findall(r"[^\W\d_]+", text.casefold())
    words: list[str] = []
    for syllable in syllables:
        if words and (words[-1], syllable) in _COMPOUNDS:
            words[-1] = f"{words[-1]}_{syllable}"
        else:
            words.append(syllable)
    return words


def _phrases(text: str, issue: DailyIssuePattern) -> set[str]:
    words = _words(text)
    pairs = {f"{a} {b}" for a, b in pairwise(words) if a not in _FUNCTION and b not in _FUNCTION}
    # The situation's own topic ("tin nhắn", "bản nháp") may be named everywhere.
    return pairs - {anchor.casefold() for anchor in issue.scene_anchors}


def _actions(issue: DailyIssuePattern) -> tuple[str, ...]:
    return (*issue.advice, *issue.relationship_advice)


@pytest.mark.parametrize(("issue_key", "meaning"), list(personal_meanings()))
def test_tendency_sentence_gives_no_advice(issue_key: str, meaning: str) -> None:
    assert issue_key in _ISSUES
    assert meaning.startswith(("Bạn ", "Lá ")), meaning
    assert not _ADVICE.search(meaning), meaning


@pytest.mark.parametrize("issue", DAILY_ISSUES, ids=lambda issue: issue.key)
def test_takeaway_is_an_insight_not_the_action(issue: DailyIssuePattern) -> None:
    assert not _ADVICE.search(issue.takeaway), issue.takeaway
    for action in _actions(issue):
        shared = _phrases(issue.takeaway, issue) & _phrases(action, issue)
        assert not shared, (issue.key, issue.takeaway, action, shared)


def test_a_compound_word_is_not_read_as_its_last_syllable() -> None:
    """Through the contract test itself: "xác nhận lại" in an action does not repeat a takeaway
    that says "nhận lại", and a real "nhận lại" in the action still does (negative control)."""

    issue = _ISSUES["name-the-need"]
    assert "nhận lại" in issue.takeaway
    confirm = "Xác nhận lại việc cụ thể người kia nhận giúp để hai bên cùng rõ."
    test_takeaway_is_an_insight_not_the_action(replace(issue, advice=(confirm,)))

    repeat = "Nhận lại một lời hứa giúp cụ thể từ người kia."
    with pytest.raises(AssertionError):
        test_takeaway_is_an_insight_not_the_action(replace(issue, advice=(repeat,)))


@pytest.mark.parametrize(("issue_key", "meaning"), list(personal_meanings()))
def test_two_thesis_sentences_do_not_restate_each_other(issue_key: str, meaning: str) -> None:
    issue = _ISSUES[issue_key]
    shared = _phrases(meaning, issue) & _phrases(issue.takeaway, issue)
    assert not shared, (issue_key, meaning, issue.takeaway, shared)


def test_moon_mars_separating_repair_reply_regression() -> None:
    """The exact case Codex reproduced: tendency, takeaway and action all said 'nói lại'."""
    issue = _ISSUES["repair-reply"]
    thesis = f"{REPAIR_REPLY_MEANING} {issue.takeaway}"
    assert "nói lại" not in thesis
    assert all("nói lại" not in sentence for sentence in (REPAIR_REPLY_MEANING, issue.takeaway))


def test_detectors_catch_the_reviewed_failure() -> None:
    """Guard the guard: the v7 draft Codex rejected must fail these checks."""
    issue = _ISSUES["repair-reply"]
    old_tendency = "Bạn dễ thấy mình vừa trả lời hơi nhanh, và vẫn kịp nói lại cho rõ."
    old_takeaway = "Bạn có thể nói lại cho rõ ý mà không cần đoán người kia đang nghĩ gì."
    assert _ADVICE.search(old_takeaway)
    assert "nói lại" in _phrases(old_tendency, issue) & _phrases(old_takeaway, issue)
    assert not _ADVICE.search("Bạn muốn làm tốt, nên dễ tự chê.")


def test_every_takeaway_has_a_reviewed_information_role() -> None:
    assert set(TAKEAWAY_ROLES) == set(_ISSUES)
    for key, (text, role, adds) in TAKEAWAY_ROLES.items():
        # Changing a takeaway means re-reading it against its tendencies here.
        assert _ISSUES[key].takeaway == text, (key, "re-review TAKEAWAY_ROLES")
        assert role in {"consequence", "reframe"}, key
        assert adds, key


def approved_registry_takeaways() -> list[tuple[str, str]]:
    """Every takeaway sentence the registry can serve in the explanation today, direct and Roast
    (``takeaway_variants.served_takeaway`` puts it into ``thesis``)."""

    return [
        (entry_id, text)
        for prefix in (TAKEAWAY_PREFIX, ROAST_TAKEAWAY_PREFIX)
        for entry_id in approved_ids(prefix)
        if (text := approved_copy(entry_id)) is not None
    ]


@pytest.mark.parametrize(("entry_id", "text"), approved_registry_takeaways())
def test_approved_registry_takeaway_gives_no_advice(entry_id: str, text: str) -> None:
    """Codex review of #1392: the contract (v7) puts instructions in ``micro_action`` only. A
    registry takeaway reaches the reader inside the explanation, next to a separate action, so
    an approved one that tells the reader what to do gives them two instructions."""

    assert not _gives_command(text), (entry_id, text)


def test_registry_advice_detector_catches_the_reviewed_sentences_and_spares_consequences() -> None:
    """Guard the guard: the sentences Codex rejected in #1392 fail; a consequence with "có thể" in
    it, which Codex approved, does not."""

    for advice in (
        "Chốt giờ mới xong rồi hãy xếp lại các việc khác trong ngày.",
        'Bạn có thể nói "để mình xem lại" trước khi nhận giúp.',
        "Bạn có thể sửa sau khi nghe góp ý, không cần sửa hết trước khi gửi.",
        "Bạn có thể đồng ý phần mình hiểu và hỏi thêm về phần chưa hiểu.",
        'Bạn có thể nói "để mình nghĩ đã" thay vì đồng ý ngay.',
        "Bạn có thể giữ phần còn dùng được của cách cũ và đổi phần chưa ổn.",
        "Bạn có thể sửa một câu nói mà không cần giải thích hết mọi chuyện.",
    ):
        assert _gives_command(advice), advice
    for consequence in (
        "Giờ hẹn đổi một chút cũng có thể làm các việc khác trong ngày phải dời theo.",
        "Một câu hỏi từ bạn có thể giúp cả nhóm hiểu cùng một điều.",
        "Hỏi lại một câu thường nhanh hơn đoán nhiều lần.",
    ):
        assert not _gives_command(consequence), consequence


def test_bare_command_detector_catches_the_four_sentences_codex_found_in_1395() -> None:
    """Codex #1395 auto-1: these four were approved, told the reader what to do, and passed the
    word-based check. They fail here; consequence sentences with the same openings pass."""

    for command in (
        "Tìm lựa chọn hoàn hảo thì hơi lâu, chọn cái đủ ổn rồi đi tiếp đi.",
        "Sửa sau khi nghe góp ý cũng được, đâu cần sửa hết rồi mới dám gửi.",
        "Phần hiểu thì đồng ý, phần chưa hiểu thì hỏi, không cần gật hết cho trọn gói.",
        "Giữ phần dùng được, đổi phần chưa ổn, đâu cần bỏ hết hay giữ hết.",
    ):
        assert _gives_command(command), command
    for consequence in (
        "Hỏi lại một câu thường nhanh hơn đoán nhiều lần.",
        "Hỏi đúng chỗ bạn lo thì người đọc mới góp ý đúng chỗ đó.",
        "Bản nháp đầu chỉ cần cho người ta biết bạn định làm gì, không cần lên bìa tạp chí.",
        "Câu \"để mình nghĩ đã\" có sẵn đó, đâu bắt buộc phải gật ngay.",
        "Đổi cách làm đâu có làm công sức trước đó biến mất.",
        "Cuộc trò chuyện đi tiếp được khi bạn nói lại cho rõ.",
    ):
        assert not _gives_command(consequence), consequence
