/** Context describing whether Lá may play lightly or must stay calm/supportive. */
export type LaContext = {
  quietToday?: boolean;
  mood?: number | null;
  onlyListen?: boolean;
  supportFlow?: boolean;
  quickHide?: boolean;
  appError?: boolean;
  sensitiveTarot?: boolean;
  heavyTopic?: boolean;
};

export type LaLineBucket =
  | "neutral"
  | "vui"
  | "tu-hong-viec"
  | "ngoi-cung"
  | "app-error"
  | "de-mai"
  | "khuya"
  | "nhay-play";

export type LaLine = {
  id: string;
  bucket: LaLineBucket;
  moveId: string;
  text: string;
};

export type LaLinePickerState = {
  recentIds: readonly string[];
  recentBuckets: readonly LaLineBucket[];
};

export type PickLaLineOptions = {
  trigger?: "auto" | "tap-play" | "task-done" | "de-mai" | "late-night";
  seed?: number;
};

export const INITIAL_LA_LINE_STATE: LaLinePickerState = {
  recentIds: [],
  recentBuckets: [],
};

/**
 * Guard from Week 5 rule set: Lá never plays/teases when quiet, unknown or low mood,
 * listening-only, support flow, quick hide, app error, sensitive tarot, or heavy topic.
 */
export function canUseNhay(ctx: LaContext): boolean {
  if (ctx.quietToday) return false;
  if (ctx.mood == null || ctx.mood <= 2) return false;
  if (ctx.onlyListen) return false;
  if (ctx.supportFlow) return false;
  if (ctx.quickHide) return false;
  if (ctx.appError) return false;
  if (ctx.sensitiveTarot) return false;
  if (ctx.heavyTopic) return false;
  return true;
}

/**
 * Forbidden joke patterns (reading speed, skipping tasks, "để mai" guilt, days away,
 * late night teasing, appearance/weight, money, grades, relationship status, family).
 */
export const FORBIDDEN_JOKE_PATTERNS: readonly RegExp[] = [
  /đọc (chậm|nhanh|lâu|kỹ)/i,
  /bỏ việc|lười làm|lười quá|chây ì/i,
  /để mai (hoài|mãi|suốt|nữa à)/i,
  /(vắng|mất tích|không mở).{0,12}ngày/i,
  /(thức khuya|mấy giờ rồi|giờ này chưa ngủ)/i,
  /(béo|gầy|mập|ốm|cân nặng|xấu|đẹp trai|đẹp gái|ngoại hình)/i,
  /(nghèo|giàu|hết tiền|túng|nợ nần|lương thấp)/i,
  /(điểm kém|học dốt|rớt môn|thi trượt|học kém)/i,
  /(ế |ế quá|chưa có người yêu|độc thân mãi|có bồ chưa)/i,
  /(bố mẹ thất vọng|gia đình chê|nhà bạn đòi|họ hàng hỏi)/i,
];

