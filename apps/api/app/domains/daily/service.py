import logging
from asyncio import to_thread
from dataclasses import replace
from datetime import UTC, date, datetime, time
from enum import StrEnum
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from app.domains.astro.aspects import TRANSIT_ORB_VERSION, transit_orb_limit
from app.domains.astro.engine import NatalChartEngine
from app.domains.astro.models import (
    BodyName,
    DateOnlySunResult,
    NatalChart,
    TimePrecision,
    TransitPhase,
    TransitToNatalContact,
    ZodiacSign,
)
from app.domains.birth.errors import BirthProfileNotFound
from app.domains.birth.models import BirthSnapshotRecord
from app.domains.birth.repository import BirthRepository
from app.domains.content.copy_approval import copy_text
from app.domains.daily.models import (
    AuraAwakening,
    DailyNoteRecord,
    DailyNoteSnapshot,
    FallbackReason,
    PersonaLabel,
    PersonaMode,
    SkyChapter,
    SourceLevel,
)
from app.domains.daily.repository import DailyNoteRepository
from app.domains.daily.window_reliability import sun_sign_holds_over_birth_window
from app.domains.history.errors import HistoryUnavailable
from app.domains.readings.knowledge import ASPECTS as INTERPRETATION_ASPECTS
from app.domains.readings.knowledge import PLANETS as INTERPRETATION_PLANETS

CONTENT_VERSION = "daily-note-v4"
PERSONA_VERSION = "persona-v2"
AURA_SCORING_VERSION = "aura-element-modality-v1"
SKY_CHAPTER_RANKING_VERSION = "sky-chapter-salience-v1"
PRODUCT_TIMEZONE = ZoneInfo("Asia/Ho_Chi_Minh")

logger = logging.getLogger(__name__)


class Element(StrEnum):
    FIRE = "fire"
    EARTH = "earth"
    AIR = "air"
    WATER = "water"


class Modality(StrEnum):
    CARDINAL = "cardinal"
    FIXED = "fixed"
    MUTABLE = "mutable"


PERSONA_LABELS = dict(
    zip(
        ZodiacSign,
        (
            PersonaLabel.HOT,
            PersonaLabel.STEADY,
            PersonaLabel.QUICK,
            PersonaLabel.SOFT,
            PersonaLabel.RADIANT,
            PersonaLabel.NEAT,
            PersonaLabel.CHARMING,
            PersonaLabel.DEEP,
            PersonaLabel.WANDERING,
            PersonaLabel.GROUNDED,
            PersonaLabel.DIFFERENT,
            PersonaLabel.DREAMY,
        ),
        strict=True,
    )
)

SIGN_NAMES = dict(
    zip(
        ZodiacSign,
        (
            "Bạch Dương",
            "Kim Ngưu",
            "Song Tử",
            "Cự Giải",
            "Sư Tử",
            "Xử Nữ",
            "Thiên Bình",
            "Bọ Cạp",
            "Nhân Mã",
            "Ma Kết",
            "Bảo Bình",
            "Song Ngư",
        ),
        strict=True,
    )
)

