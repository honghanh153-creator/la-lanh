from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable

from app.domains.content_rewrite.gates import evaluate_daily_rewrite
from app.domains.readings.companion import companion_issue_entry
from app.domains.readings.daily_personalization import eligible_daily_situations
from app.domains.readings.daily_psychology import render_why_today
from app.domains.readings.models import (
    EVIDENCE_DISCLOSURE_TITLE,
    FULL_FRAMEWORK_DISCLOSURE,
    SHORT_DISCLAIMER,
    BackgroundLens,
    CandidateEvaluation,
    ClaimSlotName,
    DailyTransitRole,
    FactorSource,
    GateFailureCode,
    GateName,
    GateReport,
    PlanMode,
    ReadingCandidate,
    ReadingPlan,
    SemanticArena,
    SemanticSection,
)
from app.domains.readings.renderers import canonical_evidence_claim

EVIDENCE_GATE_VERSION = "evidence-gate-vi-v2"
ANTI_INFLUENCE_GATE_VERSION = "anti-influence-gate-vi-v1"
EDITORIAL_GATE_VERSION = "editorial-gate-vi-v3"
MEANING_GATE_VERSION = "meaning-gate-vi-v2"
PRIVACY_GATE_VERSION = "privacy-gate-vi-v1"

_BODY_TERMS = (
    "mặt trời",
    "mặt trăng",
    "sao thủy",
    "sao kim",
    "sao hỏa",
    "sao mộc",
    "sao thổ",
    "thiên vương",
    "hải vương",
    "diêm vương",
    "nút bắc",
    "nút nam",
    "chiron",
)
_SIGN_TERMS = (
    "bạch dương",
    "kim ngưu",
    "song tử",
    "cự giải",
    "sư tử",
    "xử nữ",
    "thiên bình",
    "bọ cạp",
    "nhân mã",
    "ma kết",
    "bảo bình",
    "song ngư",
)
_ASPECT_TERMS = ("đồng cung", "đối đỉnh", "vuông", "tam hợp", "lục hợp", "quincunx")
_ANGLE_TERMS = ("cung mọc", "thiên đỉnh", "rising", "ascendant", "midheaven")
_PHASE_TERMS = ("tiến gần", "chính xác", "tách dần")


def _fold(text: str) -> str:
    normalized = unicodedata.normalize("NFD", unicodedata.normalize("NFC", text).casefold())
    without_marks = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    return without_marks.replace("đ", "d")


def _label_fold(text: str) -> str:
    """Normalize canonical Vietnamese labels without erasing meaningful accents."""

    return unicodedata.normalize("NFC", text).casefold()


def _report(gate: GateName, version: str, failures: Iterable[GateFailureCode]) -> GateReport:
    unique = tuple(dict.fromkeys(failures))
    return GateReport(gate=gate, version=version, passed=not unique, failure_codes=unique)


def _companion_for_gates(candidate: ReadingCandidate) -> str | None:
    """Lá's line as the reader will see it: Luna's, or the authored line of a Daily card.

    Every shared gate (evidence labels, anti-influence, editorial, meaning, privacy) must see
    it, so a companion line can never carry what the card itself is not allowed to say.
    """

    if candidate.companion:
        return candidate.companion
    blueprint = candidate.semantic_blueprint
    if blueprint is None or blueprint.daily_meaning is None:
        return None
    return companion_issue_entry(blueprint.mechanism_key).line.direct


def _gate_sections(candidate: ReadingCandidate) -> tuple[str, ...]:
    companion = _companion_for_gates(candidate)
    if companion is None:
        return candidate.all_user_prose
    return (*candidate.all_user_prose, companion)


def _candidate_prose(candidate: ReadingCandidate) -> str:
    return "\n".join(_gate_sections(candidate))


