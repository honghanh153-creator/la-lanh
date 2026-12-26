/**
 * Track A2 — 4 course groups totaling 28 structured lessons:
 * - backpack-8: 8 lessons matched to backpack topics
 * - tan-crush: 7 lessons ("Tán crush kiểu tử tế", 18+, Lesson 1 always unlocked first)
 * - tu-tin: 7 lessons ("Tự tin hơn")
 * - ket-ban: 6 lessons ("Kết bạn ở chỗ mới")
 *
 * All copy is plain Vietnamese, zero manipulation, zero promises of outcomes,
 * and zero assumptions about money or family context.
 * Lesson IDs are internal only and must never appear in URLs, logs, or filenames.
 */

export type CourseId = "backpack-8" | "tan-crush" | "tu-tin" | "ket-ban";

export type BackpackTopic =
  | "tim-viec"
  | "do-an-thi"
  | "nha"
  | "tien"
  | "ca-lam"
  | "sep-cho-lam"
  | "phong-tro-ket-ban"
  | "so-sanh";

export type PracticeStyle = "hoi-vui" | "ke-chuyen" | "ru-lam-chung";

export interface PracticeStyleOption {
  id: PracticeStyle;
  label: string;
  description: string;
  astrologyReflection: string;
}

export interface LessonDialogue {
  avoid: string;
  trySaying: string;
}

export interface Lesson {
  /** Internal identifier only — never place in URL, query, log, or filename. */
  id: string;
  courseId: CourseId;
  order: number;
  title: string;
  coreIdea: string;
  dialogue: LessonDialogue;
  /** At least 2 optional small actions so [Đổi việc khác] switches cleanly. */
  trials: readonly [string, string, ...string[]];
  noOneToTextNote?: string;
  sourceNote: string;
  isPopularBook?: boolean;
  heavyTopicFooter?: boolean;
  requiresLessonOne?: boolean;
  supportsRejectionRedirect?: boolean;
  backpackTopic?: BackpackTopic;
}

export interface CourseGroup {
  id: CourseId;
  title: string;
  subtitle: string;
  badge: string;
  ageGate?: string;
}

export interface RecommendedBook {
  title: string;
  author: string;
  reason: string;
}

export const COURSE_GROUPS: readonly CourseGroup[] = [
  {
    id: "backpack-8",
    title: "Theo chuyện trong ba lô",
    subtitle: "8 bài ngắn khớp 8 chủ đề đời thường sinh viên và người mới đi làm.",
    badge: "8 bài",
  },
  {
    id: "tan-crush",
    title: "Tán crush kiểu tử tế",
    subtitle: "Học mở lời rõ ý, tôn trọng ranh giới và chấp nhận câu trả lời không.",
    badge: "18+ · 7 bài",
    ageGate: "18+",
  },
  {
    id: "tu-tin",
    title: "Tự tin hơn",
    subtitle: "Bớt tự soi quá kỹ, nói với mình tử tế và bước từng bậc nhỏ.",
    badge: "7 bài",
  },
  {
    id: "ket-ban",
    title: "Kết bạn ở chỗ mới",
    subtitle: "Làm quen từ nhịp gặp lặp lại, lời cảm ơn và những buổi hẹn nhỏ.",
    badge: "6 bài",
  },
];

export const BACKPACK_TOPIC_LABELS: Readonly<Record<BackpackTopic, string>> = {
  "tim-viec": "Tìm việc / phỏng vấn",
  "do-an-thi": "Đồ án / thi",
  nha: "Nhà",
  tien: "Tiền",
  "ca-lam": "Ca làm",
  "sep-cho-lam": "Sếp / chỗ làm",
  "phong-tro-ket-ban": "Phòng trọ / kết bạn",
  "so-sanh": "So mình với người khác",
};

export const PRACTICE_STYLE_OPTIONS: readonly PracticeStyleOption[] = [
  {
    id: "hoi-vui",
    label: "Hỏi vui",
    description: "Mở lời bằng một câu hỏi nhẹ về thứ đang diễn ra trước mắt.",
    astrologyReflection:
      "Người xem chiêm tinh thường gắn yếu tố Khí hoặc Sao Thủy nổi bật với kiểu nói chuyện hay hỏi. Bạn thấy hợp thì thử, không thì chọn kiểu khác.",
  },
  {
    id: "ke-chuyen",
    label: "Kể chuyện",
    description: "Kể một chi tiết nhỏ, thật về mình rồi để người kia chia sẻ nếu muốn.",
    astrologyReflection:
      "Người xem chiêm tinh thường gắn yếu tố Nước hoặc Mặt Trăng với kiểu trò chuyện chia sẻ cảm nhận. Đây chỉ là góc nhìn tham khảo, không chứng minh điều gì về bạn.",
  },
  {
    id: "ru-lam-chung",
    label: "Rủ làm chung",
    description: "Đề nghị một việc cụ thể, ngắn gọn và có lối lui rõ ràng.",
    astrologyReflection:
      "Người xem chiêm tinh thường gắn yếu tố Lửa hoặc Đất với kiểu bắt tay vào việc cụ thể. Bạn luôn tự chọn kiểu nào thấy thoải mái nhất.",
  },
];

