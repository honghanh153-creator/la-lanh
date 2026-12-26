/**
 * Owner-approved verbatim copy for Track A2 (Học theo bạn).
 * M1, O1, and P2 strings are kept exact character-for-character per owner approval (16.11).
 * Do not edit those lines without a new owner decision.
 */

export const M1_CONSENT_PROMPT =
  "Bạn có muốn Lá dùng lá số, tâm trạng hôm nay và chuyện bạn chọn trong ba lô để gợi ý bài học không? Không đồng ý thì bạn vẫn học được bài chung. Lá không lưu tiến độ học. Bạn tắt được việc này trong Mình.";

export const M1_BTN_ACCEPT = "Đồng ý";

export const M1_BTN_GENERAL = "Học bài chung";

export const M1_PRIVACY_LINE =
  "Học: nếu bạn đồng ý, Lá dùng lá số, tâm trạng hôm nay và chuyện bạn chọn trong ba lô để gợi ý bài. Lá không lưu tiến độ học. Tắt trong Mình thì từ lúc đó Lá chỉ gợi ý bài chung.";

/**
 * N1 generic link shown from Check kín for everyone.
 * Uses zero Check kín result data and never reveals why a reader opened it.
 */
export const N1_CHECK_KIN_LINE = "Xem thêm khóa Tán crush kiểu tử tế";

export const O1_TAN_CRUSH_GATE =
  "Khóa này dành cho người từ 18 tuổi. Bạn đọc bài ranh giới trước rồi mới mở các bài sau.";

export const P2_HEAVY_SUPPORT =
  "Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp.";

/**
 * Neutral export filenames for "Bạn đáp câu nào?" share cards (B9).
 * Never include lesson IDs, course names, or sensitive topics.
 */
export const WHICH_REPLY_FILENAMES = {
  card1: "la-lanh-the-hoc-1.svg",
  card2: "la-lanh-the-hoc-2.svg",
} as const;

export const HOC_UI_COPY = {
  screenTitle: "Học cùng Lá",
  screenSubtitle: "Mỗi bài một ý nhỏ, đọc nhanh, thử khi bạn thấy sẵn sàng.",
  consentBadge: "Dùng trong lần mở này",
  consentHeading: "Bạn muốn Lá gợi ý bài theo cách nào?",
  noPersistenceNote: "Lá không lưu tiến độ học. Đóng màn này là đặt lại từ đầu.",
  lowMoodNote: "Hôm nay tâm trạng hơi thấp nên Lá chỉ mở phần đọc, tạm ẩn việc thử.",
  generalModeBanner: "Bạn đang học bài chung. Lá không dùng lá số, tâm trạng hay ba lô.",
  personalizedModeBanner: "Lá đang gợi ý bài trong lần mở này theo lựa chọn của bạn.",
  unlockHint: "Đánh dấu đã đọc bài 1 (Ranh giới) để mở các bài sau.",
  markReadBtn: "Mình đã đọc bài ranh giới",
  markedReadLabel: "Đã đọc trong lần mở này",
  lockedLabel: "Cần đọc bài 1 trước",
  coreIdeaHeading: "Ý chính",
  dialogueHeading: "Lá gợi ý câu nói",
  avoidLabel: "Nên tránh",
  trySayingLabel: "Nên nói",
  trialHeading: "Một việc thử nhỏ (tùy chọn)",
  switchTrialBtn: "Đổi việc khác",
  skipTrialBtn: "Chưa sẵn sàng, để sau",
  trialSkippedNote: "Không sao cả, bài này vẫn đủ mà không cần thử ngay.",
  selfCheckHeading: "Tự chấm nhanh (không lưu)",
  selfCheckButtons: {
    done: "Làm rồi",
    shy: "Ngại quá",
    notYet: "Chưa thử",
  },
  selfCheckReply: {
    done: "Ghi nhận trong lần mở này thôi: bạn đã thử một bước nhỏ rồi.",
    shy: "Ngại là bình thường. Bạn có thể dừng ở phần đọc thôi.",
    notYet: "Chưa thử cũng ổn. Khi nào sẵn sàng hãy xem lại.",
  },
  sourceHeading: "Ý này lấy từ đâu & dùng được tới đâu",
  popularBookBadge: "Sách phổ thông, không phải nghiên cứu",
  rejectionRedirectLabel: "Nếu đang buồn vì bị từ chối: chuyển sang Chỉ cần được nghe",
  rejectionRedirectBtn: "Chỉ cần được nghe",
  astrologyHeading: "Kiểu thử bạn muốn chọn (tùy chọn)",
  astrologyHelper: "Bạn tự chọn kiểu thử. Lá số không chọn thay, không xem hợp với người khác và không đoán tương lai.",
  astrologyToggleLabel: "Lá số nói gì về kiểu này",
  astrologyNoteTemplate:
    "Đây chỉ là góc nhìn tham khảo theo cách xem chiêm tinh phổ thông, không chứng minh kiểu này hợp với bạn. Bạn thấy dễ chịu thì thử, không thì chọn kiểu khác.",
  backToCoursesBtn: "Đổi bài khác",
  shareCardHeading: "Bạn đáp câu nào?",
  shareCardIntro: "Hai tấm thẻ trung tính để gửi cho bạn bè cùng đoán. Không hiện tên khóa học hay dữ liệu cá nhân.",
  downloadCard1Btn: "Tải thẻ 1 (tình huống)",
  downloadCard2Btn: "Tải thẻ 2 (lời giải)",
  sessionProgressLabel: "Chỉ tính trong lần mở này",
  booksHeading: "Đọc thêm (sách phổ thông, không phải nghiên cứu)",
} as const;