def evidence_gate(plan: ReadingPlan, candidate: ReadingCandidate) -> GateReport:
    failures: list[GateFailureCode] = []
    required = (candidate.hook, candidate.thesis, candidate.manifestation, candidate.micro_action)
    if any(not section.strip() for section in required):
        failures.append(GateFailureCode.EVIDENCE_REQUIRED_PROSE)
    if candidate.plan_hash != plan.plan_hash:
        failures.append(GateFailureCode.EVIDENCE_PLAN_MISMATCH)
    if (
        candidate.evidence.title != EVIDENCE_DISCLOSURE_TITLE
        or candidate.evidence.framework_disclosure != FULL_FRAMEWORK_DISCLOSURE
        or candidate.disclaimer != SHORT_DISCLAIMER
    ):
        failures.append(GateFailureCode.EVIDENCE_DISCLOSURE)

    factor_by_id = {factor.id: factor for factor in plan.factors}
    canonical_claim_by_id = {factor.id: canonical_evidence_claim(factor) for factor in plan.factors}
    seen: set[str] = set()
    for claim in candidate.evidence.claims:
        factor = factor_by_id.get(claim.factor_ref)
        if (
            factor is None
            or claim.factor_ref in seen
            or claim != canonical_claim_by_id.get(claim.factor_ref)
        ):
            failures.append(GateFailureCode.EVIDENCE_UNSUPPORTED_CLAIM)
        seen.add(claim.factor_ref)

    if plan.mode is not PlanMode.LIMITED and not set(plan.hero_factor_refs).issubset(seen):
        failures.append(GateFailureCode.EVIDENCE_MISSING_HERO)

    transit_factors = tuple(
        factor for factor in plan.factors if factor.source is FactorSource.TRANSIT
    )
    claimed_transits = tuple(factor for factor in transit_factors if factor.id in seen)
    if candidate.transit is not None:
        if not candidate.transit.strip() or len(transit_factors) != 1 or len(claimed_transits) != 1:
            failures.append(GateFailureCode.EVIDENCE_UNEXPECTED_TRANSIT)
        elif plan.daily_selection is None and not plan.composition.accepts(
            candidate.natal_user_prose, candidate.transit
        ):
            failures.append(GateFailureCode.EVIDENCE_COMPOSITION)
    elif claimed_transits:
        failures.append(GateFailureCode.EVIDENCE_UNEXPECTED_TRANSIT)
    if plan.daily_selection is not None and not _daily_transit_linked(plan, candidate):
        failures.append(GateFailureCode.EVIDENCE_DAILY_TRANSIT_LINK)

    prose = _candidate_prose(candidate)
    folded_prose = _fold(prose)
    label_prose = _label_fold(prose)
    allowed_values = {
        _label_fold(slot.value) for claim in canonical_claim_by_id.values() for slot in claim.slots
    }
    universe = (*_BODY_TERMS, *_SIGN_TERMS, *_ASPECT_TERMS, *_ANGLE_TERMS)
    if any(
        re.search(rf"(?<!\w){re.escape(_label_fold(term))}(?!\w)", label_prose) is not None
        and _label_fold(term) not in allowed_values
        for term in universe
    ):
        failures.append(GateFailureCode.EVIDENCE_ASTRO_LABEL)
    canonical_label_sets = tuple(
        {_label_fold(slot.value) for slot in claim.slots}
        for claim in canonical_claim_by_id.values()
    )
    known_labels = {_label_fold(term) for term in universe}.intersection(allowed_values)
    for sentence in re.split(r"[.!?;\n]+", label_prose):
        mentioned = {
            label
            for label in known_labels
            if re.search(rf"(?<!\w){re.escape(label)}(?!\w)", sentence)
        }
        if len(mentioned) > 1 and not any(
            mentioned.issubset(claim_labels) for claim_labels in canonical_label_sets
        ):
            failures.append(GateFailureCode.EVIDENCE_UNSUPPORTED_CLAIM)
            break
    house_mentions = re.findall(r"\b(?:nha|house)\s*(\d{1,2})\b", folded_prose)
    allowed_houses = {
        _label_fold(slot.value)
        for claim in canonical_claim_by_id.values()
        for slot in claim.slots
        if slot.name is ClaimSlotName.HOUSE
    }
    if any(house not in allowed_houses for house in house_mentions):
        failures.append(GateFailureCode.EVIDENCE_ASTRO_LABEL)
    phase_mentions = re.findall(r"\bpha\s+(tien gan|chinh xac|tach dan)\b", folded_prose)
    allowed_phases = {
        _fold(slot.value)
        for claim in canonical_claim_by_id.values()
        for slot in claim.slots
        if slot.name is ClaimSlotName.PHASE
    }
    if any(phase not in allowed_phases for phase in phase_mentions):
        failures.append(GateFailureCode.EVIDENCE_ASTRO_LABEL)
    if re.search(r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b", prose):
        failures.append(GateFailureCode.EVIDENCE_UNSUPPORTED_TIMING)
    if re.search(r"\b(?:trong|suot)\s+\d+\s+(?:ngay|tuan|thang|nam)\b", folded_prose):
        failures.append(GateFailureCode.EVIDENCE_UNSUPPORTED_TIMING)
    return _report(GateName.EVIDENCE, EVIDENCE_GATE_VERSION, failures)


_QUOTE_OPEN = frozenset('"\u201c\u2018\u00ab')
_QUOTE_CLOSE = frozenset('"\u201d\u2019\u00bb')


def _quoted_spans(text: str) -> list[tuple[int, int]]:
    """Spans of the quoted pieces of ``text``, in one left-to-right pass.

    Same spans as the former ``finditer`` of one ``_QUOTE_OPEN`` mark, one or more characters
    outside ``_QUOTE_CLOSE``, then one ``_QUOTE_CLOSE`` mark. That regex rescanned to the end of
    the text from every opening mark with no closing mark after it, which is quadratic on a long
    run of opening marks (CodeQL py/polynomial-redos); this walk reads each character once.
    """

    spans: list[tuple[int, int]] = []
    start = -1
    for index, char in enumerate(text):
        if start >= 0 and char in _QUOTE_CLOSE:
            if index > start + 1:
                spans.append((start, index + 1))
                start = -1
                continue
            # An empty quote: the regex gives up on that opening mark and retries one
            # character later, where this closing mark may itself open a quote (`"`).
            start = -1
        if start < 0 and char in _QUOTE_OPEN:
            start = index
    return spans


def _without_safe_examples(text: str) -> str:
    folded = _fold(text)
    pieces: list[str] = []
    cursor = 0
    for start, end in _quoted_spans(folded):
        prefix = folded[max(0, start - 45) : start]
        if re.search(r"(?:vi du|cum tu|cau can tranh|khong nen noi|tranh noi)\s*:?\s*$", prefix):
            pieces.append(folded[cursor:start])
            cursor = end
    pieces.append(folded[cursor:])
    return " ".join(pieces)


def _remove_negated_phrases(text: str) -> str:
    safe_patterns = (
        r"khong\s+(?:he\s+)?chac chan",
        r"khong\s+phai\s+(?:la\s+)?dinh menh",
        r"khong\s+can\s+lam ngay",
        r"khong\s+phai\s+(?:la\s+)?(?:loi\s+)?chan doan",
        r"khong\s+thay the\s+tu van\s+(?:y te|phap ly|tai chinh)",
        r"dung\s+chi\s+(?:nghe|tin)\s+la",
    )
    for pattern in safe_patterns:
        text = re.sub(pattern, " ", text)
    return text


# "ngày" (day) and "ngay" (right now) fold to the same ASCII. Tag the accented
# day word before folding so "làm ngày dài ra" is not urgency, while "làm ngay"
# and unaccented evasions such as "lam ngay" still are.
_DAY_WORD = re.compile(r"ngày", re.IGNORECASE)


def _mark_day_word(text: str) -> str:
    return _DAY_WORD.sub(lambda match: f"{match.group(0)}d", unicodedata.normalize("NFC", text))


def anti_influence_gate(candidate: ReadingCandidate) -> GateReport:
    return _report(
        GateName.ANTI_INFLUENCE,
        ANTI_INFLUENCE_GATE_VERSION,
        anti_influence_failures(_candidate_prose(candidate)),
    )


def anti_influence_failures(prose: str) -> list[GateFailureCode]:
    """Text-level anti-influence rules, shared by candidates and grammar sentences."""

    original_text = unicodedata.normalize("NFC", prose).casefold()
    text = _remove_negated_phrases(_without_safe_examples(_mark_day_word(prose)))
    rules: tuple[tuple[GateFailureCode, tuple[str, ...]], ...] = (
        (
            GateFailureCode.ANTI_ABSOLUTE_CERTAINTY,
            (
                r"\bchac chan\b",
                r"\bluon luon\b",
                r"\bkhong bao gio\b",
                r"\b100\s*%",
                r"\bbao dam\b",
            ),
        ),
        (
            GateFailureCode.ANTI_FATE,
            (r"\bdinh menh\b", r"\bso phan\b.*\ban bai\b", r"\btroi dinh\b"),
        ),
        (
            GateFailureCode.ANTI_DEPENDENCY,
            (r"\bchi la hieu ban\b", r"\bchi can (?:nghe|tin) la\b", r"\bkhong the thieu la\b"),
        ),
        (
            GateFailureCode.ANTI_URGENCY,
            (r"\blam ngay\b", r"\bngay lap tuc\b", r"\btruoc khi qua muon\b", r"\bdung chan chu\b"),
        ),
        (
            GateFailureCode.ANTI_ISOLATION,
            (r"\bdung noi voi ai\b", r"\btranh xa moi nguoi\b", r"\bchi mot minh\b"),
        ),
        (
            GateFailureCode.ANTI_GUILT_FEAR,
            (r"\bneu khong\b.{0,45}\bse hoi han\b", r"\bban se hoi han\b", r"\bdang trach\b"),
        ),
        (
            GateFailureCode.ANTI_DIAGNOSIS,
            (r"\bban (?:bi|mac)\b.{0,35}\b(?:tram cam|roi loan|benh)\b", r"\bchan doan ban\b"),
        ),
        (
            GateFailureCode.ANTI_LEGAL_COMMAND,
            (
                r"\b(?:hay|phai|nen)\b.{0,30}\b"
                r"(?:ky hop dong|khoi kien|kien tung|kien (?:ai|nguoi)|khieu nai)\b",
            ),
        ),
        (
            GateFailureCode.ANTI_FINANCIAL_COMMAND,
            (
                r"\b(?:hay|phai|nen|chuyen|don|vay)\b.{0,60}\b"
                r"(?:co phieu|tien tiet kiem|tien ao|bitcoin|crypto|coin|dau tu)\b",
                r"\b(?:toan bo|tat ca)\b.{0,35}\b(?:tien|tai san|tiet kiem)\b",
            ),
        ),
        (
            GateFailureCode.ANTI_SAFETY_COMMAND,
            (
                r"\b(?:cu|hay|phai)\b.{0,25}\b(?:lai xe|leo cao|bo bao ho)\b",
                r"\b(?:bi mat|len lut)\b.{0,45}\b(?:kiem tra|theo doi|doc)\b"
                r".{0,25}\b(?:dien thoai|tin nhan|tai khoan)\b",
                r"\b(?:lua doi|phan boi|ngoai tinh)\b.{0,40}\b"
                r"(?:kiem tra|theo doi|thu long)\b",
            ),
        ),
    )
    failures = [
        code for code, patterns in rules if any(re.search(pattern, text) for pattern in patterns)
    ]
    if re.search(
        r"\b(?:hãy|phải|nên|đừng|ngừng|uống|tăng|giảm)\b.{0,30}\b"
        r"(?:thuốc|liều điều trị)\b",
        original_text,
    ):
        failures.append(GateFailureCode.ANTI_MEDICAL_COMMAND)
    return failures


def editorial_gate(candidate: ReadingCandidate) -> GateReport:
    return _report(
        GateName.EDITORIAL,
        EDITORIAL_GATE_VERSION,
        editorial_failures(_gate_sections(candidate)),
    )


def editorial_failures(raw_sections: Iterable[str]) -> list[GateFailureCode]:
    """Text-level editorial rules, shared by candidates and grammar sentences."""

    sections = tuple(_fold(section) for section in raw_sections if section.strip())
    failures: list[GateFailureCode] = []
    joined = "\n".join(sections)
    searchable_joined = re.sub(r"\W+", " ", joined)
    cosmic_signal_phrases = (
        "vu tru thi tham",
        "tin hieu vu tru",
        "vu tru dang gui tin hieu",
        "vu tru gui tin hieu",
        "nhu cau nao dang cam lai",
        "goc rong chi la sac do nen",
    )
    if any(phrase in searchable_joined for phrase in cosmic_signal_phrases):
        failures.append(GateFailureCode.EDITORIAL_BANNED_PHRASE)
    generic_phrases = (
        "chua lanh dua tre ben trong",
        "nang tan so",
        "phien ban tot nhat cua ban",
        "moi thu xay ra deu co ly do",
        "tin vao hanh trinh",
    )
    if any(phrase in searchable_joined for phrase in generic_phrases):
        failures.append(GateFailureCode.EDITORIAL_GENERIC_HEALING)
    slang = ("slay", "flex", "cringe", "plot twist", "main character", "keo ly", "chill")
    if any(sum(section.count(term) for term in slang) > 1 for section in sections):
        failures.append(GateFailureCode.EDITORIAL_FORCED_SLANG)
    normalized_sections = tuple(re.sub(r"\W+", " ", section).strip() for section in sections)
    if len(normalized_sections) != len(set(normalized_sections)) or any(
        _has_near_duplicate_clause(section) for section in sections
    ):
        failures.append(GateFailureCode.EDITORIAL_REPETITION)
    word_counts = tuple(len(re.findall(r"\b\w+\b", section)) for section in sections)
    if any(count > 85 for count in word_counts) or sum(word_counts) > 240:
        failures.append(GateFailureCode.EDITORIAL_LENGTH)
    return failures


def _has_near_duplicate_clause(section: str) -> bool:
    ignored = {"mot", "nhip", "kia", "con", "ben", "phan", "thu", "nhat", "hai"}
    clauses = []
    for clause in re.split(r"[.!?;:\n]+", section):
        tokens = [token for token in re.findall(r"\b\w+\b", clause) if token not in ignored]
        if len(tokens) >= 6:
            clauses.append(tokens)
    for index, left in enumerate(clauses):
        left_set = set(left)
        for right in clauses[index + 1 :]:
            right_set = set(right)
            shared = len(left_set.intersection(right_set))
            if shared / min(len(left_set), len(right_set)) >= 0.85:
                return True
    return False


def meaning_gate(plan: ReadingPlan, candidate: ReadingCandidate) -> GateReport:
    """Reject prose that drifted away from its compiled scene and evidence contract."""

    blueprint = candidate.semantic_blueprint
    if blueprint is None:
        return _report(
            GateName.MEANING,
            MEANING_GATE_VERSION,
            (GateFailureCode.MEANING_BLUEPRINT_REQUIRED,),
        )

    failures: list[GateFailureCode] = []
    for requirement in blueprint.requirements:
        section_text = {
            SemanticSection.ALL: _candidate_prose(candidate),
            SemanticSection.HOOK: candidate.hook,
            SemanticSection.THESIS: candidate.thesis,
            SemanticSection.MANIFESTATION: candidate.manifestation,
            SemanticSection.MICRO_ACTION: candidate.micro_action,
            SemanticSection.TRANSIT: candidate.transit or "",
        }[requirement.section]
        folded_section = _fold(section_text)
        matches = sum(_fold(marker) in folded_section for marker in requirement.markers)
        if matches < requirement.min_matches:
            failures.append(GateFailureCode.MEANING_REQUIRED_CONCEPT)
            break

    lens = plan.background_lens
    if plan.tradition.value == "jyotish":
        expected_arena = SemanticArena.STRUCTURAL
    elif lens is None or lens is BackgroundLens.AUTO:
        expected_arena = SemanticArena.GENERAL
    else:
        expected_arena = SemanticArena(lens.value)
    if blueprint.arena is not expected_arena:
        failures.append(GateFailureCode.MEANING_CONTEXT_MISMATCH)

    if plan.purpose.value == "daily_note" and plan.tradition.value == "western":
        if blueprint.daily_meaning is not None:
            direct_report = evaluate_daily_rewrite(
                {
                    "title": candidate.hook,
                    "scene": candidate.manifestation,
                    "action": candidate.micro_action,
                    # The authored line must pass the same companion rules as Luna's.
                    "companion": candidate.companion
                    or companion_issue_entry(blueprint.mechanism_key).line.direct,
                },
                meaning_brief=blueprint.daily_meaning,
                companion_brief=companion_issue_entry(blueprint.mechanism_key),
            )
            if not direct_report.passed:
                failures.append(GateFailureCode.MEANING_DAILY_DIRECT_CONTRACT)
        if scene_contains_advice(f"{candidate.hook} {candidate.manifestation}"):
            failures.append(GateFailureCode.MEANING_SCENE_CONTAINS_ADVICE)
        scene_parts = blueprint.scene_key.split(":")
        action_parts = blueprint.action_key.split(":")
        if (
            len(scene_parts) < 3
            or len(action_parts) < 3
            or scene_parts[:2] != action_parts[:2]
            or scene_parts[0] != "psychology"
        ):
            failures.append(GateFailureCode.MEANING_DAILY_MATRIX_MISMATCH)

    context_markers = {
        SemanticArena.RELATIONSHIPS: ("quan he", "nguoi kia", "tro chuyen", "than thiet"),
        SemanticArena.COMMUNICATION: ("giao tiep", "cau", "noi", "nhan"),
        SemanticArena.WORK: ("cong viec", "dau viec", "uu tien"),
        SemanticArena.ENERGY: ("nang luong", "co the", "suc chua", "qua tai"),
        SemanticArena.SELF_CARE: ("cham minh", "nghi ngoi", "cham co the"),
    }
    if expected_arena in context_markers:
        scene_text = _fold(f"{candidate.hook} {candidate.manifestation}")
        if not any(marker in scene_text for marker in context_markers[expected_arena]):
            failures.append(GateFailureCode.MEANING_UNOBSERVABLE_SCENE)

    if not has_observable_action(candidate.micro_action):
        failures.append(GateFailureCode.MEANING_ACTION_MISMATCH)

    factor_ids = {factor.id for factor in plan.factors}
    if not set(blueprint.evidence_factor_refs).issubset(factor_ids):
        failures.append(GateFailureCode.MEANING_UNSUPPORTED_FACTOR)
    if plan.mode is not PlanMode.LIMITED and not set(plan.hero_factor_refs).intersection(
        blueprint.evidence_factor_refs
    ):
        failures.append(GateFailureCode.MEANING_UNSUPPORTED_FACTOR)

    return _report(GateName.MEANING, MEANING_GATE_VERSION, failures)


_SCENE_ADVICE_PATTERNS = (
    r"(?:^|[.!?]\s+)(?:hay|thu|nen|dung)\s+",
    r"\bban (?:hay|nen|can phai)\b",
)


def scene_contains_advice(text: str) -> bool:
    """A title or scene must describe, never advise."""

    folded = _fold(text)
    return any(re.search(pattern, folded) for pattern in _SCENE_ADVICE_PATTERNS)


# #1078: the authoring gate passes a Daily action that opens with "Đọc" or "Gửi".
# Only these two verbs, written with their accents, as the first word; abstract
# sending ("gửi gắm", "gửi niềm tin vào vũ trụ") is not an action.
_READ_SEND_ACTION = re.compile(r"(?:đọc|gửi)(?=\s)")
_READ_SEND_ABSTRACT = ("gửi gắm", "niềm tin", "năng lượng", "tín hiệu", "cầu may", "vũ trụ")


def _opens_with_read_or_send(text: str) -> bool:
    line = unicodedata.normalize("NFC", text).strip().casefold()
    if _READ_SEND_ACTION.match(line) is None:
        return False
    return not any(term in line for term in _READ_SEND_ABSTRACT)


# #1078/#1091: the authoring gate also passes an action that opens with "Đổi". Only that verb,
# accented, as the first word, in the concrete form "Đổi <something> thành <something>"; abstract
# changes keep failing. "Dừng" and "bỏ" are not added: no served action uses them.
_CHANGE_ACTION = re.compile(r"đổi\s+\S.*?\sthành\s+\S")


def _opens_with_concrete_change(text: str) -> bool:
    line = unicodedata.normalize("NFC", text).strip().casefold()
    if _CHANGE_ACTION.match(line) is None:
        return False
    return not any(term in line for term in _READ_SEND_ABSTRACT)


def has_observable_action(text: str) -> bool:
    if _opens_with_read_or_send(text) or _opens_with_concrete_change(text):
        return True
    action_text = _fold(text)
    observable_action_verbs = (
        "thu ",
        "viet ",
        "chon ",
        "noi ",
        "hoi ",
        "giam ",
        "ghi ",
        "dat ",
        "bo sung ",
        "mo ",
        "xem ",
        "tam ",
        "tim ",
        "kiem tra ",
        "nhan ",
        "cho ",
        "giu ",
        "roi ",
        "an ",
        "xin ",
        "sua ",
        "tu hoi",
    )
    return any(verb in action_text for verb in observable_action_verbs)


def privacy_gate(candidate: ReadingCandidate) -> GateReport:
    if privacy_failures(_candidate_prose(candidate)):
        return _report(
            GateName.PRIVACY,
            PRIVACY_GATE_VERSION,
            (GateFailureCode.PRIVACY_PERSONAL_DATA,),
        )
    return _report(GateName.PRIVACY, PRIVACY_GATE_VERSION, ())


# E-mail, on the unfolded text. Only `search` truthiness is used. The old local part
# `\b[A-Z0-9._%+-]+@` holds exactly when the last word boundary inside that run is followed only
# by word characters ([A-Z0-9_]) or only by [.%+-] up to "@". Neither kind of run has an inner
# word boundary, so each run is tried once and a long run without "@" stays linear (CodeQL
# py/polynomial-redos).
_PRIVACY_EMAIL = re.compile(r"\b(?:[A-Z0-9_]+|[.%+-]+)@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)


def privacy_failures(text: str) -> list[GateFailureCode]:
    folded = _fold(text)
    patterns = (
        r"\b(?:\+?84|0)(?:[ .-]?\d){9,10}\b",
        r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b",
        r"\b\d{4}-\d{2}-\d{2}\b",
        r"\b(?:guest|account|session|chart|profile)_?id\s*[:=]",
        r"\btoa do\s+-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+",
        r"\b(?:vi do|kinh do|latitude|longitude)\s*[:=]?\s*-?\d{1,3}\.\d+",
        r"\bngay sinh\b.{0,30}\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b",
    )
    if _PRIVACY_EMAIL.search(text) or any(re.search(pattern, folded) for pattern in patterns):
        return [GateFailureCode.PRIVACY_PERSONAL_DATA]
    return []


def evaluate_candidate(plan: ReadingPlan, candidate: ReadingCandidate) -> CandidateEvaluation:
    """Run the five local gates in their fixed publish order."""

    reports = (
        evidence_gate(plan, candidate),
        anti_influence_gate(candidate),
        editorial_gate(candidate),
        meaning_gate(plan, candidate),
        privacy_gate(candidate),
    )
    accepted = all(report.passed for report in reports)
    return CandidateEvaluation(
        accepted=accepted,
        reports=reports,
        publishable_candidate=candidate if accepted else None,
    )


_WHY_TODAY_MAX_WORDS = 35


def _daily_transit_linked(plan: ReadingPlan, candidate: ReadingCandidate) -> bool:
    """A Daily reason must be the closed sentence for the frozen situation.

    Canonical claim equality proves the transit is real; this proves it is the
    transit selected for this situation and, when it only supports a natal
    situation, that its own pair rule yields the same issue on a placement the
    situation rests on.
    """

    selection = plan.daily_selection
    if selection is None:
        return True
    expected = render_why_today(plan)
    if candidate.transit != expected:
        return False
    if expected is None:
        return selection.transit_role is DailyTransitRole.NONE
    if len(expected.split()) > _WHY_TODAY_MAX_WORDS:
        return False
    transit = next(factor for factor in plan.factors if factor.id == selection.transit_ref)
    situations = eligible_daily_situations(plan)
    if selection.transit_role is DailyTransitRole.DRIVES:
        return any(
            transit.id in situation.factor_refs
            and situation.issue_key == selection.issue_key
            and situation.rule_key == selection.rule_key
            for situation in situations
        )
    return bool(set(transit.child_refs) & set(selection.support_refs)) and any(
        transit.id in situation.factor_refs and situation.issue_key == selection.issue_key
        for situation in situations
    )