export const LESSONS: readonly Lesson[] = [
  // --- Group 1: 8 backpack-matched lessons ---
  {
    id: "learn.ba-lo.01",
    courseId: "backpack-8",
    order: 1,
    backpackTopic: "tim-viec",
    title: "Phỏng vấn đỡ run",
    coreIdea:
      "Nhiều người run trước buổi phỏng vấn, nhưng người ngồi đối diện thường chú ý vào câu trả lời của bạn hơn là chuyện bạn run.",
    dialogue: {
      avoid: "Em không có kinh nghiệm gì ạ.",
      trySaying: "Mình chưa đi làm chính thức, nhưng mình đã làm một đồ án nhóm bốn người và lo phần lịch.",
    },
    trials: [
      "Chọn một lúc trong hôm nay, ví dụ lúc rửa mặt xong, rồi nói to câu giới thiệu ngắn của bạn một lần.",
      "Viết ra giấy riêng một việc bạn từng làm xong trong nhóm hoặc ca học để nhớ khi cần trả lời.",
    ],
    sourceNote:
      "Nguồn: Gilovich, Medvec & Savitsky (2000) về hiệu ứng đèn chiếu; Savitsky & Gilovich (2003) về cảm giác người khác nhìn thấu cơn run; Gollwitzer (1999) về đặt lúc cụ thể. Giới hạn: chỉ kiểm bản ghi xuất bản; không hứa kết quả phỏng vấn.",
  },
  {
    id: "learn.ba-lo.02",
    courseId: "backpack-8",
    order: 2,
    backpackTopic: "do-an-thi",
    title: "Chia nhỏ đồ án và bài thi",
    coreIdea:
      "Khi việc quá lớn, chọn đúng một mẩu làm trong mười lăm phút thường dễ bắt đầu hơn là cố làm xong cả bài.",
    dialogue: {
      avoid: "Còn cả đống chưa làm, giờ bắt đầu cũng vô ích.",
      trySaying: "Tối nay mình chỉ mở dàn ý và viết xong ba gạch đầu dòng đầu tiên thôi.",
    },
    trials: [
      "Đặt hẹn giờ 15 phút cho một việc nhỏ nhất trong đồ án hoặc đề cương, hết giờ thì nghỉ.",
      "Chọn một câu hỏi ôn tập dễ nhất rồi tự giải thích lại thành một câu ngắn trên giấy riêng.",
    ],
    sourceNote:
      "Nguồn: Gollwitzer & Sheeran (2006) về kế hoạch nếu… thì… và chia bước hành động. Giới hạn: phân tích tổng hợp năm 2024 cho thấy mức hiệu quả khi chỉnh sai lệch nhỏ hơn ước tính ban đầu.",
  },
  {
    id: "learn.ba-lo.03",
    courseId: "backpack-8",
    order: 3,
    backpackTopic: "nha",
    title: "Khi chuyện ở nhà làm bạn nặng lòng",
    coreIdea:
      "Bạn có thể giữ khoảng thở cho mình khi câu chuyện về nhà trở nên căng, và không bắt buộc phải giải quyết mọi thứ ngay lập tức.",
    dialogue: {
      avoid: "Mình cứ phải gồng cho xong, không ai hiểu mình đâu.",
      trySaying: "Hôm nay mình đang hơi mệt nên mình xin trả lời chuyện này vào cuối tuần nhé.",
    },
    trials: [
      "Nếu thấy căng sau một cuộc trò chuyện, cất điện thoại ra xa trong mười phút và uống một ngụm nước.",
      "Nhắn hoặc kể chuyện với một người bạn tin cậy, hoặc tự ghi ngắn ra giấy riêng nếu chưa muốn kể ai.",
    ],
    noOneToTextNote:
      "Nếu lúc này bạn chưa có ai để kể, không sao cả. Bạn chỉ cần nghỉ ngơi một lúc ở góc yên tĩnh.",
    heavyTopicFooter: true,
    sourceNote:
      "Nguồn: Chuẩn giọng đời thường nội bộ Lá Lành (không giả định hoàn cảnh gia đình hay khuyên gọi về bố mẹ) kết hợp ý tự chăm sóc cảm xúc chung từ Neff & Ferrari et al. (2019). Giới hạn: bài không thay thế tư vấn gia đình hoặc hỗ trợ chuyên môn.",
  },
  {
    id: "learn.ba-lo.04",
    courseId: "backpack-8",
    order: 4,
    backpackTopic: "tien",
    title: "Nói rõ giới hạn chi tiêu của mình",
    coreIdea:
      "Nói trước mức chỗ hẹn phù hợp với kế hoạch của bạn thường dễ chịu hơn là đi rồi mới lo, và bạn không cần giải thích số tiền.",
    dialogue: {
      avoid: "Tùy bạn thôi, chỗ nào cũng được (nhưng trong lòng đang lo).",
      trySaying: "Tuần này mình muốn chọn chỗ nhẹ nhàng hơn, mình gặp nhau ở quán nước gần công viên nhé.",
    },
    trials: [
      "Thử nghĩ sẵn một câu ngắn để gợi ý chỗ gặp hợp với kế hoạch chi tiêu bạn tự đặt.",
      "Trước khi đồng ý một buổi hẹn phát sinh, cho mình năm phút xem lại lịch và mức tự định.",
    ],
    sourceNote:
      "Nguồn: Quy tắc lằn ranh đỏ Lá Lành (không hỏi số tiền, không giả định thiếu hay dư tiền) và ý giao tiếp rõ nhu cầu từ sách phổ thông Nonviolent Communication (Marshall Rosenberg). Giới hạn: sách phổ thông, không phải nghiên cứu lâm sàng hoặc tư vấn tài chính.",
  },
  {
    id: "learn.ba-lo.05",
    courseId: "backpack-8",
    order: 5,
    backpackTopic: "ca-lam",
    title: "Nhắn đổi ca hoặc xin nghỉ gọn gàng",
    coreIdea:
      "Tin nhắn xin đổi ca rõ thời gian và có phương án gợi ý thường dễ được phản hồi hơn tin nhắn quá dài hoặc xin lỗi liên tục.",
    dialogue: {
      avoid: "Em xin lỗi nhiều lắm, chắc em làm phiền mọi người quá nhưng em mệt thật sự ạ.",
      trySaying: "Mình cần xin nghỉ ca tối thứ Năm do bận việc cá nhân. Mình có thể đổi sang ca sáng thứ Bảy nếu còn trống.",
    },
    trials: [
      "Đọc lại câu mẫu ở trên và thay thời gian bằng lịch ca thật trong đầu bạn, không cần gửi nếu chưa cần.",
      "Trước khi vào ca dài, chọn sẵn một việc nghỉ ngắn năm phút giữa giờ để thả lỏng vai.",
    ],
    sourceNote:
      "Nguồn: Quy tắc viết rõ ràng của Lá Lành và ý đặt khung trước khi giao tiếp từ sách phổ thông Nonviolent Communication (Marshall Rosenberg). Giới hạn: không bảo đảm quản lý sẽ duyệt lịch đổi ca.",
  },
  {
    id: "learn.ba-lo.06",
    courseId: "backpack-8",
    order: 6,
    backpackTopic: "sep-cho-lam",
    title: "Hỏi lại khi việc giao chưa rõ",
    coreIdea:
      "Hỏi lại một câu cụ thể ngay lúc nhận việc thường đỡ áp lực hơn là đoán ý sếp rồi làm sai hướng.",
    dialogue: {
      avoid: "Dạ vâng em hiểu rồi ạ (nhưng vẫn chưa chắc nên ưu tiên phần nào).",
      trySaying: "Để em làm đúng ý anh/chị, phần nào cần gửi trước 5 giờ chiều nay và phần nào để sang mai ạ?",
    },
    trials: [
      "Trong lần nhận việc tiếp theo, hỏi lại đúng một thông tin còn mơ hồ như hạn gửi hoặc định dạng.",
      "Ghi ba việc ưu tiên nhất ra giấy riêng trước khi bắt đầu buổi làm để khỏi bị cuốn theo tin nhắn lẻ.",
    ],
    sourceNote:
      "Nguồn: Hướng dẫn giao tiếp rõ yêu cầu từ sách phổ thông Nonviolent Communication (Marshall Rosenberg) và kỹ năng đặt câu hỏi làm rõ thông tin. Giới hạn: sách phổ thông, không thay thế chính sách tại nơi làm việc cụ thể.",
  },
  {
    id: "learn.ba-lo.07",
    courseId: "backpack-8",
    order: 7,
    backpackTopic: "phong-tro-ket-ban",
    title: "Thỏa thuận nhỏ với bạn cùng phòng",
    coreIdea:
      "Nói sớm về một thói quen nhỏ gây vướng thường giữ hòa khí tốt hơn là im lặng chịu đựng rồi bùng nổ một lần.",
    dialogue: {
      avoid: "Mấy người ở đây lúc nào cũng ồn, chẳng biết ý tứ gì cả.",
      trySaying: "Tối thứ Tư mình thi sớm nên sau 11 giờ nếu được thì tụi mình hạ nhỏ tiếng một chút nhé.",
    },
    trials: [
      "Chọn một điều nhỏ dễ thỏa thuận nhất trong phòng và nói theo khung: việc cụ thể + giờ cụ thể.",
      "Nếu chưa quen ai cùng dãy trọ, chỉ cần gật đầu chào một lần khi gặp ở hành lang.",
    ],
    noOneToTextNote:
      "Chưa thân với ai ở chỗ trọ là chuyện bình thường. Quen mặt trước, nói chuyện sau cũng đủ.",
    sourceNote:
      "Nguồn: Ý mô tả hành vi thay vì phán xét từ sách phổ thông Nonviolent Communication (Marshall Rosenberg). Giới hạn: sách phổ thông; mỗi phòng trọ và mối quan hệ có hoàn cảnh khác nhau.",
  },
  {
    id: "learn.ba-lo.08",
    courseId: "backpack-8",
    order: 8,
    backpackTopic: "so-sanh",
    title: "Khi hay so mình với người khác",
    coreIdea:
      "Bạn thường thấy bản dựng đẹp nhất của người khác nhưng lại thấy trọn vẹn những lúc loay hoay của chính mình.",
    dialogue: {
      avoid: "Bằng tuổi mình người ta giỏi hết rồi, mình chẳng bằng ai.",
      trySaying: "Mỗi người đi một nhịp khác nhau. Hôm nay mình chỉ cần làm xong một việc nhỏ của mình thôi.",
    },
    trials: [
      "Khi thấy mình đang lướt mạng và tự chạnh lòng, úp điện thoại xuống năm phút rồi làm một việc bình thường.",
      "Chọn một việc tuần này bạn đã làm ổn hơn tuần trước, dù rất nhỏ, và tự gật đầu ghi nhận.",
    ],
    sourceNote:
      "Nguồn: Neff (tự trắc ẩn) và phân tích tổng hợp Ferrari et al. (2019) về tự nói chuyện tử tế với bản thân. Giới hạn: nghiên cứu cho thấy lợi ích chung cho cảm xúc, không hứa làm biến mất cảm giác chạnh lòng ngay lập tức.",
  },

  // --- Group 2: Khóa 1 — Tán crush kiểu tử tế (18+, 7 lessons) ---
  {
    id: "learn.tan-crush.01",
    courseId: "tan-crush",
    order: 1,
    title: "Ranh giới trước khi mở lời",
    coreIdea:
      "Im lặng, né tránh hay chỉ trả lời xã giao chưa phải lời mời nói tiếp; không mở lời với người đang say, dưới 18 tuổi, người đang phục vụ bạn hoặc lệ thuộc vào bạn.",
    dialogue: {
      avoid: "Họ chưa trả lời chắc đang ngại thôi, nhắn thêm vài câu hỏi xem sao.",
      trySaying: "Mình hiểu, cảm ơn bạn đã nói thẳng. Khi nào rảnh hoặc cần thì bạn nhắn mình nhé.",
    },
    trials: [
      "Đọc lại câu dừng gọn gàng ở trên để quen tay khi cần tôn trọng ranh giới.",
      "Trước khi mở lời với ai, tự hỏi một câu: người kia có thể dễ dàng nói không với mình lúc này không?",
    ],
    heavyTopicFooter: true,
    sourceNote:
      "Nguồn: Kitzinger & Frith (1999) về cách người ta thể hiện lời từ chối trong hội thoại. Giới hạn: chỉ kiểm bản ghi xuất bản; không đoán ý cụ thể của người bạn đang nghĩ tới. Dòng người say, dưới 18 tuổi, phục vụ hoặc phụ thuộc theo quy tắc an toàn nội bộ.",
  },
  {
    id: "learn.tan-crush.02",
    courseId: "tan-crush",
    order: 2,
    requiresLessonOne: true,
    title: "Không ai soi bạn kỹ như bạn nghĩ",
    coreIdea:
      "Khi lúng túng trước người mình thích, người trong cuộc thường đoán số người để ý cao hơn thực tế (nghiên cứu chiếc áo gây ngượng: đoán khoảng nửa phòng, thực tế khoảng một phần tư).",
    dialogue: {
      avoid: "Nãy mình nói vấp một chữ, chắc họ thấy mình kém duyên lắm rồi.",
      trySaying: "Nói vấp một chút là chuyện bình thường. Người kia chắc còn đang nghĩ chuyện của họ nữa.",
    },
    trials: [
      "Làm một điều nhỏ hơi khác thường nhưng an toàn, ví dụ gọi món đồ uống mới hoặc hỏi tên quán.",
      "Khi thấy mình đang tua lại một câu nói vấp, nhìn quanh xem có ai thật sự còn chú ý tới chuyện đó không.",
    ],
    sourceNote:
      "Nguồn: Gilovich, Medvec & Savitsky (2000), Journal of Personality and Social Psychology 78(2), 211–222. Giới hạn: kết quả đo trong nhóm sinh viên đại học và tình huống phòng thí nghiệm, không khẳng định mọi hoàn cảnh đều giống hệt.",
  },
  {
    id: "learn.tan-crush.03",
    courseId: "tan-crush",
    order: 3,
    requiresLessonOne: true,
    title: "Có thể bạn đang tự chấm mình quá khắt khe",
    coreIdea:
      "Sau khi trò chuyện, người ta thường đánh giá thấp mức người kia thấy dễ chịu khi nói chuyện với mình.",
    dialogue: {
      avoid: "Mình nói chuyện nhạt quá, chắc nãy giờ họ chán muốn đi về.",
      trySaying: "Mình không biết họ nghĩ gì cụ thể, nhưng ít ra hôm nay mình đã giữ được một cuộc trò chuyện lịch sự.",
    },
    trials: [
      "Sau một cuộc trò chuyện bình thường, ghi nhận trong đầu đúng một điều bạn đã làm ổn. Không đi dò dấu hiệu thích hay không.",
      "Hỏi nhẹ một người quen đáng tin xem có điều gì dễ thương trong cuộc trò chuyện gần nhất của bạn không.",
    ],
    sourceNote:
      "Nguồn: Boothby et al. (2018), khoảng cách thiện cảm khi trò chuyện (liking gap). Giới hạn: nghiên cứu đo thiện cảm trò chuyện nói chung, không phải chuyện người kia có thích bạn theo kiểu yêu đương hay không.",
  },
  {
    id: "learn.tan-crush.04",
    courseId: "tan-crush",
    order: 4,
    requiresLessonOne: true,
    title: "Hỏi tiếp một câu",
    coreIdea:
      "Hỏi tiếp đúng một câu về điều người kia vừa kể giúp họ thấy được lắng nghe, miễn là bạn cũng chia sẻ lại đôi chút để không giống tra hỏi.",
    dialogue: {
      avoid: "Bạn làm ở đâu? Lương sao? Có người yêu chưa? Nhà mấy anh em?",
      trySaying: "Nghe bạn kể đoạn làm nhóm thú vị thật, phần nào làm bạn nhớ nhất vậy?",
    },
    trials: [
      "Trong một cuộc trò chuyện hôm nay, thử hỏi tiếp đúng một câu bám theo chi tiết người kia vừa nói.",
      "Sau khi hỏi một câu, chia sẻ ngắn một ý thật của mình để cuộc nói chuyện có qua có lại.",
    ],
    sourceNote:
      "Nguồn: Huang et al. (2017) về hỏi tiếp trong hội thoại. Giới hạn: phần kết luận ở buổi hẹn tốc độ đã có người phân tích lại và phản biện; hỏi dồn không kể về mình sẽ giống tra hỏi.",
  },
  {
    id: "learn.tan-crush.05",
    courseId: "tan-crush",
    order: 5,
    requiresLessonOne: true,
    title: "Kể một chút về mình, từng nấc",
    coreIdea:
      "Sự thân thiết thường đi lên từng bước khi hai người lần lượt kể những điều thật ở mức vừa phải, không ép nhau kể chuyện riêng tư.",
    dialogue: {
      avoid: "Bạn kể bí mật buồn nhất đời bạn đi, mình cũng kể hết nỗi khổ của mình ngay bây giờ.",
      trySaying: "Mình hơi hay quên đường mỗi khi đi quán mới, nên hay đi sớm năm phút. Còn bạn thì sao?",
    },
    trials: [
      "Kể một sở thích nhỏ hoặc thói quen vô hại của bạn khi cuộc trò chuyện đã thoải mái.",
      "Nếu người kia chỉ kể ở mức nông, giữ nguyên mức đó và không hỏi sâu thêm.",
    ],
    sourceNote:
      "Nguồn: Aron et al. (1997) về tự bộc lộ dần dần theo cặp câu hỏi. Giới hạn: nghiên cứu gốc làm với người lạ trong phòng thí nghiệm; ngoài đời mỗi người có nhịp thoải mái khác nhau.",
  },
  {
    id: "learn.tan-crush.06",
    courseId: "tan-crush",
    order: 6,
    requiresLessonOne: true,
    title: "Mở lời bằng thứ đang ở trước mắt",
    coreIdea:
      "Người ta hay đoán sai rằng người lạ không muốn trò chuyện; một câu ngắn về hoàn cảnh chung trước mắt thường tự nhiên và dễ đáp lại.",
    dialogue: {
      avoid: "Mình biết bạn đang định nói gì rồi, câu mở đầu của mình sẽ làm bạn nhớ mãi.",
      trySaying: "Trời hôm nay mát hơn hẳn hôm qua nhỉ, không biết buổi chiều có mưa không.",
    },
    trials: [
      "Quan sát một chi tiết chung quanh chỗ bạn đứng (thời tiết, món nước, lịch học) và nghĩ ra một câu mở lời ngắn.",
      "Nếu người kia đeo tai nghe hoặc nhìn bận, tôn trọng khoảng riêng và không bắt chuyện.",
    ],
    sourceNote:
      "Nguồn: Epley & Schroeder (2014) về việc đánh giá thấp sự cởi mở của người lạ khi bắt chuyện ngắn. Giới hạn: khảo sát ở bối cảnh di chuyển công cộng nước ngoài, không áp dụng khi người kia đang mệt hoặc né tránh.",
  },
  {
    id: "learn.tan-crush.07",
    courseId: "tan-crush",
    order: 7,
    requiresLessonOne: true,
    heavyTopicFooter: true,
    supportsRejectionRedirect: true,
    title: "Rủ một việc cụ thể, có lối lui và khi họ nói không",
    coreIdea:
      "Nói rõ lời mời kèm lối lui để họ dễ từ chối; khi họ nói không thì dừng lại, và tự nói với mình tử tế thay vì tự trách.",
    dialogue: {
      avoid: "Tối nay bạn phải đi nhé, không trả lời là coi như hết cơ hội đấy.",
      trySaying: "Thứ Bảy mình định ghé tiệm sách gần công viên. Bạn thích đi chung thì nhắn mình, bận thì hôm khác cũng vui nha.",
    },
    trials: [
      "Tập nói một câu nhận lời từ chối nhẹ nhàng: 'Mình hiểu, cảm ơn bạn đã nói thẳng.'",
      "Nếu thấy buồn sau khi bị từ chối, chọn một cách tự nói với mình như nói với người bạn thân.",
    ],
    sourceNote:
      "Nguồn: Ferrari et al. (2019) về tự trắc ẩn với cảm xúc nói chung. Giới hạn: bài không hứa giúp vượt qua nhanh hơn hay làm hết buồn trong vài phút; tôn trọng ranh giới đáng trân trọng ngang với việc dám mở lời.",
  },

  // --- Group 3: Khóa 2 — Tự tin hơn (7 lessons) ---
  {
    id: "learn.tu-tin.01",
    courseId: "tu-tin",
    order: 1,
    title: "Không ai soi bạn kỹ như bạn nghĩ",
    coreIdea:
      "Khi bạn lúng túng trước người khác, bạn thường thấy chuyện đó rõ hơn họ rất nhiều.",
    dialogue: {
      avoid: "Hôm nay mình nói vấp trong buổi họp, chắc ai cũng nhớ mãi chuyện đó.",
      trySaying: "Mình nhớ rõ vì là chuyện của mình thôi; điều đó không có nghĩa ai cũng đang soi từng chữ.",
    },
    trials: [
      "Hôm nay, lúc thấy mình lúng túng, nhìn quanh xem có ai thật sự đang nhìn không. Không muốn thì bỏ qua, bài vẫn đủ.",
      "Nhớ lại một lần người khác nói vấp tuần trước xem bạn còn nhớ rõ không.",
    ],
    noOneToTextNote:
      "Chưa có ai để kể thì không sao. Bạn không cần nhắn cho ai; nghĩ lại trong đầu hoặc ghi một dòng vào giấy riêng là đủ.",
    sourceNote:
      "Nguồn: Gilovich, Medvec & Savitsky (2000), Journal of Personality and Social Psychology 78(2), 211–222. Giới hạn: chỉ kiểm bản ghi xuất bản và tóm tắt; chưa kiểm trên nhóm người Việt và không hứa gì về tình huống cụ thể của bạn.",
  },
  {
    id: "learn.tu-tin.02",
    courseId: "tu-tin",
    order: 2,
    title: "Nói với mình như nói với bạn thân",
    coreIdea:
      "Khi làm chưa như ý, đổi giọng tự mắng sang giọng bạn nói với người bạn thân thường giúp bớt nặng đầu hơn.",
    dialogue: {
      avoid: "Sao mình dở thế này, chuyện đơn giản vậy mà cũng làm hỏng.",
      trySaying: "Hôm nay làm chưa trọn rồi, nhưng ai cũng có lúc vấp. Nghỉ chút rồi làm lại từng bước.",
    },
    trials: [
      "Khi phát hiện một câu tự trách, viết lại câu đó như thể đang an ủi một người bạn thân.",
      "Thử đặt tay lên ngực hoặc hít chậm hai nhịp rồi nói một câu nhẹ hơn với chính mình.",
    ],
    sourceNote:
      "Nguồn: Neff về tự trắc ẩn và phân tích tổng hợp Ferrari et al. (2019). Giới hạn: hiệu quả tùy người và mức độ khó chịu; không thay thế hỗ trợ chuyên môn khi căng thẳng kéo dài.",
  },
  {
    id: "learn.tu-tin.03",
    courseId: "tu-tin",
    order: 3,
    title: "Bậc thang việc ngại",
    coreIdea:
      "Bạn có thể xếp các việc khiến mình ngại từ dễ nhất đến khó hơn, rồi chỉ thử bậc thấp nhất khi thấy đủ sức.",
    dialogue: {
      avoid: "Mình phải hết run ngay hôm nay và đứng nói trước cả lớp mới được.",
      trySaying: "Hôm nay mình chỉ tập bậc dễ nhất: hỏi một câu ngắn với người ngồi cạnh thôi.",
    },
    trials: [
      "Nghĩ ra ba bậc nhỏ cho một việc hơi ngại (dễ nhất, vừa vừa, khó hơn) và chọn tạm bậc một.",
      "Nếu hôm nay thấy chưa ổn, dừng lại ở bước tưởng tượng bậc dễ nhất cũng không sao.",
    ],
    heavyTopicFooter: true,
    sourceNote:
      "Nguồn: Hướng dẫn lâm sàng NICE về lo âu xã hội. Lưu ý rõ: người có lo âu xã hội nặng nên gặp chuyên gia; hướng dẫn NICE xếp trị liệu nhận thức hành vi (CBT) cá nhân là lựa chọn hàng đầu.",
  },
  {
    id: "learn.tu-tin.04",
    courseId: "tu-tin",
    order: 4,
    title: "Nếu… thì…",
    coreIdea:
      "Lên sẵn một câu kế hoạch đơn giản dạng nếu gặp tình huống X thì mình làm Y giúp đỡ ngập ngừng khi tới lúc.",
    dialogue: {
      avoid: "Để tới lúc đó tùy cơ ứng biến xem sao.",
      trySaying: "Nếu buổi họp hỏi tới phần của mình, thì mình sẽ đọc câu mở đầu đã ghi sẵn trước.",
    },
    trials: [
      "Đặt một câu nếu… thì… thật ngắn cho một việc nhỏ bạn sẽ gặp trong ngày mai.",
      "Chọn phương án rút lui lịch sự dạng nếu… thì… khi thấy mình bắt đầu quá tải.",
    ],
    sourceNote:
      "Nguồn: Gollwitzer & Sheeran (2006) về ý định thực hiện (implementation intentions). Giới hạn: tổng hợp năm 2024 sau khi hiệu chỉnh sai lệch cho thấy mức hiệu quả thực tế nhỏ hơn ước tính ban đầu.",
  },
  {
    id: "learn.tu-tin.05",
    courseId: "tu-tin",
    order: 5,
    title: "Ghi một lần mình làm được",
    coreIdea:
      "Nhớ lại những lần bạn đã tự xoay xở xong một việc thật là cách nuôi niềm tin vào năng lực của chính mình.",
    dialogue: {
      avoid: "Chắc hôm đó mình gặp may thôi, không phải do mình làm được đâu.",
      trySaying: "Hôm đó mình đã chọn chuẩn bị trước và hoàn thành đúng phần của mình.",
    },
    trials: [
      "Dùng các nút tự chấm bên dưới (không lưu) để ghi nhận một việc bạn vừa làm xong hôm nay.",
      "Nhớ lại một lần trước đây bạn từng nghĩ mình không làm được nhưng rồi vẫn qua.",
    ],
    sourceNote:
      "Nguồn: Thuyết tự tin vào năng lực (self-efficacy) của Albert Bandura. Giới hạn: ghi nhận ở màn này chỉ dùng nút trong lần mở hiện tại, Lá không lưu tiến độ.",
  },
  {
    id: "learn.tu-tin.06",
    courseId: "tu-tin",
    order: 6,
    title: "Đứng thẳng",
    coreIdea:
      "Thả lỏng vai và đứng thẳng có thể giúp bạn cảm thấy vững hơn đôi chút trong khoảnh khắc, dù không phải phép màu đổi tâm lý.",
    dialogue: {
      avoid: "Đứng tạo dáng hai phút là tự nhiên hết lo và thành công ngay.",
      trySaying: "Mình thử thả vai xuống và đứng thẳng để cảm nhận mặt đất vững hơn một chút.",
    },
    trials: [
      "Trước khi bước vào buổi gặp, thả lỏng hai vai và hít thở bình thường trong mười giây.",
      "Thử ngồi dựa lưng ngay ngắn khi đọc câu hỏi thay vì gù người nhìn sát màn hình.",
    ],
    sourceNote:
      "Nguồn: Ranehill et al. (2015). Giới hạn rõ: nghiên cứu lặp lại quy mô lớn không thấy thay đổi hormone và không thấy thay đổi ở các nhiệm vụ hành vi đã đo; không suy rộng sang mọi hành vi.",
  },
  {
    id: "learn.tu-tin.07",
    courseId: "tu-tin",
    order: 7,
    isPopularBook: true,
    title: "Không cần ai cũng thích mình",
    coreIdea:
      "Cố làm vừa lòng tất cả mọi người thường làm bạn kiệt sức; việc người khác nghĩ gì không hoàn toàn nằm trong tay bạn.",
    dialogue: {
      avoid: "Mình phải đồng ý hết mọi lời nhờ vả thì mọi người mới không ghét mình.",
      trySaying: "Mình lịch sự và tử tế phần mình, còn cảm nhận của mỗi người là phần của họ.",
    },
    trials: [
      "Thử nói không lịch sự với một việc nhỏ không nằm trong lịch của bạn tuần này.",
      "Khi bận lòng vì một ánh mắt lạnh, tự hỏi: điều này có thuộc quyền kiểm soát của mình không?",
    ],
    sourceNote:
      "Nguồn: Ý chung từ sách phổ thông Dám bị ghét (Ichiro Kishimi & Fumitake Koga). Lưu ý: sách phổ thông, không phải nghiên cứu lâm sàng.",
  },

  // --- Group 4: Khóa 3 — Kết bạn ở chỗ mới (6 lessons) ---
  {
    id: "learn.ket-ban.01",
    courseId: "ket-ban",
    order: 1,
    title: "Làm bạn cần thời gian ở bên nhau",
    coreIdea:
      "Chưa thân sau vài buổi là chuyện bình thường vì tình bạn cần thời gian ở bên nhau cộng dồn dần.",
    dialogue: {
      avoid: "Vào lớp mấy tuần rồi mà chưa có bạn thân, chắc mình khó gần lắm.",
      trySaying: "Quen mặt rồi nói chuyện ngắn trước cũng là bước đầu rồi, chưa thân ngay đâu sao.",
    },
    trials: [
      "Chọn một chỗ bạn sẽ gặp lại trong tuần này, nếu thấy ổn thì chào một người bằng một câu ngắn.",
      "Chỉ cần để ý xem ai hay có mặt cùng khung giờ với mình, chưa cần bắt chuyện ngay.",
    ],
    noOneToTextNote:
      "Chưa quen ai để nhắn thì chưa cần nhắn ai. Bạn chỉ cần ghé chỗ đó và quen mặt trước.",
    sourceNote:
      "Nguồn: Hall (2019), Journal of Social and Personal Relationships 36(4), 1278–1296. Mốc ước lượng từ quan sát trong kế hoạch: khoảng 40–60 giờ bạn xã giao, 80–100 giờ bạn thường, trên 200 giờ bạn thân. Lưu ý: đây chỉ là ước lượng, không phải chỉ tiêu; bản tóm tắt chưa xác nhận lại các con số giờ cụ thể.",
  },
  {
    id: "learn.ket-ban.02",
    courseId: "ket-ban",
    order: 2,
    title: "Lặp lại lịch cố định",
    coreIdea:
      "Ghé lại cùng một chỗ vào cùng khung giờ mỗi tuần giúp những người xung quanh dần quen mặt bạn một cách tự nhiên.",
    dialogue: {
      avoid: "Mỗi tuần đi một câu lạc bộ khác cho nhanh tìm được nhiều bạn.",
      trySaying: "Mình thử giữ đều lịch ngồi đọc sách hoặc tập thể dục cùng một chỗ vào tối thứ Ba.",
    },
    trials: [
      "Chọn một hoạt động nhỏ bạn sẵn sàng đi lại ba tuần liên tiếp ở cùng khung giờ.",
      "Gửi một cái gật đầu hoặc câu chào ngắn cho người từng gặp lại ở lịch cố định đó.",
    ],
    noOneToTextNote:
      "Bạn không cần phải quen sẵn ai mới được đi; lịch cố định giúp việc quen mặt diễn ra dần dần.",
    sourceNote:
      "Nguồn: Suy rộng thực hành từ nghiên cứu về thời gian tiếp xúc của Hall (2019). Giới hạn: lặp lại lịch tạo cơ hội gặp gỡ nhưng không bảo đảm sẽ thân ngay với một người cụ thể.",
  },
  {
    id: "learn.ket-ban.03",
    courseId: "ket-ban",
    order: 3,
    title: "Gửi một lời cảm ơn",
    coreIdea:
      "Người gửi lời cảm ơn thường đánh giá thấp mức vui của người nhận và đánh giá quá cao sự ngại ngùng.",
    dialogue: {
      avoid: "Thôi khỏi nhắn cảm ơn đâu, chuyện nhỏ xíu nhắn lại thấy ngượng lắm.",
      trySaying: "Cảm ơn bạn hôm nay đã chỉ mình chỗ nộp bài nhé, nhờ bạn mình đỡ loay hoay hẳn.",
    },
    trials: [
      "Gửi một câu cảm ơn ngắn cho một người vừa giúp bạn việc nhỏ trong tuần.",
      "Nói trực tiếp hai chữ cảm ơn kèm lý do cụ thể khi có dịp gặp lại.",
    ],
    noOneToTextNote:
      "Nếu tuần này chưa có dịp nhắn ai, bạn chỉ cần thử nói cảm ơn rõ ràng với một người bạn gặp thoáng qua.",
    sourceNote:
      "Nguồn: Kumar & Epley (2018) về việc người ta đánh giá thấp tác động tích cực của lời cảm ơn. Giới hạn: nghiên cứu đo cảm nhận sau một lần bày tỏ lòng biết ơn, không hứa tạo thành tình bạn lâu dài ngay.",
  },
  {
    id: "learn.ket-ban.04",
    courseId: "ket-ban",
    order: 4,
    title: "Rủ một việc nhỏ",
    coreIdea:
      "Rủ một việc ngắn, rõ giờ và dễ từ chối thường nhẹ nhàng hơn là rủ một buổi chơi dài khi hai người mới quen.",
    dialogue: {
      avoid: "Cuối tuần đi chơi cả ngày với mình nhé, đừng có từ chối đấy.",
      trySaying: "Trưa mai mình xuống căn tin ăn, bạn có muốn đi chung mười lăm phút không? Bận thì hôm khác nhé.",
    },
    trials: [
      "Nghĩ sẵn một lời rủ nhỏ không quá 20 phút ở ngay gần lớp học hoặc chỗ làm.",
      "Nếu người kia bận, đáp gọn: 'Không sao, lúc nào tiện mình rủ sau nhé.'",
    ],
    sourceNote:
      "Nguồn: Thiết kế nội dung giao tiếp rõ lối lui của Lá Lành dựa trên lằn ranh đỏ không gây áp lực. Giới hạn: lời rủ rõ lối lui giúp dễ chịu hơn, không bảo đảm người kia sẽ nhận lời.",
  },
  {
    id: "learn.ket-ban.05",
    courseId: "ket-ban",
    order: 5,
    title: "Chen vào một nhóm đã có sẵn",
    coreIdea:
      "Tham gia bằng cách đứng gần, nghe trước rồi góp một câu ngắn liên quan tới chủ đề thường dễ hơn là cố gây chú ý ngay.",
    dialogue: {
      avoid: "Im đi cả nhóm nghe mình kể chuyện này hay hơn nhiều!",
      trySaying: "Mình nghe mọi người đang nói về bài tập nhóm, chỗ đó mình cũng đang vướng, ngồi nghe cùng được không?",
    },
    trials: [
      "Ở buổi sinh hoạt tiếp theo, nghe một lượt chủ đề nhóm đang bàn trước khi nói một câu góp ý ngắn.",
      "Nếu nhóm đó đang đóng hoặc không thoải mái, cứ rời sang một hoạt động khác hợp nhịp hơn.",
    ],
    sourceNote:
      "Nguồn: Hướng dẫn thực hành xã hội cơ bản của Lá Lành (thiết kế sản phẩm, chưa có nghiên cứu thử nghiệm riêng cho bài này).",
  },
  {
    id: "learn.ket-ban.06",
    courseId: "ket-ban",
    order: 6,
    title: "Ở một mình mà không thấy cô đơn",
    coreIdea:
      "Có những ngày chưa có ai rảnh đi cùng là bình thường; dành một buổi nhỏ làm việc mình thích giúp bạn bớt phụ thuộc vào lịch của người khác.",
    dialogue: {
      avoid: "Hôm nay đi ăn một mình chắc ai nhìn vào cũng nghĩ mình đáng thương.",
      trySaying: "Chiều nay chưa có lịch với ai, mình tự ghé chỗ yên tĩnh uống ly nước và nghe nhạc mình thích.",
    },
    trials: [
      "Chọn một việc ngắn 20 phút bạn thấy dễ chịu khi làm một mình trong tuần này.",
      "Tập tách rõ hai ý: ở một mình là hoàn cảnh lúc đó, không phải nhãn đánh giá con người bạn.",
    ],
    noOneToTextNote:
      "Bài này viết riêng cho những lúc bạn chưa có ai rủ đi cùng. Bạn vẫn có thể có một buổi chiều dễ chịu.",
    sourceNote:
      "Nguồn: Ý phân tách việc tự chủ một mình khỏi sự tự đánh giá, theo hướng tự trắc ẩn (Neff; Ferrari et al., 2019). Giới hạn: nếu cảm giác cô đơn nặng kéo dài, nên tìm người tin cậy hoặc hỗ trợ chuyên môn.",
  },
];