SIGN_ELEMENTS = {
    **{sign: Element.FIRE for sign in (ZodiacSign.ARIES, ZodiacSign.LEO, ZodiacSign.SAGITTARIUS)},
    **{sign: Element.EARTH for sign in (ZodiacSign.TAURUS, ZodiacSign.VIRGO, ZodiacSign.CAPRICORN)},
    **{sign: Element.AIR for sign in (ZodiacSign.GEMINI, ZodiacSign.LIBRA, ZodiacSign.AQUARIUS)},
    **{sign: Element.WATER for sign in (ZodiacSign.CANCER, ZodiacSign.SCORPIO, ZodiacSign.PISCES)},
}
SIGN_MODALITIES = {
    **{
        sign: Modality.CARDINAL
        for sign in (ZodiacSign.ARIES, ZodiacSign.CANCER, ZodiacSign.LIBRA, ZodiacSign.CAPRICORN)
    },
    **{
        sign: Modality.FIXED
        for sign in (ZodiacSign.TAURUS, ZodiacSign.LEO, ZodiacSign.SCORPIO, ZodiacSign.AQUARIUS)
    },
    **{
        sign: Modality.MUTABLE
        for sign in (ZodiacSign.GEMINI, ZodiacSign.VIRGO, ZodiacSign.SAGITTARIUS, ZodiacSign.PISCES)
    },
}
ELEMENT_ORDER = (Element.FIRE, Element.EARTH, Element.AIR, Element.WATER)
MODALITY_ORDER = (Modality.CARDINAL, Modality.FIXED, Modality.MUTABLE)
REQUIRED_BODY_NAMES = frozenset(
    {
        BodyName.SUN,
        BodyName.MOON,
        BodyName.MERCURY,
        BodyName.VENUS,
        BodyName.MARS,
        BodyName.JUPITER,
        BodyName.SATURN,
        BodyName.URANUS,
        BodyName.NEPTUNE,
        BodyName.PLUTO,
        BodyName.TRUE_NODE,
        BodyName.CHIRON,
    }
)
BODY_WEIGHTS = {
    BodyName.SUN: 2.0,
    BodyName.MOON: 2.0,
    BodyName.MERCURY: 1.25,
    BodyName.VENUS: 1.25,
    BodyName.MARS: 1.25,
    BodyName.JUPITER: 1.0,
    BodyName.SATURN: 1.0,
    BodyName.URANUS: 0.5,
    BodyName.NEPTUNE: 0.5,
    BodyName.PLUTO: 0.5,
    BodyName.TRUE_NODE: 0.25,
    BodyName.CHIRON: 0.25,
}
AURA_LABELS = {
    (Element.FIRE, Modality.CARDINAL): PersonaLabel.RADIANT,
    (Element.FIRE, Modality.FIXED): PersonaLabel.HOT,
    (Element.FIRE, Modality.MUTABLE): PersonaLabel.WANDERING,
    (Element.EARTH, Modality.CARDINAL): PersonaLabel.STEADY,
    (Element.EARTH, Modality.FIXED): PersonaLabel.GROUNDED,
    (Element.EARTH, Modality.MUTABLE): PersonaLabel.NEAT,
    (Element.AIR, Modality.CARDINAL): PersonaLabel.CHARMING,
    (Element.AIR, Modality.FIXED): PersonaLabel.DIFFERENT,
    (Element.AIR, Modality.MUTABLE): PersonaLabel.QUICK,
    (Element.WATER, Modality.CARDINAL): PersonaLabel.SOFT,
    (Element.WATER, Modality.FIXED): PersonaLabel.DEEP,
    (Element.WATER, Modality.MUTABLE): PersonaLabel.DREAMY,
}
ELEMENT_NAMES = {
    Element.FIRE: "Lửa",
    Element.EARTH: "Đất",
    Element.AIR: "Khí",
    Element.WATER: "Nước",
}
MODALITY_NAMES = {
    Modality.CARDINAL: "Khởi xướng",
    Modality.FIXED: "Kiên định",
    Modality.MUTABLE: "Linh hoạt",
}

