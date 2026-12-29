/**
 * US-29 sentences. Every one mirrors apps/api/app/domains/content/copy_registry.json by id
 * (copy.test.ts keeps them equal) and is `pending` there until reviewed: the flag is off, so none
 * reaches a reader. The registry takes no placeholders, so a reply is built from whole sentences
 * and plain joining in composeReply.ts, never from a template with slots.
 *
 * The sentences are working text, not approved wording. Plain, short, concrete; no verse; no
 * future, no diagnosis, no "nên/phải" (AC-B20, R15).
 */
export const BACKPACK_COPY = {
  // Reply frame
  "web.backpack.reply.lead": "Hôm nay bạn đang gánh:",
  "web.backpack.reply.unnamed": "Chưa gọi tên được cũng không sao.",
  "web.backpack.reply.truth": "Lá đáp theo những nút bạn vừa chọn. Lá không đoán thêm và không giữ lại.",

  // Weight
  "web.backpack.weight.light.label": "Nhẹ",
  "web.backpack.weight.heavy.label": "Nặng",
  "web.backpack.weight.too_heavy.label": "Nặng quá",
  "web.backpack.weight.light.ack": "Bạn chọn mức Nhẹ, vậy mình đi nhẹ thôi.",
  "web.backpack.weight.heavy.ack": "Bạn chọn mức Nặng. Mệt là đúng, không phải do bạn yếu.",
  "web.backpack.weight.too_heavy.ack":
    "Bạn chọn mức Nặng quá. Hôm nay không cần làm hết.",

  // What the reader wants
  "web.backpack.want.listen.label": "Chỉ cần được nghe",
  "web.backpack.want.first_step.label": "Một bước đầu",
  "web.backpack.want.rest.label": "Được phép nghỉ",
  "web.backpack.want.listen.close": "Bạn chỉ cần được nghe. Lá nghe rồi.",
  "web.backpack.want.rest.close": "Bạn muốn được nghỉ. Hôm nay bạn được phép nghỉ.",

  // Offers
  "web.backpack.offer.heading": "Chọn một:",
  "web.backpack.offer.step.label": "Bước đầu thật",
  "web.backpack.offer.light.label": "Bản nhẹ",
  "web.backpack.offer.light_only": "Hôm nay chỉ có một việc nhỏ, không cần nói với ai.",

  // "Muốn nhờ ai đó nghe": only after the reader presses it (AC-B14). Holds no item.
  "web.backpack.listener.button": "Muốn nhờ ai đó nghe",
  "web.backpack.listener.sentence":
    "Mình đang hơi nặng lòng. Bạn nghe mình một chút được không, không cần khuyên gì cả.",
  "web.backpack.listener.nobody": "Không có ai lúc này cũng không sao.",

  // Ways out that go with a ready-made sentence (AC-B17). `parents` is a safety sentence: owner only.
  "web.backpack.exit.parents": "Nếu nói với nhà lúc này không an toàn, không cần gửi.",
  "web.backpack.exit.boss": "Nếu thấy khó nói trực tiếp, giữ câu này cho mình cũng được.",

  // Items. label = the button; short = how the reply names it; ack = the line that answers it; step = "Bước đầu thật";
  // light = "Bản nhẹ"; template = a sentence to copy.
  "web.backpack.item.coursework.label": "Đồ án, bài tập lớn",
  "web.backpack.item.coursework.short": "đồ án",
  "web.backpack.item.coursework.ack": "Đồ án là việc dài hơi, nặng cũng dễ hiểu.",
  "web.backpack.item.coursework.step": "Mở file đồ án, chỉ đặt tên các mục lớn (10 phút).",
  "web.backpack.item.coursework.light": "Chọn một phần của đồ án để nhìn lại, chỉ một phần.",
  "web.backpack.item.coursework.template":
    "Mình đang kẹt ở phần đồ án và muốn hỏi một câu. Lúc nào bạn rảnh cho mình hỏi nhé?",

  "web.backpack.item.exam.label": "Thi",
  "web.backpack.item.exam.short": "kỳ thi",
  "web.backpack.item.exam.ack": "Thi cử nhiều người thấy nặng, không riêng bạn.",
  "web.backpack.item.exam.step": "Mở tài liệu ôn, gạch ra ba chỗ mình ít chắc nhất (10 phút).",
  "web.backpack.item.exam.light": "Chọn một trang để đọc lại, chỉ một trang.",

  "web.backpack.item.job_search.label": "Tìm việc, phỏng vấn",
  "web.backpack.item.job_search.short": "chuyện tìm việc",
  "web.backpack.item.job_search.ack": "Tìm việc là chuyện lớn, bạn chọn nó là có lý do.",
  "web.backpack.item.job_search.step": "Mở hồ sơ xin việc, sửa đúng một dòng (10 phút).",
  "web.backpack.item.job_search.light": "Mở hồ sơ xin việc, chỉ đọc lại, chưa cần gửi.",

  "web.backpack.item.shift_work.label": "Ca làm, giờ giấc",
  "web.backpack.item.shift_work.short": "ca làm và giờ giấc",
  "web.backpack.item.shift_work.ack": "Ca làm và giờ giấc ảnh hưởng nhiều thứ, nặng cũng dễ hiểu.",
  "web.backpack.item.shift_work.step": "Viết ra các ca tuần này, đánh dấu ca nặng nhất (10 phút).",
  "web.backpack.item.shift_work.light": "Chọn một khoảng trong ngày chỉ để nghỉ, không làm gì.",
  "web.backpack.item.shift_work.template":
    "Anh chị ơi, em xin hỏi tuần này em có đổi được một ca không ạ? Nếu không đổi được em vẫn làm theo lịch.",

  "web.backpack.item.boss_pressure.label": "Áp lực từ sếp, chỗ làm",
  "web.backpack.item.boss_pressure.short": "áp lực ở chỗ làm",
  "web.backpack.item.boss_pressure.ack": "Áp lực ở chỗ làm là chuyện thật, đáng được ghi nhận.",
  "web.backpack.item.boss_pressure.step":
    "Viết một câu về việc đang bị giao dồn, chỉ để mình đọc (10 phút).",
  "web.backpack.item.boss_pressure.light": "Chọn một việc làm xong trước, các việc khác để sau.",
  "web.backpack.item.boss_pressure.template":
    "Em muốn hỏi anh chị việc nào cần làm trước trong tuần này ạ, để em sắp xếp cho đúng ý.",

  "web.backpack.item.side_job.label": "Việc làm thêm chen giờ học",
  "web.backpack.item.side_job.short": "làm thêm chen giờ học",
  "web.backpack.item.side_job.ack": "Làm thêm chen giờ học nhiều người thấy nặng, không riêng bạn.",
  "web.backpack.item.side_job.step": "Viết giờ học và giờ làm tuần này lên một tờ giấy (10 phút).",
  "web.backpack.item.side_job.light": "Chọn một buổi muốn xin bớt, chưa cần gửi.",
  "web.backpack.item.side_job.template":
    "Em xin phép bớt một tối trong mùa thi này ạ. Sau mùa thi em làm lại đủ ca.",

  "web.backpack.item.tuition.label": "Thiếu học phí hoặc tiền nhà",
  "web.backpack.item.tuition.short": "học phí hoặc tiền nhà",
  "web.backpack.item.tuition.ack": "Học phí hoặc tiền nhà là chuyện lớn, nặng cũng dễ hiểu.",
  "web.backpack.item.tuition.step": "Tìm xem có cách gia hạn hoặc trả góp không (10 phút).",
  "web.backpack.item.tuition.light": "Ghi ra số tiền và hạn, chỉ để mình nhìn thấy.",
  "web.backpack.item.tuition.template":
    "Em muốn hỏi có cách gia hạn hoặc trả góp khoản này không ạ? Em cần làm thủ tục gì và liên hệ ai?",

  "web.backpack.item.month_end.label": "Cuối tháng cạn",
  "web.backpack.item.month_end.short": "tiền cuối tháng",
  "web.backpack.item.month_end.ack": "Chuyện tiền cuối tháng nhiều người thấy nặng, không riêng bạn.",
  "web.backpack.item.month_end.step": "Ghi ba khoản phải trả trước, theo ngày (10 phút).",
  "web.backpack.item.month_end.light": "Chỉ nhìn số dư hôm nay, chưa tính gì thêm.",

  "web.backpack.item.family_money.label": "Phải gửi về nhà hoặc đang nợ",
  "web.backpack.item.family_money.short": "tiền gửi về nhà hoặc nợ",
  "web.backpack.item.family_money.ack": "Tiền gửi về nhà hoặc nợ là chuyện lớn, nặng cũng dễ hiểu.",
  "web.backpack.item.family_money.step": "Ghi một dòng: khoản nào có hạn gần nhất (10 phút).",
  "web.backpack.item.family_money.light": "Chưa tính toán, chỉ ghi lại một khoản vào ghi chú.",

  "web.backpack.item.parents_expect.label": "Bố mẹ kỳ vọng",
  "web.backpack.item.parents_expect.short": "kỳ vọng của bố mẹ",
  "web.backpack.item.parents_expect.ack": "Kỳ vọng của bố mẹ nhiều người thấy nặng, không riêng bạn.",
  "web.backpack.item.parents_expect.step":
    "Viết một điều bạn muốn bố mẹ hiểu, chỉ để mình đọc (10 phút).",
  "web.backpack.item.parents_expect.light": "Chọn một câu ngắn để nói khi cần, chưa cần nói bây giờ.",
  "web.backpack.item.parents_expect.template":
    "Con đang thấy áp lực. Con vẫn đang cố, và con muốn kể bố mẹ nghe một chút.",

  "web.backpack.item.stay_or_leave.label": "Về quê hay ở lại",
  "web.backpack.item.stay_or_leave.short": "về quê hay ở lại",
  "web.backpack.item.stay_or_leave.ack": "Về quê hay ở lại là chuyện lớn, nặng cũng dễ hiểu.",
  "web.backpack.item.stay_or_leave.step":
    "Viết hai cột: lý do về, lý do ở. Chỉ liệt kê, chưa chọn (10 phút).",
  "web.backpack.item.stay_or_leave.light": "Viết một lý do cho mỗi bên.",

  "web.backpack.item.tense_home.label": "Trong nhà đang căng",
  "web.backpack.item.tense_home.short": "chuyện trong nhà đang căng",
  "web.backpack.item.tense_home.ack": "Chuyện trong nhà đang căng là chuyện thật, đáng được ghi nhận.",
  "web.backpack.item.tense_home.light": "Tìm một chỗ yên trong ngày, ngồi năm phút, không cần nói gì.",

  "web.backpack.item.unsaid.label": "Có chuyện chưa dám nói",
  "web.backpack.item.unsaid.short": "chuyện chưa dám nói",
  "web.backpack.item.unsaid.ack": "Có chuyện chưa dám nói là chuyện thật, không cần nói ra lúc này.",
  "web.backpack.item.unsaid.light": "Uống một ly nước, ngồi yên năm phút.",

  "web.backpack.item.someone.label": "Một người làm mình nghĩ nhiều",
  "web.backpack.item.someone.short": "một người làm bạn nghĩ nhiều",
  "web.backpack.item.someone.ack": "Một người làm bạn nghĩ nhiều là chuyện nhiều người từng gặp.",
  "web.backpack.item.someone.step":
    "Viết điều mình muốn nói với người đó, chỉ để mình đọc (10 phút).",
  "web.backpack.item.someone.light": "Chưa trả lời gì, đặt điện thoại xuống mười phút.",
  "web.backpack.item.someone.template":
    "Cho mình thêm chút thời gian để trả lời nhé. Mình sẽ nhắn lại khi mình sẵn sàng.",

  "web.backpack.item.roommates.label": "Phòng trọ, bạn cùng phòng",
  "web.backpack.item.roommates.short": "chuyện phòng trọ",
  "web.backpack.item.roommates.ack": "Chuyện phòng trọ là chuyện sát bên mình, nặng cũng dễ hiểu.",
  "web.backpack.item.roommates.step": "Ghi một điều muốn thay đổi trong phòng, chỉ một điều (10 phút).",
  "web.backpack.item.roommates.light": "Dọn một góc nhỏ của riêng mình.",

  "web.backpack.item.compare.label": "So mình với người khác",
  "web.backpack.item.compare.short": "so mình với người khác",
  "web.backpack.item.compare.ack": "So mình với người khác là chuyện nhiều người từng làm.",
  "web.backpack.item.compare.step": "Viết một điều mình đã làm được tuần này (10 phút).",
  "web.backpack.item.compare.light": "Tắt một ứng dụng hay làm mình so sánh trong mười phút.",

  "web.backpack.item.tired_body.label": "Cơ thể mệt",
  "web.backpack.item.tired_body.short": "cơ thể đang mệt",
  "web.backpack.item.tired_body.ack": "Cơ thể mệt là chuyện thật, đáng được ghi nhận.",
  "web.backpack.item.tired_body.light": "Ngồi hoặc nằm năm phút, uống một ly nước.",

  "web.backpack.item.unnamed.label": "Không gọi tên được",
  "web.backpack.item.unnamed.short": "điều chưa gọi tên được",
  "web.backpack.item.unnamed.light": "Hít vào, thở ra chậm ba lần.",

  // Screens (US-29 flow). Plain, short. "support" is the fixed line on every step (AC-B21): crisis
  // group, owner approves, blocks release not merge. The body keeps the owner-approved 14.11 wording
  // of the existing notice, without its mention of Tarot.
  "web.backpack.ui.card.title": "Hôm nay bạn đang gánh gì?",
  "web.backpack.ui.card.open": "Mở ba lô",
  "web.backpack.ui.card.later": "Để sau",
  "web.backpack.ui.page.title": "Ba lô hôm nay",
  "web.backpack.ui.items.title": "Chọn điều đang nặng, tối đa 3",
  "web.backpack.ui.items.more": "Thêm món",
  "web.backpack.ui.items.limit": "Chọn tối đa 3 món. Bỏ một món để chọn món khác.",
  "web.backpack.ui.next": "Tiếp",
  "web.backpack.ui.back": "Quay lại",
  "web.backpack.ui.weight.title": "Nặng cỡ nào?",
  "web.backpack.ui.want.title": "Lúc này bạn muốn gì?",
  "web.backpack.ui.reply.title": "Lá đáp",
  "web.backpack.ui.reply.sit": "Ngồi cùng Lá",
  "web.backpack.ui.reply.change": "Đổi việc khác",
  "web.backpack.ui.reply.not_mine": "Không đúng chuyện của mình",
  "web.backpack.ui.reply.later": "Để sau",
  "web.backpack.ui.copy": "Chép",
  "web.backpack.ui.copied": "Đã chép",
  "web.backpack.ui.copy_failed": "Chưa chép được. Bạn bấm giữ vào câu để chép.",
  "web.backpack.ui.sentence_label": "Câu bạn có thể dùng",
  "web.backpack.ui.support.line": "Nếu bạn đang nghĩ tới việc làm hại mình:",
  "web.backpack.ui.support.link": "xem thông tin hỗ trợ",
  "web.backpack.ui.support.body":
    "Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp.",
  // "Hóa đơn hôm nay" picture (AC-B31). The default holds only the three general lines. The saved-picture
  // warning is the privacy group: owner approves, blocks release not merge.
  "web.backpack.receipt.title": "HÓA ĐƠN HÔM NAY",
  "web.backpack.receipt.carried": "Đã gánh: vài thứ",
  "web.backpack.receipt.note": "Ghi chú: được phép ăn tối tử tế",
  "web.backpack.receipt.done": "Đã làm: một việc nhỏ",
  "web.backpack.ui.receipt.open": "Tạo ảnh hóa đơn",
  "web.backpack.ui.receipt.preview": "Xem trước",
  "web.backpack.ui.receipt.show_line": "Hiện dòng này trong ảnh",
  "web.backpack.ui.receipt.done_button": "Mình đã làm",
  "web.backpack.ui.receipt.save": "Lưu ảnh",
  "web.backpack.ui.receipt.warning": "Ảnh đã lưu thì Lá không lấy lại được.",
  "web.backpack.ui.receipt.failed": "Chưa tạo được ảnh. Bạn thử lại nhé.",
  "web.backpack.ui.receipt.alt": "Ảnh hóa đơn hôm nay",
  // "Ghim chuyện đang lo" (US-29 part 2, off). The consent sentence is the draft for "stored on this
  // device"; it must be rewritten if the owner chooses the server. Consent group: owner approves.
  "web.backpack.pin.button": "Ghim món này tới khi mình bỏ",
  "web.backpack.pin.consent.device":
    "Món ghim nằm trên máy này tới khi bạn bỏ. Người cầm máy này có thể thấy nếu mở ba lô.",
  "web.backpack.pin.confirm": "Ghim",
  "web.backpack.pin.cancel": "Thôi",
  "web.backpack.pin.unpin": "Bỏ ghim",
  "web.backpack.pin.full": "Ghim được tối đa 2 món. Bỏ một món để ghim món khác.",
  "web.backpack.pin.failed": "Chưa ghim được. Bạn thử lại nhé.",
  "web.backpack.pin.home_line.one": "Ba lô có 1 món đang ghim",
  "web.backpack.pin.home_line.two": "Ba lô có 2 món đang ghim",
  "web.backpack.reply.truth_pinned":
    "Lá đáp theo những nút bạn vừa chọn. Lá không đoán thêm. Món bạn ghim thì còn cho tới khi bạn bỏ.",
  "web.backpack.ui.error": "Chưa mở được ba lô. Bạn thử lại nhé.",
  "web.backpack.ui.retry": "Thử lại",
} as const;

export type CopyId = keyof typeof BACKPACK_COPY;

/**
 * Registry category of the sentences that are not plain `reading`. `safety`, `crisis`, `privacy` and
 * `consent` are owner only: the owner approves, and that blocks release, not merge (R2 kind 3). The
 * lines that promise what is kept ("Lá không giữ lại", the pinned version) are `privacy`, so the
 * automated copy review may not approve them.
 */
export const CATEGORY_OVERRIDE: Partial<Record<CopyId, "safety" | "crisis" | "privacy" | "consent">> = {
  "web.backpack.exit.parents": "safety",
  "web.backpack.reply.truth": "privacy",
  "web.backpack.reply.truth_pinned": "privacy",
  "web.backpack.ui.support.line": "crisis",
  "web.backpack.ui.support.link": "crisis",
  "web.backpack.ui.support.body": "crisis",
  "web.backpack.ui.receipt.warning": "privacy",
  "web.backpack.pin.consent.device": "consent",
};

export const copy = (id: CopyId): string => BACKPACK_COPY[id];
