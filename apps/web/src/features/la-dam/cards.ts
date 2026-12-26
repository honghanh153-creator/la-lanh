export type LaDamDeck = "nhe" | "that-long" | "hai";
export type LaDamKind = "that" | "dam";
export type LaDamTopicTag = "ex" | "family" | "money" | "appearance" | "school-work";

export interface LaDamCard {
  readonly id: string;
  readonly deck: LaDamDeck;
  readonly kind: LaDamKind;
  readonly text: string;
  readonly topicTag?: LaDamTopicTag;
}

export interface LaDamDeckMeta {
  readonly id: LaDamDeck;
  readonly label: string;
  readonly description: string;
}

export interface LaDamTopicOption {
  readonly id: LaDamTopicTag;
  readonly label: string;
  readonly defaultBlocked: boolean;
}

/**
 * Câu mở O1 nguyên văn (16.11) — bắt buộc hiển thị ở cổng tuổi 18+.
 */
export const LA_DAM_O1_OPENING =
  "Cả nhóm đều từ 18 tuổi trở lên chứ? Ai cũng có thể bỏ lượt, không cần giải thích. Đừng quay hay chụp người khác khi họ chưa đồng ý.";

export const LA_DAM_UNDERAGE_MESSAGE =
  "Lá Dám hiện chỉ dành cho hội từ 18 tuổi.";

export const LA_DAM_DECKS: readonly LaDamDeckMeta[] = [
  { id: "nhe", label: "Nhẹ", description: "Dễ mở lời đầu buổi" },
  { id: "that-long", label: "Thật lòng", description: "Chạm nhẹ, tôn trọng quyền Miễn" },
  { id: "hai", label: "Hài", description: "Vui nhẹ, không chọc vào chuyện riêng ai" },
] as const;

export const LA_DAM_TOPICS: readonly LaDamTopicOption[] = [
  { id: "ex", label: "Người yêu cũ", defaultBlocked: false },
  { id: "family", label: "Gia đình", defaultBlocked: false },
  { id: "money", label: "Tiền", defaultBlocked: false },
  { id: "appearance", label: "Ngoại hình", defaultBlocked: true },
  { id: "school-work", label: "Học hành, công việc", defaultBlocked: false },
] as const;

export function getDefaultBlockedTopics(): readonly LaDamTopicTag[] {
  return LA_DAM_TOPICS.filter((topic) => topic.defaultBlocked).map((topic) => topic.id);
}

/**
 * 36 thẻ an toàn chuyển từ bộ thẻ giấy Lá Dám (12 Nhẹ, 12 Thật lòng, 12 Hài).
 * Không câu tình dục, không thử thách thân thể, không đồ ăn/uống, không tiền bạc,
 * không đăng mạng xã hội, không nhắn/gọi người vắng mặt, không chỉ đích danh ai trong nhóm.
 */