SIGN_COPY = dict(
    zip(
        ZodiacSign,
        (
            (
                "Đang hăng cũng đừng nhận hết việc.",
                "Có năng lượng là tốt. Nhưng trước khi gật đầu thêm, "
                "xem lịch của bạn còn chỗ không.",
            ),
            (
                "Lịch đổi một chút chưa phải tận thế.",
                "Nếu kế hoạch lệch nhẹ, sửa phần cần sửa trước. Chưa cần làm lại cả ngày.",
            ),
            (
                "Đầu có ba câu thì chọn một câu chính.",
                "Nếu đang nghĩ nhiều hướng, nói điều quan trọng nhất trước. "
                "Phần còn lại để sau cũng được.",
            ),
            (
                "Bạn không cần chăm mood của cả phòng.",
                "Ai đó buồn không có nghĩa bạn phải đổi hết lịch để làm họ vui lại.",
            ),
            (
                "Được chú ý vui đấy, nhưng không cần gồng.",
                "Làm tốt phần của mình là đủ. "
                "Bạn không cần biến mọi khoảnh khắc thành màn trình diễn.",
            ),
            (
                "Một lỗi nhỏ chưa làm hỏng cả việc.",
                "Sửa đúng chỗ đang sai rồi đi tiếp. Đừng vì một chi tiết mà làm lại từ đầu.",
            ),
            (
                "Đồng ý cho êm chưa chắc làm bạn nhẹ.",
                "Nếu bạn vẫn còn lăn tăn, nói một câu thật trước khi gật đầu theo mọi người.",
            ),
            (
                "Không cần kể hết mới gọi là thân.",
                "Bạn có thể nói phần mình thấy an toàn trước. Phần còn lại để đúng lúc rồi kể.",
            ),
            (
                "Muốn đổi gió thì thử nhỏ trước.",
                "Chưa cần lật cả bàn. Đổi một việc nhỏ sẽ cho bạn biết mình thật sự cần gì.",
            ),
            (
                "Xong một việc quan trọng hơn ôm cả danh sách.",
                "Chọn việc cần hoàn thành nhất hôm nay. "
                "Các việc khác không tự nhiên thành khẩn cấp đâu.",
            ),
            (
                "Ý tưởng lạ cứ ghi lại, chưa cần bảo vệ ngay.",
                "Cho ý tưởng một bản nháp trước khi đem nó ra tranh luận với cả thế giới.",
            ),
            (
                "Cảm xúc đang lớn không có nghĩa chuyện cũng lớn.",
                "Chờ thêm một dữ kiện thật trước khi kết luận. "
                "Đầu mình đôi khi biên kịch hơi sung.",
            ),
        ),
        strict=True,
    )
)

FULL_BODY_TEMPLATE = (
    "{compact} Trước khi phản ứng, kiểm tra xem chuyện gì đã thật sự xảy ra và phần nào chỉ là "
    "điều bạn đang đoán. Chọn một việc quan trọng để xử lý trước. Phần còn lại có thể chờ."
)

AURA_COPY = {
    Element.FIRE: (
        "Có lực thì dùng đúng chỗ.",
        "Bạn dễ bắt đầu rất nhanh. Trước khi nhận thêm việc, kiểm tra xem mình còn đủ sức không.",
    ),
    Element.EARTH: (
        "Kế hoạch chắc vẫn có thể đổi.",
        "Bạn thích biết mình đang dựa vào đâu. "
        "Hôm nay, đổi một bước nhỏ có thể dễ hơn giữ cả kế hoạch cũ.",
    ),
    Element.AIR: (
        "Nghĩ nhiều hướng thì chốt một câu trước.",
        "Bạn thấy nhiều khả năng rất nhanh. "
        "Chọn điều quan trọng nhất để nói, đừng mở thêm năm tab trong đầu.",
    ),
    Element.WATER: (
        "Cảm xúc đến trước, kết luận để sau.",
        "Bạn có thể nhận ra không khí đổi rất sớm. "
        "Chờ thêm dữ kiện trước khi tự giải thích cả câu chuyện.",
    ),
}

BODY_LABELS = {
    BodyName.SUN: "Mặt Trời",
    BodyName.MOON: "Mặt Trăng",
    BodyName.MERCURY: "Sao Thủy",
    BodyName.VENUS: "Sao Kim",
    BodyName.MARS: "Sao Hỏa",
    BodyName.JUPITER: "Sao Mộc",
    BodyName.SATURN: "Sao Thổ",
    BodyName.URANUS: "Thiên Vương",
    BodyName.NEPTUNE: "Hải Vương",
    BodyName.PLUTO: "Diêm Vương",
    BodyName.TRUE_NODE: "Nút Bắc",
    BodyName.MEAN_NODE: "Nút Bắc",
    BodyName.SOUTH_NODE: "Nút Nam",
    BodyName.CHIRON: "Chiron",
}
ASPECT_LABELS = {
    "conjunction": "gặp nhau",
    "sextile": "mở lối cho",
    "square": "kéo căng",
    "trine": "nâng đỡ",
    "opposition": "đối thoại với",
}
SKY_CHAPTER_DISCLAIMER = (
    "Dùng như một giả thuyết để quan sát hôm nay, không phải lý do để quyết định thay bạn."
)