export const LA_LINES_BY_BUCKET: Record<LaLineBucket, readonly LaLine[]> = {
  neutral: [
    { id: "neutral-1", bucket: "neutral", moveId: "chao", text: "Chào bạn. Note hôm nay Lá để sẵn rồi." },
    { id: "neutral-2", bucket: "neutral", moveId: "chao", text: "Lá có mặt ở đây, bạn cứ xem lúc nào thuận tiện." },
    { id: "neutral-3", bucket: "neutral", moveId: "uong-tra", text: "Một ngụm trà ấm nhé. Mọi thứ ở đây đều nhẹ nhàng." },
    { id: "neutral-4", bucket: "neutral", moveId: "chao", text: "Hôm nay Lá đứng yên giữ chỗ giúp bạn." },
    { id: "neutral-5", bucket: "neutral", moveId: "di-bo", text: "Có thể mở xem từng phần nhỏ một, không vội đâu." },
  ],
  vui: [
    { id: "vui-1", bucket: "vui", moveId: "xoay-giay-mau", text: "Xong một việc! Lá tung giấy màu, phần dọn để Lá lo." },
    { id: "vui-2", bucket: "vui", moveId: "nhay-cang", text: "Nhịp hôm nay sáng quá, Lá nhảy một cái mừng cùng bạn." },
    { id: "vui-3", bucket: "vui", moveId: "cam-co", text: "Lá vẫy cờ cổ vũ nhẹ bên cạnh bạn đây." },
    { id: "vui-4", bucket: "vui", moveId: "tha-tim", text: "Một chiếc tim nhỏ gửi bạn cho phút nhẹ lòng này." },
    { id: "vui-5", bucket: "vui", moveId: "nhun-nhay", text: "Êm ái quá, Lá nhún theo nhịp vui của hôm nay." },
  ],
  "tu-hong-viec": [
    { id: "blunder-1", bucket: "tu-hong-viec", moveId: "kinh-roi", text: "Lá đeo kính cho ngầu, kính tự rơi. Thôi kệ kính." },
    { id: "blunder-2", bucket: "tu-hong-viec", moveId: "gio-bang-nguoc", text: "Lá giơ bảng cổ vũ mà lộn ngược mất rồi. Để Lá xoay lại." },
    { id: "blunder-3", bucket: "tu-hong-viec", moveId: "nhay-vap", text: "Lá nhảy mừng hăng quá tự vấp luôn. May quá không ai thấy." },
    { id: "blunder-4", bucket: "tu-hong-viec", moveId: "thoi-tra-bong", text: "Lá thổi trà cho bớt nóng rồi tự bỏng lưỡi. Chậm lại thôi." },
    { id: "blunder-5", bucket: "tu-hong-viec", moveId: "kinh-roi", text: "Lá định tạo dáng thật oai nhưng lá trên đầu lại rung bần bật." },
  ],
  "ngoi-cung": [
    { id: "sit-1", bucket: "ngoi-cung", moveId: "ngoi-cung", text: "Hôm nay nặng ha. Lá ngồi đây với bạn, không cần nói gì." },
    { id: "sit-2", bucket: "ngoi-cung", moveId: "om-goi-may-mua", text: "Lá ôm gối ngồi yên cạnh bạn dưới mây mưa này." },
    { id: "sit-3", bucket: "ngoi-cung", moveId: "ngoi-cung", text: "Không cần cố vui lúc này đâu. Lá ở ngay đây nghe thôi." },
    { id: "sit-4", bucket: "ngoi-cung", moveId: "heo-ru", text: "Lá cũng chùng xuống một chút để ngồi thở cùng bạn." },
    { id: "sit-5", bucket: "ngoi-cung", moveId: "rom-rom", text: "Bạn cứ nghỉ một nhịp dài nhé, Lá giữ khoảng lặng này." },
  ],
  "app-error": [
    { id: "err-1", bucket: "app-error", moveId: "heo-ru", text: "Lá làm rớt mất rồi, lỗi của Lá. Mình thử lại sau chút nha." },
    { id: "err-2", bucket: "app-error", moveId: "kinh-roi", text: "Lá loay hoay làm rối phần này mất rồi, thật sự xin lỗi bạn." },
    { id: "err-3", bucket: "app-error", moveId: "heo-ru", text: "Trang này đang kẹt bên phía Lá, không phải do bạn đâu." },
    { id: "err-4", bucket: "app-error", moveId: "gio-bang-nguoc", text: "Lá cầm nhầm tờ rồi, lỗi tại Lá hoàn toàn. Bạn chờ Lá nhé." },
    { id: "err-5", bucket: "app-error", moveId: "thoi-tra-bong", text: "Lá sơ ý làm trục trặc chút xíu, bạn đừng bận tâm nhé." },
  ],
  "de-mai": [
    { id: "mai-1", bucket: "de-mai", moveId: "di-bo", text: "Mai tính. Việc này mai vẫn còn đó." },
    { id: "mai-2", bucket: "de-mai", moveId: "vuon-vai", text: "Lá cất gọn sang bên cho bạn rồi, hôm nay nhẹ lại chút." },
    { id: "mai-3", bucket: "de-mai", moveId: "uong-tra", text: "Cất lại mai làm cũng rất ổn. Bạn nghỉ tay nha." },
    { id: "mai-4", bucket: "de-mai", moveId: "ngoi-cung", text: "Để dành sang ngày mai là lựa chọn bình thường thôi." },
    { id: "mai-5", bucket: "de-mai", moveId: "di-bo", text: "Lá để gọn trong ba lô giúp bạn rồi, khi nào sẵn sàng mình mở." },
  ],
  khuya: [
    { id: "khuya-1", bucket: "khuya", moveId: "ngu", text: "Khuya rồi, đọc nhẹ thôi nha." },
    { id: "khuya-2", bucket: "khuya", moveId: "ngu", text: "Lá ngáp một cái, bạn giữ sức nghỉ ngơi thoải mái nhé." },
    { id: "khuya-3", bucket: "khuya", moveId: "uong-tra", text: "Buổi tối yên tĩnh rồi, lướt nhẹ rồi tắt màn hình nha." },
    { id: "khuya-4", bucket: "khuya", moveId: "ngu", text: "Đêm xuống dịu rồi, Lá để đèn nhỏ thôi." },
    { id: "khuya-5", bucket: "khuya", moveId: "vuon-vai", text: "Mình thả lỏng vai một chút trước khi nghỉ nhé." },
  ],
  "nhay-play": [
    { id: "play-1", bucket: "nhay-play", moveId: "hong-chuyen", text: "Ôi trà sẵn rồi, có chuyện gì vui kể Lá nghe với." },
    { id: "play-2", bucket: "nhay-play", moveId: "an-bong-ngo", text: "Bỏng ngô rang xong rồi đây, Lá ngồi xem kịch cùng bạn." },
    { id: "play-3", bucket: "nhay-play", moveId: "kinh-den", text: "Đeo kính râm hai giây cho mát mắt thôi nè." },
    { id: "play-4", bucket: "nhay-play", moveId: "gia-ngu", text: "Lá nhắm mắt giả vờ ngủ xíu thôi, vẫn nghe rõ nha." },
    { id: "play-5", bucket: "nhay-play", moveId: "vo-tay-cham", text: "Vỗ tay chậm ba nhịp cổ vũ màn tấu hài của Lá." },
    { id: "play-6", bucket: "nhay-play", moveId: "le-luoi", text: "Lè lưỡi một cái trêu lại chính Lá thôi đó." },
    { id: "play-7", bucket: "nhay-play", moveId: "nhech-mep", text: "Ừ rồi sao nữa, Lá tò mò tiếp nè." },
    { id: "play-8", bucket: "nhay-play", moveId: "chong-nanh", text: "Đứng chống nạnh chờ tập tiếp theo của câu chuyện." },
    { id: "play-9", bucket: "nhay-play", moveId: "gio-bang", text: "Lá giơ bảng mười điểm cho sự dễ thương này." },
    { id: "play-10", bucket: "nhay-play", moveId: "nhay-mat", text: "Nháy mắt một cái cho không khí nhẹ tênh." },
  ],
};