export const LA_DAM_CARDS: readonly LaDamCard[] = [
  // Bộ 1 — NHẸ (12 thẻ)
  { id: "nhe-01", deck: "nhe", kind: "that", text: "Kể một điều nhỏ làm bạn vui trong tuần này." },
  { id: "nhe-02", deck: "nhe", kind: "that", text: "Một bài hát bạn nghe đi nghe lại gần đây là gì?" },
  { id: "nhe-03", deck: "nhe", kind: "that", text: "Nếu hôm nay được nghỉ hẳn một buổi chiều, bạn sẽ làm gì?" },
  { id: "nhe-04", deck: "nhe", kind: "that", text: "Món đồ nhỏ trong ba lô hay túi mà bạn hay mang theo nhất?" },
  { id: "nhe-05", deck: "nhe", kind: "that", text: "Một góc quán, góc phòng hay con đường nào khiến bạn thấy dễ thở nhất?" },
  { id: "nhe-06", deck: "nhe", kind: "that", text: "Gần đây bạn học được một mẹo vặt nhỏ nào thấy tiện bất ngờ?" },
  { id: "nhe-07", deck: "nhe", kind: "dam", text: "Đặt tên một bộ phim cho tuần vừa rồi của bạn trong 3 chữ." },
  { id: "nhe-08", deck: "nhe", kind: "dam", text: "Nói một câu cảm ơn tới bất kỳ ai bạn muốn (có mặt hoặc không), hoặc tới chính mình." },
  { id: "nhe-09", deck: "nhe", kind: "dam", text: "Vẽ nhanh bằng ngón tay lên mặt bàn một đồ vật bạn đang nghĩ tới để cả nhóm đoán 1 lần." },
  { id: "nhe-10", deck: "nhe", kind: "dam", text: "Kể một kế hoạch nhỏ bạn muốn thử trong tháng tới bằng đúng 1 câu." },
  { id: "nhe-11", deck: "nhe", kind: "dam", text: "Đọc lại dòng tiêu đề của một tin tức hoặc thông báo vui bạn nhớ gần đây." },
  { id: "nhe-12", deck: "nhe", kind: "dam", text: "Chọn một màu sắc mô tả tâm trạng hôm nay của bạn và giải thích bằng 5 chữ." },

  // Bộ 2 — THẬT LÒNG (12 thẻ)
  { id: "that-long-01", deck: "that-long", kind: "that", text: "Một việc bạn đang cố gắng mà ít ai để ý thấy?" },
  { id: "that-long-02", deck: "that-long", kind: "that", text: "Điều gì khiến bạn hay thấy nhẹ nhõm nhất sau một ngày dài?" },
  { id: "that-long-03", deck: "that-long", kind: "that", text: "Một lời khen bình thường nào bạn nhớ mãi tới tận bây giờ?" },
  { id: "that-long-04", deck: "that-long", kind: "that", text: "Khi bị mệt, bạn thường muốn bạn bè “nghe thôi” hay “cùng nghĩ cách”?" },
  { id: "that-long-05", deck: "that-long", kind: "that", text: "Một giới hạn lành mạnh nào bạn đang tập nói “không” cho quen?" },
  { id: "that-long-06", deck: "that-long", kind: "that", text: "Điều gì trước đây bạn từng ngại làm, giờ nghĩ lại thấy cũng bình thường?" },
  { id: "that-long-07", deck: "that-long", kind: "that", text: "Bạn thấy mình nạp lại năng lượng nhanh nhất khi ở một mình hay khi đi cùng nhóm nhỏ?" },
  { id: "that-long-08", deck: "that-long", kind: "that", text: "Có thói quen nhỏ nào của bản thân mà bạn thấy khá tự hào dù nó chẳng lớn lao?" },
  { id: "that-long-09", deck: "that-long", kind: "dam", text: "Gửi một câu động viên ngắn cho phiên bản của chính mình cách đây 1 năm." },
  { id: "that-long-10", deck: "that-long", kind: "dam", text: "Kể một câu nói an ủi “nghe có vẻ sáo” mà bạn thực ra không thích nghe khi buồn." },
  { id: "that-long-11", deck: "that-long", kind: "dam", text: "Nói một điều bạn muốn bớt tự trách mình trong tuần tới." },
  { id: "that-long-12", deck: "that-long", kind: "dam", text: "Tự nói to một câu nhắc tử tế mà bạn sẽ nói với một người bạn thân đang quá tải." },

  // Bộ 3 — HÀI (12 thẻ)
  { id: "hai-01", deck: "hai", kind: "dam", text: "Đọc một câu tử vi vui cho một con mèo tưởng tượng bằng giọng phát thanh viên thời sự." },
  { id: "hai-02", deck: "hai", kind: "dam", text: "Làm bình luận viên thể thao tường thuật cảnh “cây quạt đang quay”." },
  { id: "hai-03", deck: "hai", kind: "dam", text: "Thuyết minh nghiêm túc như phim tài liệu về lý do chiếc tất hay mất một bên." },
  { id: "hai-04", deck: "hai", kind: "dam", text: "Đọc một câu chào bình thường bằng 3 giọng: robot, ông tiên và MC gameshow." },
  { id: "hai-05", deck: "hai", kind: "dam", text: "Quảng cáo một cây bút hoặc cái cốc trên bàn như món đồ công nghệ tương lai." },
  { id: "hai-06", deck: "hai", kind: "dam", text: "Tự bịa một lý do ngớ ngẩn (và vô hại) vì sao hôm nay mây đi chậm." },
  { id: "hai-07", deck: "hai", kind: "that", text: "Sự cố “ngố” nhỏ vô hại nhất bạn từng tự bật cười khi nhớ lại?" },
  { id: "hai-08", deck: "hai", kind: "that", text: "Nếu đồ đạc trong phòng bạn biết nói, món nào sẽ hay cằn nhằn bạn nhất?" },
  { id: "hai-09", deck: "hai", kind: "that", text: "Một danh hiệu hài hước bạn muốn tự trao cho bản thân sau 1 tuần bận rộn?" },
  { id: "hai-10", deck: "hai", kind: "dam", text: "Kể một câu chuyện ngắn đúng 4 từ mà vẫn có mở đầu và cái kết bất ngờ." },
  { id: "hai-11", deck: "hai", kind: "dam", text: "Đặt tên một “siêu năng lực vô dụng” nhưng bạn vẫn rất muốn có (vd: biết trước lúc nào hết giấy)." },
  { id: "hai-12", deck: "hai", kind: "dam", text: "Đọc bản tin dự báo thời tiết cho… cái bàn cả nhóm đang ngồi." },
] as const;

export function filterCardsForFence(
  cards: readonly LaDamCard[],
  deck: LaDamDeck,
  blockedTopics: ReadonlySet<LaDamTopicTag>,
): readonly LaDamCard[] {
  return cards.filter(
    (card) => card.deck === deck && (!card.topicTag || !blockedTopics.has(card.topicTag)),
  );
}