CURRENT_LIFE_SCENARIOS = {
    BodyName.SUN: "khi bạn phải chọn việc nào thật sự đáng mang dấu tay của mình",
    BodyName.MOON: "khi một phản hồi được chờ trong lúc bạn còn chưa gọi tên được cảm xúc",
    BodyName.MERCURY: "khi bạn soạn rồi sửa một tin nhắn hoặc mở thêm tài liệu để né câu chính",
    BodyName.VENUS: "khi bạn muốn được trân trọng nhưng chưa nói rõ mình cần điều gì",
    BodyName.MARS: "khi một ranh giới bị chạm và cơ thể muốn phản ứng trước đầu óc",
}


# The approved label of the neutral note. The Plan sentence for #1117 AC2 sits in the copy registry
# under this id as a pending entry; ``copy_text`` serves it only once it is approved.
NEUTRAL_CONTEXT_LABEL = "Chưa chốt được cung Mặt Trời"
NO_WINDOW_STABLE_FACTOR_COPY_ID = "daily-note.fallback.no-window-stable-factor"


class DailyNoteService:
    def __init__(
        self,
        repository: DailyNoteRepository,
        birth_repository: BirthRepository,
        engine: NatalChartEngine | None = None,
        *,
        no_window_stable_factor: bool = False,
    ) -> None:
        self._repository = repository
        self._birth_repository = birth_repository
        self._engine = engine
        # #1117 AC2, default off (R2 kind 4): ``Settings.daily_no_window_stable_factor_enabled``.
        self._no_window_stable_factor = no_window_stable_factor

    async def today(
        self,
        guest_id: UUID,
        *,
        today: date | None = None,
        observed_at: datetime | None = None,
    ) -> DailyNoteRecord:
        request_instant = observed_at or datetime.now(UTC)
        current_date = today or request_instant.astimezone(PRODUCT_TIMEZONE).date()
        chapter_instant = datetime.combine(current_date, time(hour=12), tzinfo=UTC)
        birth = await self._birth_repository.find_current(guest_id)
        if birth is None:
            raise BirthProfileNotFound
        snapshot = _snapshot_for(
            birth.result, no_window_stable_factor=self._no_window_stable_factor
        )
        persisted = await self._repository.get_or_create(
            DailyNoteRecord(
                id=uuid4(),
                guest_id=guest_id,
                note_date=current_date,
                title=snapshot.title,
                body=snapshot.body,
                full_body=snapshot.full_body,
                context_label=snapshot.context_label,
                content_version=snapshot.content_version,
                persona_mode=snapshot.persona_mode,
                persona_label=snapshot.persona_label,
                persona_version=snapshot.persona_version,
                source_level=snapshot.source_level,
                astrology_source_version=snapshot.astrology_source_version,
                fallback_used=snapshot.fallback_used,
                fallback_reason=snapshot.fallback_reason,
                chart_snapshot_id=birth.id,
                created_at=datetime.now(UTC),
            )
        )
        if (
            not isinstance(birth.result, NatalChart)
            or snapshot.persona_mode is not PersonaMode.AURA
        ):
            return persisted
        awakening = _awakening_for(birth.result)
        chapter = None
        if self._engine is not None and birth.result.time_precision is TimePrecision.EXACT:
            try:
                transits = await to_thread(
                    self._engine.calculate_transit_to_natal,
                    birth.result,
                    chapter_instant,
                )
                chapter = _chapter_for(transits.contacts, chapter_instant)
            except Exception:
                logger.exception("Sky Chapter calculation failed; returning the persisted note")
        return replace(persisted, awakening=awakening, sky_chapter=chapter)

    async def find_owned(self, guest_id: UUID, note_id: UUID) -> DailyNoteRecord:
        note = await self._repository.find(guest_id, note_id)
        if note is None:
            raise HistoryUnavailable
        return note

    async def current_birth_snapshot(self, guest_id: UUID) -> BirthSnapshotRecord:
        """Expose the already owner-scoped source record to private application services."""

        birth = await self._birth_repository.find_current(guest_id)
        if birth is None:
            raise BirthProfileNotFound
        return birth

    async def assert_current_birth_source(self, expected: BirthSnapshotRecord) -> None:
        from app.domains.birth.errors import BirthProfileChanged

        current = await self.current_birth_snapshot(expected.guest_id)
        if (current.id, current.profile_revision) != (expected.id, expected.profile_revision):
            raise BirthProfileChanged