function selectBucket(
  ctx: LaContext,
  state: LaLinePickerState,
  options?: PickLaLineOptions,
): LaLineBucket {
  if (ctx.appError) return "app-error";
  if (
    ctx.onlyListen
    || ctx.supportFlow
    || ctx.quickHide
    || ctx.sensitiveTarot
    || ctx.heavyTopic
    || (ctx.mood != null && ctx.mood <= 2)
  ) {
    return "ngoi-cung";
  }
  if (options?.trigger === "de-mai") return "de-mai";
  if (options?.trigger === "late-night") return "khuya";
  if (options?.trigger === "tap-play" && canUseNhay(ctx)) return "nhay-play";
  if (ctx.quietToday || ctx.mood == null) {
    return options?.trigger === "task-done" ? "vui" : "neutral";
  }

  // Self-blunder lines (`tu-hong-viec`) are capped at <= 1/3 in any rolling window of 3 picks.
  const recentTwo = state.recentBuckets.slice(-2);
  if (recentTwo.includes("tu-hong-viec")) {
    return "vui";
  }
  const slot = Math.abs(options?.seed ?? state.recentIds.length);
  return slot % 3 === 0 ? "tu-hong-viec" : "vui";
}

/**
 * Picks one safe Vietnamese line for Lá without repeating within 3 consecutive picks
 * and strictly respecting `canUseNhay` and the <= 1/3 self-blunder cap.
 */
export function pickLaLine(
  ctx: LaContext,
  state: LaLinePickerState = INITIAL_LA_LINE_STATE,
  options?: PickLaLineOptions,
): { line: LaLine; nextState: LaLinePickerState } {
  const bucket = selectBucket(ctx, state, options);
  const pool = LA_LINES_BY_BUCKET[bucket];
  const recentIds = state.recentIds.slice(-3);
  const candidates = pool.filter((item) => !recentIds.includes(item.id));
  const list = candidates.length > 0 ? candidates : pool;
  const index = Math.abs(options?.seed ?? state.recentIds.length) % list.length;
  const line = list[index];

  return {
    line,
    nextState: {
      recentIds: [...state.recentIds, line.id].slice(-3),
      recentBuckets: [...state.recentBuckets, bucket].slice(-3),
    },
  };
}
