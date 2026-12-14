# #1117 Bản không giờ sinh: lý do và giới hạn hiển thị (bảng yêu cầu, caller, test)

Tuần 3 của kế hoạch 7 tuần. Đối chiếu AC1 trước khi sửa; phần "Đủ" giữ nguyên. Đây là bản làm dở (WIP), chưa đóng việc.

| Yêu cầu | Caller / code | Test | Kết luận |
|---|---|---|---|
| AC1 không bắt nhập giờ sinh | `apps/web/src/features/insights/ReadingDetailPage.tsx`: chỉ có liên kết "Thêm vào nhé" tới `/birth-time`, bản đọc vẫn hiện đủ | `ReadingDetailPage.test.tsx` "keeps claim text and evidence identical..." (liên kết tùy chọn, không có nút bắt buộc) | Đủ, thêm test |
| AC1 không giả chắc chắn, không tiên tri trong phần ghi chú độ chính xác | cùng file; ghi chú chỉ mời thêm giờ sinh | cùng test (cấm "chắc chắn", "nhất định", "sẽ xảy ra", "phải nhập") | Đủ cho ghi chú; nội dung claim do server sở hữu, ngoài phạm vi |
| AC1 câu lý do tách phần tính và phần đọc | chỉ có dòng "Vị trí, nhà và góc chiếu được tính từ chart; phần diễn giải là một khung..." khi giờ chính xác và chart có nhà | `ReadingDetailPage.test.tsx` (exact có dòng, approximate/unknown không có) | **Hở**: giờ gần đúng, không rõ và thiếu nơi sinh không có câu tách tính/đọc. Cần câu mới, chờ duyệt trong sổ copy (`copy_registry.json` đang bị PR #1131 giữ); chưa làm |
| AC2 câu fallback "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc." | không có trong `copy_registry.json`, không có caller ở web | không có | **Hở, chưa duyệt**: câu chỉ nằm trong Plan (§Tuần 3 mục 6). Cần mục sổ copy ở trạng thái chờ duyệt và nơi chọn bài phía API; chạm vùng file bị khóa và có thể đổi mức |
| AC3 nhãn/khung không đổi dữ kiện, căn cứ, độ chính xác trong exact/approx/unknown/thiếu nơi sinh | `ReadingDetailPage.tsx` `FocusedClaimContent` dùng cùng claim và evidence cho mọi độ chính xác | test mới 4 ca: claim, căn cứ, ghi chú disclaimer giống nhau; dòng nhà và góc chiếu chỉ ở exact. Đối chứng âm: ép hiện dòng nhà cho mọi độ chính xác thì 5 test đỏ. 14.12 thêm 4 ca "never shows house and aspect lines ... even when houses_available is true" (tổng quan và màn một claim, gần đúng và không rõ, API báo có nhà): bỏ điều kiện "exact" ở cả hai chỗ trong `ReadingDetailPage.tsx` làm đúng 4 ca này đỏ, khôi phục thì xanh (29/29) | Đủ ở màn đọc đơn lẻ. Thẻ Home, Hôm nay, Insights: xem dòng dưới |
| AC3 toàn thẻ (Home `HomePage.tsx` với lời mời từ `birthCompletionPrompt`, Hôm nay `NoteDetailPage.tsx`, thẻ `InsightsPage.tsx`) | cùng các component thật | `apps/web/src/features/home/noBirthTimeCards.test.tsx`, 11 ca (Home 4 hồ sơ, Hôm nay 4, Insights 3): nội dung bản đọc giống nhau; không có chữ khẳng định chắc chắn; không có dòng nhà, góc chiếu, cung mọc ở thẻ; lời mời thêm giờ sinh chỉ là liên kết, để 3 ngày sau được và bản đọc vẫn còn. Đối chứng âm (đã khôi phục): thêm chữ "chắc chắn" vào lời mời giờ gần đúng làm Home đỏ; hiện ghi chú giờ gần đúng cho mọi độ chính xác làm Insights đỏ; chèn dòng "cung mọc" vào Hôm nay làm Hôm nay đỏ | Đủ cho ba thẻ. Ghi nhận: nhãn cố định của nút hệ Tây phương ("nhà · góc chiếu") hiện với mọi người; nó mô tả phương pháp, không phải lá số của người đọc. Đổi chữ cần duyệt copy, chưa làm |
| AC4 360/390px, reflow, focus, a11y | giao diện không đổi; kiểm bằng trình duyệt thật: Home `/home`, Hôm nay `/note/today`, Insights `/insights/overview` | `apps/web/tests/e2e/no-birth-time-cards.spec.ts`: 4 hồ sơ giả (giờ chính xác, gần đúng, không rõ, giờ chính xác nhưng thiếu nơi sinh) x 3 màn x 2 bề rộng (360, 390) x 2 trình duyệt (WebKit iPhone 13, Chromium). Mỗi ca kiểm: không cuộn ngang, không chữ bị cắt, nút cao từ 44px, không chữ khẳng định chắc chắn, không dòng nhà/góc chiếu ngoài Insights giờ chính xác, axe WCAG 2.2 AA không lỗi, và (Chromium) đi bằng Tab: có vòng focus, thứ tự đọc từ trên xuống, liên kết thêm giờ sinh có trên đường Tab đúng hồ sơ. Ảnh 390px: `docs/reviews/2026-12-12-no-birth-time-1117/mobile-chromium/` | Đạt (xem số lượng ở thân PR). Giới hạn: API được giả lập trong test, hồ sơ giả; WebKit mặc định bỏ qua liên kết khi bấm Tab nên phần Tab chỉ chạy ở Chromium |

## Câu đề xuất, CHƯA vào chạy thật (AC1, chờ duyệt copy, R15)

Không sửa `copy_registry.json` (nằm ở API; web không đọc sổ này, chữ ở web viết thẳng trong TSX) và không đổi chữ chạy. Hai câu dưới là bản nháp để Codex duyệt copy; trạng thái: pending, chưa duyệt.

- Giờ gần đúng hoặc không rõ, ngay dưới ghi chú "Bạn biết giờ sinh chính xác?": "Phần tính chỉ dùng những gì không đổi dù bạn sinh lúc mấy giờ. Phần đọc là cách Lá nói về chúng, bạn tự thấy hợp hay không."
- Thiếu nơi sinh: "Chưa có nơi sinh nên Lá chỉ tính những gì không đổi theo nơi. Phần đọc vẫn chỉ là gợi ý để bạn tự đối chiếu."

Kiểm R15 bằng mắt: chữ đời thường, ngắn, không câu thơ, không nêu nguyên nhân kỹ thuật (không nói múi giờ). Không ép nhập giờ, không từ khẳng định chắc.

## AC2: tín hiệu còn thiếu, ghi chính xác

Câu: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."

- Web đã nhận gì: `DailyNote.fallback_used` và `DailyNote.fallback_reason` (`packages/contracts/src/v1.ts` dòng 2218; API `apps/api/app/domains/daily/models.py` `FallbackReason` = `ambiguous_sun`, `incomplete_natal_chart`, `missing_sun`, `legacy_row`). Mã web chạy thật (không tính test) không đọc hai trường này.
- Vì sao chưa đủ: các mã này nói về cung Mặt Trời mơ hồ hoặc chart thiếu hành tinh, không nói "không có yếu tố nào đứng vững trong cả khoảng giờ sinh". `incomplete_natal_chart` còn gộp cả giờ gần đúng với chart thiếu. Cũng chưa có nơi nào ở web đưa ra "chọn chủ đề khác" cho người đọc.
- Thiếu cụ thể: một trường ở API nói rõ "lượt đọc hôm nay không chọn được bài từ lá số vì không còn yếu tố ổn định trong khoảng giờ" (tên đề xuất `fallback_reason: "no_window_stable_factor"` trong `FallbackReason`, `apps/api/app/domains/daily/models.py` và hợp đồng `packages/contracts/openapi/v1.json`), cùng chỗ chọn bài phía API (`apps/api/app/domains/daily/service.py`, nhánh `result.time_precision is not TimePrecision.EXACT`), và một mục sổ copy pending cho câu trên.
- Ai làm: issue của line API tuần này (planner/ghi chú tuần, line A) hoặc một issue API mới nối #1116; không thuộc line này (không đụng API, schema, `week_*`).
- Trạng thái: chưa làm, vì web chưa có tín hiệu đủ. Câu chưa được duyệt.

## Còn lại, chưa làm

- AC1: hai câu đề xuất ở trên chưa vào chạy thật, chờ Codex duyệt copy; làm xong thì thêm vào `ReadingDetailPage.tsx` và test.
- AC2: cần tín hiệu API như mô tả trên (không thuộc line này).
- Nhãn cố định "nhà · góc chiếu" của nút hệ Tây phương trong Insights hiện với mọi người: chỉ ghi nhận, đổi chữ cần duyệt copy.
- Không đo tác động (không tự ký chỉ số).