def _snapshot_for(
    result: DateOnlySunResult | NatalChart, *, no_window_stable_factor: bool = False
) -> DailyNoteSnapshot:
    source_version = _bounded_source_version(result.provenance.version)
    if isinstance(result, NatalChart):
        sun = next((body for body in result.bodies if body.body is BodyName.SUN), None)
        if sun is None:
            return _neutral_note(
                SourceLevel.NATAL_CHART, source_version, FallbackReason.MISSING_SUN
            )
        if no_window_stable_factor and not sun_sign_holds_over_birth_window(result):
            # #1117 AC2: the birth time is not precise enough for the Sun's sign to be true for
            # every possible birth, so no chart-based item is reliable; serve another topic.
            return _neutral_note(
                SourceLevel.NATAL_CHART,
                source_version,
                FallbackReason.NO_WINDOW_STABLE_FACTOR,
                context_label=copy_text(NO_WINDOW_STABLE_FACTOR_COPY_ID, NEUTRAL_CONTEXT_LABEL),
            )
        if (
            len(result.bodies) == len(REQUIRED_BODY_NAMES)
            and {body.body for body in result.bodies} == REQUIRED_BODY_NAMES
        ):
            if result.time_precision is not TimePrecision.EXACT:
                return _sign_note(
                    sun.sign,
                    SourceLevel.NATAL_CHART,
                    source_version,
                    fallback_reason=FallbackReason.INCOMPLETE_NATAL_CHART,
                )
            element, modality = _aura_dimensions(result, sun.sign)
            return _sign_note(
                sun.sign,
                SourceLevel.NATAL_CHART,
                source_version,
                persona_mode=PersonaMode.AURA,
                persona_label=AURA_LABELS[(element, modality)],
                context_label=(
                    f"{ELEMENT_NAMES[element]} · {MODALITY_NAMES[modality]} · "
                    f"Mặt Trời {SIGN_NAMES[sun.sign]}"
                ),
                chart=result,
                aura_element=element,
            )
        return _sign_note(
            sun.sign,
            SourceLevel.NATAL_CHART,
            source_version,
            fallback_reason=FallbackReason.INCOMPLETE_NATAL_CHART,
        )
    if result.status == "certain" and result.sign is not None:
        return _sign_note(result.sign, SourceLevel.DATE_ONLY_SUN, source_version)
    return _neutral_note(SourceLevel.DATE_ONLY_SUN, source_version, FallbackReason.AMBIGUOUS_SUN)


def _sign_note(
    sign: ZodiacSign,
    source_level: SourceLevel,
    source_version: str,
    *,
    persona_mode: PersonaMode = PersonaMode.VIBE,
    persona_label: PersonaLabel | None = None,
    context_label: str | None = None,
    fallback_reason: FallbackReason | None = None,
    chart: NatalChart | None = None,
    aura_element: Element | None = None,
) -> DailyNoteSnapshot:
    if persona_mode is PersonaMode.AURA:
        if chart is None or aura_element is None:
            raise ValueError("Aura note requires a complete natal chart")
        title, compact = AURA_COPY[aura_element]
        full_body = _aura_full_body(chart, aura_element, compact)
    else:
        title, compact = SIGN_COPY[sign]
        full_body = FULL_BODY_TEMPLATE.format(compact=compact)
    return DailyNoteSnapshot(
        title=title,
        body=compact,
        full_body=full_body,
        context_label=context_label or f"Mặt Trời {SIGN_NAMES[sign]}",
        content_version=CONTENT_VERSION,
        persona_mode=persona_mode,
        persona_label=persona_label or PERSONA_LABELS[sign],
        persona_version=PERSONA_VERSION,
        source_level=source_level,
        astrology_source_version=source_version,
        fallback_used=fallback_reason is not None,
        fallback_reason=fallback_reason,
    )