/**
 * Reading list (Appendix C §B7): title, author, 1-line reason only.
 * Explicitly popular books, not clinical research.
 */
export const RECOMMENDED_BOOKS: readonly RecommendedBook[] = [
  {
    title: "Đắc nhân tâm",
    author: "Dale Carnegie",
    reason: "Gợi ý cách lắng nghe và trò chuyện lịch sự trong đời thường.",
  },
  {
    title: "Dám bị ghét",
    author: "Ichiro Kishimi & Fumitake Koga",
    reason: "Bàn về việc tách trách nhiệm cảm xúc của mình khỏi kỳ vọng người khác.",
  },
  {
    title: "Self-Compassion",
    author: "Kristin Neff",
    reason: "Giới thiệu cách nói chuyện dịu hơn với chính mình khi gặp chuyện chưa như ý.",
  },
  {
    title: "Nonviolent Communication",
    author: "Marshall B. Rosenberg",
    reason: "Khung diễn đạt nhu cầu rõ ràng mà không đổ lỗi hay ép buộc.",
  },
  {
    title: "Quiet",
    author: "Susan Cain",
    reason: "Nhìn nhận điểm mạnh của người ít nói trong môi trường ồn ào.",
  },
  {
    title: "Atomic Habits",
    author: "James Clear",
    reason: "Cách chia nhỏ thói quen để dễ bắt đầu lại khi bận hoặc nản.",
  },
];

