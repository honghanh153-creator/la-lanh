# #1117 Bản không giờ sinh: lý do và giới hạn hiển thị (bảng yêu cầu, caller, test)

Tuần 3 của kế hoạch 7 tuần. Đối chiếu AC1 trước khi sửa; phần "Đủ" giữ nguyên. Đây là bản làm dở (WIP), chưa đóng việc.

| Yêu cầu | Caller / code | Test | Kết luận |
|---|---|---|---|
| AC1 không bắt nhập giờ sinh | `apps/web/src/features/insights/ReadingDetailPage.tsx`: chỉ có liên kết "Thêm vào nhé" tới `/birth-time`, bản đọc vẫn hiện đủ | `ReadingDetailPage.test.tsx` "keeps claim text and evidence identical..." (liên kết tùy chọn, không có nút bắt buộc) | Đủ, thêm test |
| AC1 không giả chắc chắn, không tiên tri trong phần ghi chú độ chính xác | cùng file; ghi chú chỉ mời thêm giờ sinh | cùng test (cấm "chắc chắn", "nhất định", "sẽ xảy ra", "phải nhập") | Đủ cho ghi chú; nội dung claim do server sở hữu, ngoài phạm vi |
| AC1 câu lý do tách phần tính và phần đọc | chỉ có dòng "Vị trí, nhà và góc chiếu được tính từ chart; phần diễn giải là một khung..." khi giờ chính xác và chart có nhà | `ReadingDetailPage.test.tsx` (exact có dòng, approximate/unknown không có) | **Hở**: giờ gần đúng, không rõ và thiếu nơi sinh không có câu tách tính/đọc. Cần câu mới, chờ duyệt trong sổ copy (`copy_registry.json` đang bị PR #1131 giữ); chưa làm |
| AC2 câu fallback "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc." | không có trong `copy_registry.json`, không có caller ở web | không có | **Hở, chưa duyệt**: câu chỉ nằm trong Plan (§Tuần 3 mục 6). Cần mục sổ copy ở trạng thái chờ duyệt và nơi chọn bài phía API; chạm vùng file bị khóa và có thể đổi mức |
| AC3 nhãn/khung không đổi dữ kiện, căn cứ, độ chính xác trong exact/approx/unknown/thiếu nơi sinh | `ReadingDetailPage.tsx` `FocusedClaimContent` dùng cùng claim và evidence cho mọi độ chính xác | test mới 4 ca: claim, căn cứ, ghi chú disclaimer giống nhau; dòng nhà và góc chiếu chỉ ở exact. Đối chứng âm: ép hiện dòng nhà cho mọi độ chính xác thì 5 test đỏ | Đủ ở màn đọc đơn lẻ. Thẻ Home, Hôm nay, Insights: xem dòng dưới |
| AC3 toàn thẻ (Home `HomePage.tsx` với lời mời từ `birthCompletionPrompt`, Hôm nay `NoteDetailPage.tsx`, thẻ `InsightsPage.tsx`) | cùng các component thật | `apps/web/src/features/home/noBirthTimeCards.test.tsx`, 11 ca (Home 4 hồ sơ, Hôm nay 4, Insights 3): nội dung bản đọc giống nhau; không có chữ khẳng định chắc chắn; không có dòng nhà, góc chiếu, cung mọc ở thẻ; lời mời thêm giờ sinh chỉ là liên kết, để 3 ngày sau được và bản đọc vẫn còn. Đối chứng âm (đã khôi phục): thêm chữ "chắc chắn" vào lời mời giờ gần đúng làm Home đỏ; hiện ghi chú giờ gần đúng cho mọi độ chính xác làm Insights đỏ; chèn dòng "cung mọc" vào Hôm nay làm Hôm nay đỏ | Đủ cho ba thẻ. Ghi nhận: nhãn cố định của nút hệ Tây phương ("nhà · góc chiếu") hiện với mọi người; nó mô tả phương pháp, không phải lá số của người đọc. Đổi chữ cần duyệt copy, chưa làm |
| AC4 360/390px, reflow, focus, a11y | không đổi giao diện trong lần này | CHƯA CHẠY (không có bằng chứng trình duyệt) | Chưa đạt |

## Còn lại, chưa làm

- Câu tách phần tính và phần đọc cho giờ không chính xác, và câu fallback AC2: cần sửa sổ copy ở trạng thái chờ duyệt, chờ #1131 xong.
- Bằng chứng trình duyệt 360/390, focus và a11y (AC4): chưa chạy. Cần dựng bộ qa đầy đủ (API, cơ sở dữ liệu, trình duyệt Playwright, hồ sơ giả) cho Home, Hôm nay, Insights. Công cụ có sẵn (`pnpm web:e2e`, `@axe-core/playwright`) nhưng chưa chạy ở lần này nên không có bằng chứng.
- Không đo tác động (không tự ký chỉ số).