def _neutral_note(
    source_level: SourceLevel,
    source_version: str,
    reason: FallbackReason,
    *,
    context_label: str = NEUTRAL_CONTEXT_LABEL,
) -> DailyNoteSnapshot:
    compact = (
        "Hôm nay cảm xúc có thể đi trước lý trí một nhịp. Cho mình vài phút trước "
        "khi nói điều sẽ phải giải thích cả tối."
    )
    return DailyNoteSnapshot(
        title="Đừng vội rep.",
        body=compact,
        full_body=FULL_BODY_TEMPLATE.format(compact=compact),
        context_label=context_label,
        content_version=CONTENT_VERSION,
        persona_mode=PersonaMode.VIBE,
        persona_label=PersonaLabel.SOFT,
        persona_version=PERSONA_VERSION,
        source_level=source_level,
        astrology_source_version=source_version,
        fallback_used=True,
        fallback_reason=reason,
    )


def _aura_dimensions(chart: NatalChart, sun_sign: ZodiacSign) -> tuple[Element, Modality]:
    element_scores = {item: 0.0 for item in ELEMENT_ORDER}
    modality_scores = {item: 0.0 for item in MODALITY_ORDER}
    for position in chart.bodies:
        weight = BODY_WEIGHTS.get(position.body, 0.0)
        element_scores[SIGN_ELEMENTS[position.sign]] += weight
        modality_scores[SIGN_MODALITIES[position.sign]] += weight

    def choose[T: StrEnum](scores: dict[T, float], order: tuple[T, ...], sun_value: T) -> T:
        highest = max(scores.values())
        tied = {item for item, score in scores.items() if score == highest}
        if sun_value in tied:
            return sun_value
        return next(item for item in order if item in tied)

    return (
        choose(element_scores, ELEMENT_ORDER, SIGN_ELEMENTS[sun_sign]),
        choose(modality_scores, MODALITY_ORDER, SIGN_MODALITIES[sun_sign]),
    )


def _bounded_source_version(version: str) -> str:
    normalized = version.strip()
    return normalized[:64] if normalized else "unknown"


def _personal_factor_labels(chart: NatalChart) -> tuple[str, ...]:
    factors = []
    for body in (BodyName.SUN, BodyName.MOON, BodyName.MERCURY, BodyName.VENUS, BodyName.MARS):
        try:
            position = chart.body(body)
        except KeyError:
            continue
        factors.append(f"{BODY_LABELS[body]} · {SIGN_NAMES[position.sign]}")
    return tuple(factors)


def _aura_full_body(chart: NatalChart, element: Element, compact: str) -> str:
    placements = {body.body: body for body in chart.bodies}
    sun = placements[BodyName.SUN]
    moon = placements[BodyName.MOON]
    mercury = placements[BodyName.MERCURY]
    venus = placements[BodyName.VENUS]
    mars = placements[BodyName.MARS]
    return (
        f"{compact} Mặt Trời {SIGN_NAMES[sun.sign]} cho bạn cách bước vào ngày mới, "
        f"còn Mặt Trăng {SIGN_NAMES[moon.sign]} giữ nhu cầu cảm xúc theo một nhịp riêng. "
        f"Sao Thủy {SIGN_NAMES[mercury.sign]} kể cách bạn gọi tên điều đang xảy ra; "
        f"Sao Kim {SIGN_NAMES[venus.sign]} nhắc điều thật sự quý, còn Sao Hỏa "
        f"{SIGN_NAMES[mars.sign]} cho thấy nơi năng "
        f"lượng muốn được dùng. Tổng hòa chart làm nguyên tố {ELEMENT_NAMES[element]} nổi bật, "
        "nhưng không phải nhãn cố định. Hôm nay, chọn một hành động thật với mình và chừa chỗ "
        "cho phần còn do dự. Nếu chưa rõ, dừng vài phút trước khi trả lời. "
        "Đây là gợi ý chiêm nghiệm, không phải dự đoán hay quyết định thay bạn."
    )