export interface SelectLessonParams {
  consented: boolean;
  mood?: number | null;
  backpackTopic?: BackpackTopic | null;
  courseId?: CourseId | null;
  lessonOrder?: number;
}

export interface SelectLessonResult {
  lesson: Lesson;
  /** True when mood is low (<= 2) and user consented — reading-only mode. */
  hideTrial: boolean;
  /** True when mood or backpack topic influenced selection. */
  personalized: boolean;
  reason: "general" | "mood-reading-only" | "backpack-match" | "course-pick";
}

export function getLessonsByCourse(courseId: CourseId): Lesson[] {
  return LESSONS.filter((lesson) => lesson.courseId === courseId).sort(
    (a, b) => a.order - b.order,
  );
}

export function getLessonByBackpackTopic(topic: BackpackTopic): Lesson {
  const found = LESSONS.find((lesson) => lesson.backpackTopic === topic);
  if (found) return found;
  return LESSONS[0];
}

/**
 * Selects a lesson strictly honoring M1 consent:
 * - When consented === false, mood, astrology, and backpackTopic are ignored
 *   and a general lesson is returned with trials available.
 * - When consented === true and mood <= 2, hideTrial is true (reading-only).
 * - When consented === true and backpackTopic is provided (without an explicit
 *   non-backpack courseId), the matching backpack lesson is selected.
 */