def _awakening_for(chart: NatalChart) -> AuraAwakening:
    return AuraAwakening(
        headline="Aura của bạn vừa thức tỉnh",
        summary=(
            "Note giờ được đọc từ cách các hành tinh cá nhân thương lượng với nhau, "
            "không còn chỉ từ cung Mặt Trời."
        ),
        factors=_personal_factor_labels(chart),
        precision_label=(
            "Chart chính xác theo giờ, nơi sinh và múi giờ đã chọn"
            if chart.time_precision is TimePrecision.EXACT
            else "Chart dùng khoảng giờ; các kết luận nhạy với House đã được giới hạn"
        ),
        scoring_version=AURA_SCORING_VERSION,
        confidence="high" if chart.time_precision is TimePrecision.EXACT else "limited",
    )


def _chapter_for(
    contacts: tuple[TransitToNatalContact, ...], observed_at: datetime
) -> SkyChapter | None:
    personal = {BodyName.SUN, BodyName.MOON, BodyName.MERCURY, BodyName.VENUS, BodyName.MARS}
    candidates = [contact for contact in contacts if contact.natal_body in personal]
    if not candidates:
        return None
    contact = max(candidates, key=_chapter_salience)
    phase_labels = {
        TransitPhase.APPROACHING: "Đang rõ dần",
        TransitPhase.EXACT: "Đang rõ nhất",
        TransitPhase.SEPARATING: "Đang hạ dần",
    }
    transit = BODY_LABELS[contact.transit_body]
    natal = BODY_LABELS[contact.natal_body]
    transit_meaning = INTERPRETATION_PLANETS[contact.transit_body.value]
    natal_meaning = INTERPRETATION_PLANETS[contact.natal_body.value]
    aspect_meaning = INTERPRETATION_ASPECTS.get(contact.kind)
    bridge = aspect_meaning.bridge if aspect_meaning else "đang cùng làm chủ đề này rõ hơn"
    scenario = CURRENT_LIFE_SCENARIOS[contact.natal_body]
    return SkyChapter(
        title="Món quà: một điều đáng để ý hôm nay",
        summary=(
            f"Nhu cầu {natal_meaning.drive} đang gặp một lực muốn {transit_meaning.drive}; "
            f"hai nhịp {bridge}. Ngoài đời, thử để ý {scenario}."
        ),
        phase=contact.phase,
        phase_label=phase_labels[contact.phase],
        signal_label=f"{transit} x {natal} · {ASPECT_LABELS.get(contact.kind, contact.kind)}",
        orb=contact.orb,
        observed_at=observed_at.astimezone(UTC),
        orb_policy_version=TRANSIT_ORB_VERSION,
        ranking_version=SKY_CHAPTER_RANKING_VERSION,
        disclaimer=SKY_CHAPTER_DISCLAIMER,
    )


def _chapter_salience(contact: TransitToNatalContact) -> tuple[float, float, str, str]:
    body_weight = {
        BodyName.SUN: 0.8,
        BodyName.MOON: 0.55,
        BodyName.MERCURY: 0.65,
        BodyName.VENUS: 0.7,
        BodyName.MARS: 0.75,
        BodyName.JUPITER: 1.0,
        BodyName.SATURN: 1.1,
        BodyName.URANUS: 1.15,
        BodyName.NEPTUNE: 1.15,
        BodyName.PLUTO: 1.2,
        BodyName.TRUE_NODE: 0.9,
        BodyName.MEAN_NODE: 0.9,
        BodyName.SOUTH_NODE: 0.9,
        BodyName.CHIRON: 0.8,
    }[contact.transit_body]
    natal_weight = 1.2 if contact.natal_body in {BodyName.SUN, BodyName.MOON} else 1.0
    maximum_orb = transit_orb_limit(contact.transit_body, contact.kind)
    exactness = max(0.0, 1.0 - contact.orb / maximum_orb)
    score = exactness * body_weight * natal_weight
    return (score, -contact.orb, contact.transit_body.value, contact.natal_body.value)