export function selectLesson({
  consented,
  mood = null,
  backpackTopic = null,
  courseId = null,
  lessonOrder = 1,
}: SelectLessonParams): SelectLessonResult {
  if (!consented) {
    const safeCourse: CourseId =
      courseId && courseId !== "backpack-8" ? courseId : "tu-tin";
    const candidates = getLessonsByCourse(safeCourse);
    const chosen =
      candidates.find((lesson) => lesson.order === lessonOrder) ?? candidates[0];
    return {
      lesson: chosen,
      hideTrial: false,
      personalized: false,
      reason: "general",
    };
  }

  const isLowMood = typeof mood === "number" && mood <= 2;

  if (courseId) {
    const candidates = getLessonsByCourse(courseId);
    const chosen =
      (courseId === "backpack-8" && backpackTopic
        ? getLessonByBackpackTopic(backpackTopic)
        : candidates.find((lesson) => lesson.order === lessonOrder)) ??
      candidates[0];
    return {
      lesson: chosen,
      hideTrial: isLowMood,
      personalized: isLowMood || Boolean(courseId === "backpack-8" && backpackTopic),
      reason: isLowMood
        ? "mood-reading-only"
        : courseId === "backpack-8" && backpackTopic
          ? "backpack-match"
          : "course-pick",
    };
  }

  if (backpackTopic) {
    return {
      lesson: getLessonByBackpackTopic(backpackTopic),
      hideTrial: isLowMood,
      personalized: true,
      reason: isLowMood ? "mood-reading-only" : "backpack-match",
    };
  }

  const generalFallback = getLessonsByCourse("tu-tin")[0];
  return {
    lesson: generalFallback,
    hideTrial: isLowMood,
    personalized: isLowMood,
    reason: isLowMood ? "mood-reading-only" : "general",
  };
}
