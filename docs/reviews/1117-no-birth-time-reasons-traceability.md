# #1117 Bản không giờ sinh: lý do và giới hạn hiển thị (bảng yêu cầu, caller, test)

Tuần 3 của kế hoạch 7 tuần. Đối chiếu AC1 trước khi sửa; phần "Đủ" giữ nguyên. Đây là bản làm dở (WIP), chưa đóng việc.

| Yêu cầu | Caller / code | Test | Kết luận |
|---|---|---|---|
| AC1 không bắt nhập giờ sinh | `apps/web/src/features/insights/ReadingDetailPage.tsx`: chỉ có liên kết "Thêm vào nhé" tới `/birth-time`, bản đọc vẫn hiện đủ | `ReadingDetailPage.test.tsx` "keeps claim text and evidence identical..." (liên kết tùy chọn, không có nút bắt buộc) | Đủ, thêm test |
| AC1 không giả chắc chắn, không tiên tri trong phần ghi chú độ chính xác | cùng file; ghi chú chỉ mời thêm giờ sinh | cùng test (cấm "chắc chắn", "nhất định", "sẽ xảy ra", "phải nhập") | Đủ cho ghi chú; nội dung claim do server sở hữu, ngoài phạm vi |
| AC1 câu lý do tách phần tính và phần đọc | `ReadingDetailPage.tsx` (màn tổng quan): câu `approx-time` từ `precisionReasonCopy.ts`, chỉ khi `time_precision` không phải chính xác (sửa 18.12 vòng 3: màn tổng quan sẵn sàng là bản đọc từ lá số thật nên không dùng hai câu "chỉ đọc từ ngày sinh"; hai câu đó chỉ ở màn khóa, xem bảng trạng thái dưới); ba câu đã ghi vào `copy_registry.json` ở trạng thái `pending` (`web.insights.precision-reason.not-exact`, `.no-place`, `.approx-time`, nhóm `reading`) | `ReadingDetailPage.test.tsx` (mục "precision reason sentences"): giờ chính xác có/không có nơi sinh, giờ gần đúng có/không có nơi, giờ không rõ; khi còn pending không câu nào hiện và chữ hiện tại giữ nguyên; khi được duyệt chỉ hiện đúng câu; tra nơi sinh lỗi thì không nói gì. `precisionReasonCopy.test.ts` ghim cờ `approved` với trạng thái và digest trong sổ | **Giao ở dạng chờ duyệt có chốt** (sửa 16.12, #1201: câu "không có nơi sinh" và mọi ca giờ không rõ chỉ nằm ở màn khóa, xem mục "Sửa 16.12" dưới bảng; trên màn tổng quan thật chỉ giờ chính xác và giờ gần đúng có nơi sinh được hiện bản đọc): chưa tới người dùng cho tới khi Codex duyệt lô copy và cờ `approved` ở web được bật cùng lúc (test báo đỏ nếu chỉ một bên đổi). Chưa claim "đã duyệt" |
| AC2 câu fallback "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc." | API trả `fallback_reason: "no_window_stable_factor"` (PR #1152, công tắc `daily_no_window_stable_factor_enabled` mặc định tắt); web `NoteDetailPage.tsx` + `noWindowReasonCopy.ts` (PR #1309, cờ `approved: false`); mục `daily-note.fallback.no-window-stable-factor` trong sổ copy còn `pending` | test của #1152 và #1309; trình duyệt: `apps/web/tests/e2e/no-window-reason-1117.spec.ts` (mục "Bằng chứng trình duyệt 26.12") | **Code đã gộp, chưa tới người dùng**: chờ duyệt câu, bật cờ web và công tắc API |
| AC3 nhãn/khung không đổi dữ kiện, căn cứ, độ chính xác trong exact/approx/unknown/thiếu nơi sinh | `ReadingDetailPage.tsx` `FocusedClaimContent` dùng cùng claim và evidence cho mọi độ chính xác | test mới 4 ca: claim, căn cứ, ghi chú disclaimer giống nhau; dòng nhà và góc chiếu chỉ ở exact. Đối chứng âm: ép hiện dòng nhà cho mọi độ chính xác thì 5 test đỏ. 14.12 thêm 4 ca "never shows house and aspect lines ... even when houses_available is true" (tổng quan và màn một claim, gần đúng và không rõ, API báo có nhà): bỏ điều kiện "exact" ở cả hai chỗ trong `ReadingDetailPage.tsx` làm đúng 4 ca này đỏ, khôi phục thì xanh (29/29) | Đủ ở màn đọc đơn lẻ. Thẻ Home, Hôm nay, Insights: xem dòng dưới |
| AC3 toàn thẻ (Home `HomePage.tsx` với lời mời từ `birthCompletionPrompt`, Hôm nay `NoteDetailPage.tsx`, thẻ `InsightsPage.tsx`) | cùng các component thật | `apps/web/src/features/home/noBirthTimeCards.test.tsx`, 11 ca (Home 4 hồ sơ, Hôm nay 4, Insights 3): nội dung bản đọc giống nhau; không có chữ khẳng định chắc chắn; không có dòng nhà, góc chiếu, cung mọc ở thẻ; lời mời thêm giờ sinh chỉ là liên kết, để 3 ngày sau được và bản đọc vẫn còn. Đối chứng âm (đã khôi phục): thêm chữ "chắc chắn" vào lời mời giờ gần đúng làm Home đỏ; hiện ghi chú giờ gần đúng cho mọi độ chính xác làm Insights đỏ; chèn dòng "cung mọc" vào Hôm nay làm Hôm nay đỏ | Đủ cho Home và Hôm nay (bản đọc ngày sinh) và cho Insights ở giờ chính xác và giờ gần đúng có nơi sinh. Insights của giờ không rõ và giờ chính xác thiếu nơi sinh là màn khóa, không phải bản đọc (sửa 16.12, #1201): test cũ cho các hồ sơ này một bản đọc sẵn sàng mà thật không có. Ghi nhận: nhãn cố định của nút hệ Tây phương ("nhà · góc chiếu") hiện với mọi người; nó mô tả phương pháp, không phải lá số của người đọc. Đổi chữ cần duyệt copy, chưa làm |
| AC4 360/390px, reflow, focus, a11y | giao diện không đổi; kiểm bằng trình duyệt thật: Home `/home`, Hôm nay `/note/today`, Insights `/insights/overview` | `apps/web/tests/e2e/no-birth-time-cards.spec.ts`: 4 hồ sơ giả (giờ chính xác, gần đúng, không rõ, giờ chính xác nhưng thiếu nơi sinh) x 3 màn x 2 bề rộng (360, 390) x 2 trình duyệt (WebKit iPhone 13, Chromium). Mỗi ca kiểm: không cuộn ngang, không chữ bị cắt, nút cao từ 44px, không chữ khẳng định chắc chắn, không dòng nhà/góc chiếu ngoài Insights giờ chính xác, axe WCAG 2.2 AA không lỗi, và (Chromium) đi bằng Tab: có vòng focus, thứ tự đọc từ trên xuống, liên kết thêm giờ sinh có trên đường Tab đúng hồ sơ. Ảnh 390px: `docs/reviews/2026-12-12-no-birth-time-1117/mobile-chromium/` | Đạt cho các màn người dùng thật gặp (sửa 16.12, #1201: Insights của giờ không rõ và thiếu nơi sinh được kiểm ở dạng màn khóa; ảnh `insight-unknown-390` và `insight-no-place-390` chụp lại). Giới hạn: API được giả lập trong test, hồ sơ giả; WebKit mặc định bỏ qua liên kết khi bấm Tab nên phần Tab chỉ chạy ở Chromium |

## Bảng trạng thái x nơi hiện (vòng 3, 18.12, sau REQUEST_CHANGES vòng 2 của Codex)

Dựng từ code, không đoán. Nguồn: `apps/api/app/domains/birth/service.py` `chart_for_config` (không có bản bổ sung, thiếu giờ hoặc thiếu nơi: trả `None`; giờ không rõ: `_resolve_time` trả `None`; giờ gần đúng có nơi: dựng lá số, độ chính xác gần đúng; giờ chính xác nhưng lệch múi chưa chắc `_effective_precision` hạ về gần đúng), `apps/api/app/api/v1/routes/insights.py` (`None` thì `status: "locked"`, ngược lại `ready`), `apps/api/app/domains/readings/service.py` `readable_chart` (giờ không chính xác: chỉ giữ các yếu tố đứng vững trong cả khoảng giờ; bỏ nhà, góc, góc chiếu), Home và Hôm nay đọc từ ngày sinh khi chưa có cả giờ và nơi (`birth/service.py` dòng 224-231).

| Hồ sơ | Insights tổng quan thật | Câu hiện (khi đã duyệt) | Bản đọc dựa trên |
|---|---|---|---|
| giờ chính xác, có nơi | sẵn sàng, chính xác | không câu nào | lá số đầy đủ |
| giờ chính xác, thiếu nơi | **khóa** | `no-place` (màn khóa) | màn khóa không có bản đọc; Home và Hôm nay đọc từ ngày sinh |
| giờ gần đúng, có nơi | **sẵn sàng**, gần đúng | **`approx-time`** (màn sẵn sàng) | lá số dựng ở giữa khoảng giờ, giữ yếu tố đứng vững trong cả khoảng |
| giờ gần đúng, thiếu nơi | **khóa** | `not-exact` (màn khóa) | như trên: không bản đọc ở màn khóa |
| giờ không rõ, có nơi | **khóa** | `not-exact` (màn khóa) | như trên |
| giờ không rõ, thiếu nơi | **khóa** | `not-exact` (màn khóa) | như trên |

Hệ quả:
- Màn khóa (`InsightQueryStates.tsx`, `lockedReasonKey`) không có bản đọc từ lá số. Câu "chỉ đọc từ ngày sinh" mô tả đúng cách Lá đọc cho người đó ở nơi khác (Home, Hôm nay), nên giữ cho `not-exact` và `no-place` ở màn khóa.
- Màn sẵn sàng (`ReadingDetailPage.tsx`) là bản đọc từ lá số thật. Ở vòng 2 câu `not-exact` hiện ở đây với giờ gần đúng có nơi và nói sai "chỉ từ ngày sinh". Đã bỏ: màn sẵn sàng chỉ chọn `approx-time` (khi độ chính xác không phải chính xác); không còn chọn `no-place` ở đây, vì giờ chính xác thiếu nơi là màn khóa (ca đó chỉ còn là đối chứng phòng thủ trong test, không câu nào hiện).
- Màn sẵn sàng không còn tải bản bổ sung để chọn câu (bỏ truy vấn thừa).
- `approx-time` cũng đúng cho ca hiếm giờ chính xác nhưng múi chưa chắc (API hạ về gần đúng), nên câu nói "chưa chắc chính xác", không nói "bạn mới có giờ gần đúng".

## Hai câu AC1 (nay ba): đã vào sổ copy, trạng thái pending (R15)

Đường duyệt có sẵn (quyết định owner 06.11.2026, `docs/operations/decision-checklist.md` Q2): câu mới ghi vào `apps/api/app/domains/content/copy_registry.json` với `status: pending`, không người duyệt, không digest; lô copy hằng ngày (`scripts/codex-copy-review.mjs`) cho Codex chấm câu pending ngoài nhóm owner-only. Nhóm hai câu này là `reading`, không phải privacy, consent, crisis hay safety, nên không cần owner. Web theo mẫu `profile/historyClearCopy.ts`: bản sao chữ ở web có cờ `approved` (đang `false`), `precisionReasonCopy.test.ts` ghim cờ với sổ.

- `web.insights.precision-reason.not-exact`, chỉ ở màn khóa, khi giờ không rõ hoặc giờ gần đúng thiếu nơi: "Chưa có giờ sinh chính xác nên Lá chỉ đọc từ ngày sinh của bạn. Phần đọc chỉ là gợi ý, bạn tự thấy hợp hay không."
- `web.insights.precision-reason.no-place`, chỉ ở màn khóa, khi giờ chính xác nhưng chưa lưu nơi sinh: "Chưa có nơi sinh nên Lá chỉ đọc từ ngày sinh của bạn. Phần đọc chỉ là gợi ý, bạn tự đối chiếu."
- `web.insights.precision-reason.approx-time` (mới, vòng 3), chỉ ở màn tổng quan sẵn sàng khi độ chính xác không phải chính xác (thực tế: giờ gần đúng có nơi sinh), dưới ghi chú "Bạn biết giờ sinh chính xác?": "Giờ sinh của bạn chưa chắc chính xác nên Lá chỉ đọc những phần vẫn như nhau dù giờ sinh lệch một chút. Phần đọc chỉ là gợi ý, bạn tự thấy hợp hay không."

Kiểm R15 bằng mắt: chữ đời thường, ngắn, không câu thơ, không nêu nguyên nhân kỹ thuật (không nói múi giờ). Không ép nhập giờ, không từ khẳng định chắc, không dự đoán. Đã đối chiếu code (18.12, vòng 3, sửa lại ý vòng 2): "chỉ đọc từ ngày sinh" chỉ đúng khi không có lá số, tức là hồ sơ thiếu giờ (không rõ) hoặc thiếu nơi sinh (`birth/service.py` `chart_for_config` trả `None`; Home và Hôm nay đọc từ ngày sinh, `readings/application.py` `_public_mode_and_precision`: `vibe_fallback`, `unknown`). Đó đúng là các hồ sơ ở màn khóa, nên hai câu `not-exact` và `no-place` chỉ hiện ở màn khóa. Giờ gần đúng có nơi sinh KHÔNG phải ca này: API dựng lá số ở giữa khoảng giờ và `readable_chart` giữ yếu tố đứng vững trong cả khoảng, nên "chỉ từ ngày sinh" là sai; ca đó có câu riêng `approx-time`, mô tả đúng phần dữ kiện được dùng, không hứa phần đọc đúng, không giải thích kỹ thuật tính, không mời nhập giờ. Không nêu cung hay dữ kiện cụ thể vì chưa chắc ở ngày giáp ranh. Quét cùng loại lỗi: các câu khác chứa "chỉ cần ngày sinh" (`BirthDatePage.tsx:153`, `WelcomePage.tsx:150`) nói về điều kiện bắt đầu, không phải về bản đọc, nên đúng; `readings/renderers.py:232` "(chỉ từ ngày sinh)" gắn với cung Mặt Trời ở ca không có giờ, ngoài phạm vi PR này, chưa kiểm sâu.

Viết lại 18.12.2026 (#1117 AC1): ngày 16.12 Codex loại cả hai câu ở lô copy hằng ngày. Lý do loại: `not-exact` "Giải thích cách tính kỹ thuật; “những gì không đổi” và “chúng” mơ hồ."; `no-place` "Giải thích cách tính theo nơi sinh; “những gì không đổi theo nơi” khó hiểu ngay lần đầu." Lô nhớ câu bị loại theo digest nên chữ cũ không thể tới người dùng; hai câu trên là chữ mới, vẫn `pending`, chưa duyệt, cờ `approved` vẫn `false`. Lần viết lại thứ hai (18.12, sau REQUEST_CHANGES của Codex): bản trước nói Lá "chỉ nói điều đúng", dễ bị đọc như cam kết phần đọc là đúng và mâu thuẫn với câu "chỉ là gợi ý" ngay sau. Cách giải: câu đầu chỉ nêu dữ kiện thật sự được dùng (ngày sinh), không đảm bảo phần đọc đúng; tách phần tính (ngày sinh) khỏi phần đọc (gợi ý để người dùng tự xét); không bắt nhập giờ hay nơi.

Vòng 3 (18.12, sau REQUEST_CHANGES vòng 2): Codex chỉ ra câu `not-exact` hiện ở màn tổng quan sẵn sàng cho giờ gần đúng có nơi sinh và nói sai. Sửa: thêm `approx-time`, màn sẵn sàng không còn dùng `not-exact` và `no-place`. Bằng chứng mới: `ReadingDetailPage.test.tsx` (4 ca màn sẵn sàng: chính xác có nơi, gần đúng có nơi, gần đúng tra nơi lỗi, chính xác không nơi (phòng thủ); khi pending không câu nào, khi duyệt chỉ `approx-time` cho ca gần đúng, không bao giờ "chỉ đọc từ ngày sinh"; đối chứng âm: đổi lại chọn `not-exact` làm 2 ca đỏ, đã khôi phục), `precisionReasonCopy.test.ts` (ghim ba câu với sổ và cờ), `locked-reason-1243.spec.ts` (thêm 3 ca màn sẵn sàng x 2 trình duyệt, ca khóa kiểm thêm không có câu `approx-time`; 56 ca xanh). Ảnh mới 360 và 390: `docs/reviews/2026-12-17-locked-reason-1243/mobile-chromium/ready-approx-with-place-approved-360.png` và `...-390.png`.

## AC2: tín hiệu và câu hiện (cập nhật 26.12)

Câu: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."

Phần "chưa làm" trước đây đã làm xong: tín hiệu API ở PR #1152 (`fallback_reason: "no_window_stable_factor"`, sau công tắc mặc định tắt) và dòng trên màn `/note/today` ở PR #1309 (chỉ hiện khi cờ `approved` bật). Câu vẫn `pending`.

### Bằng chứng trình duyệt 26.12: dòng lý do khi đã duyệt (AC4)

- Spec: `apps/web/tests/e2e/no-window-reason-1117.spec.ts`, API giả lập bằng hai bản chụp tổng hợp của API thật ở `docs/reviews/2026-12-12-1117-no-window-evidence/real-daily/`.
- Chờ duyệt (bản build đúng như đang ship): không có dòng nào ở 360 và 390.
- Đã duyệt (giả lập: chỉ viết lại một cờ trong gói JavaScript trình duyệt nhận; không đổi file, sổ copy hay công tắc): đúng một dòng, đứng trước bài đọc; không cuộn ngang, không chữ bị cắt, không nằm ngoài mép; không phải nút hay liên kết nên không thêm điểm focus; axe WCAG 2.2 AA trên trang note không lỗi. Lý do fallback khác thì không hiện dòng.
- Kết quả: xanh trên WebKit iPhone 13 và Chromium. Đối chứng âm: bỏ dòng hiển thị trong `NoteDetailPage.tsx` làm 2 ca đã duyệt đỏ; đã khôi phục.
- Ảnh: `docs/reviews/2026-12-26-no-window-reason-1117/mobile-chromium/`.
- Giới hạn: API giả lập; "đã duyệt" là mô phỏng; chưa thử trên thiết bị thật.

## Còn lại, chưa làm

- AC1: ba câu đã vào sổ pending và vào màn sau cờ chốt (hai ở màn khóa, một ở màn sẵn sàng giờ gần đúng). Còn lại: Codex duyệt lô copy, rồi bật `approved` ở `precisionReasonCopy.ts` cùng lúc với trạng thái duyệt trong sổ.
- AC2: code đã gộp (#1152, #1309). Còn lại: duyệt câu `daily-note.fallback.no-window-stable-factor`, bật cờ `approved` ở `noWindowReasonCopy.ts` cùng lúc, rồi mới bật công tắc API.
- Nhãn cố định "nhà · góc chiếu" của nút hệ Tây phương trong Insights hiện với mọi người: chỉ ghi nhận, đổi chữ cần duyệt copy.
- Không đo tác động (không tự ký chỉ số).

## Sửa 16.12 (#1201): kiểm đúng trạng thái người dùng thật gặp

Đối chiếu code `collab/integration` 48e63d1c: `apps/api/app/domains/birth/service.py` `chart_for_config` (dòng 401-436) không trả lá số khi chưa có bản bổ sung, thiếu giờ, thiếu nơi sinh hoặc giờ không rõ; `apps/api/app/api/v1/routes/insights.py` (dòng 200-204) khi đó trả `status: "locked"`, `required_fields: ["birth_time", "birth_place"]`, không có bản đọc. Giờ gần đúng có nơi sinh vẫn ra lá số (độ chính xác gần đúng). Home và Hôm nay (`daily_notes.py`) đọc từ lá số chỉ có ngày sinh khi chưa có cả giờ và nơi (`birth/service.py` dòng 224-231): chế độ `vibe_fallback`, độ chính xác `unknown` (`readings/application.py` `_public_mode_and_precision`).

| Hồ sơ | Insights tổng quan thật | Home, Hôm nay thật |
|---|---|---|
| giờ chính xác, có nơi sinh | bản đọc sẵn sàng, chính xác | bản đọc chính xác |
| giờ gần đúng, có nơi sinh | bản đọc sẵn sàng, gần đúng | bản đọc gần đúng |
| giờ không rõ | **màn khóa** (liên kết "Thêm giờ & nơi sinh" hoặc "Thêm giờ sinh") | bản đọc từ ngày sinh (`unknown`) |
| giờ chính xác, thiếu nơi sinh | **màn khóa** (liên kết "Thêm nơi sinh") | bản đọc từ ngày sinh (`unknown`), không phải chính xác |
| giờ gần đúng, thiếu nơi sinh | **màn khóa** ("Làm rõ giờ sinh") | bản đọc từ ngày sinh |

Hệ quả cho AC:
- AC1: hai câu lý do chỉ có thể hiện ở Insights tổng quan cho giờ gần đúng có nơi sinh. Câu "chưa có nơi sinh" (`no-place`) và câu cho giờ không rõ **không có chỗ hiện nào đạt được** với API hiện tại, kể cả sau khi duyệt copy: người dùng đó thấy màn khóa. Đây là chỗ hở của AC1, chưa đạt cho nhóm giờ không rõ và thiếu nơi sinh; không đổi sản phẩm hay copy trong việc này.
- AC3 và AC4: đạt cho hồ sơ chính xác và gần đúng; cho giờ không rõ và thiếu nơi sinh, màn Insights thật là màn khóa (có lối đi tiếp tùy chọn, không bắt nhập), và bản đọc Home/Hôm nay là bản từ ngày sinh. Các test và ảnh trước đây cho hồ sơ này một bản đọc Insights sẵn sàng; đã sửa fixture (`apps/web/tests/e2e/no-birth-time-cards.spec.ts`, `noBirthTimeCards.test.tsx`, `ReadingDetailPage.test.tsx`, `InsightsPage.test.tsx`) và chụp lại ảnh 390px của Insights hai hồ sơ này.
- Còn lại của #1201 (chưa sửa ở đây): `kham-pha-portrait.spec.ts:60`, `reading-evidence-width.spec.ts:28`, `tests/screens/key-screens.spec.ts:166`, `tests/verify/fixtures.ts:211`.

## Sửa 17.12 (#1117 AC1, phần còn lại): câu lý do trên màn khóa

Chỗ hở ở mục "Sửa 16.12" được đóng bằng cách đổi chỗ hiện, chỉ ở web: `InsightQueryStates.tsx` (màn khóa của Insights tổng quan) hiện đúng một câu lý do dưới đoạn mời bổ sung, chọn bằng `lockedReasonKey` (`precisionReasonCopy.ts`) từ dữ liệu `getBirthSupplement` đã tải sẵn: giờ chính xác nhưng thiếu nơi sinh dùng câu `no-place`; giờ không rõ hoặc gần đúng dùng câu `not-exact`. Không đổi API, không dữ liệu mới, không lưu, không log, không URL. Không thêm mục sổ copy mới; hai câu cũ vẫn `pending`.
- Khi còn pending: màn khóa giữ nguyên (test: không có phần tử `.insight-precision-note`). Khi được duyệt (mô phỏng trong test): đúng một câu khớp nhóm, liên kết thêm giờ/nơi vẫn tùy chọn, không chữ ép nhập.
- Tải bản bổ sung lỗi hoặc đủ giờ và nơi: không câu nào.
- Đối chứng âm: bỏ cổng `approved` làm 4 ca đỏ; bỏ phần hiển thị làm 4 ca đỏ; đã khôi phục.
- Chưa đạt: Codex cần duyệt copy và xem câu `not-exact` có hợp trên màn khóa chưa có bản đọc (câu nhắc "phần đọc"); sau đó bật cờ `approved`. Chưa kiểm ảnh 360/390 vì khi pending màn không đổi nhìn thấy. (Đã sửa ở mục "Bằng chứng trình duyệt 17.12 (#1243)" ngay dưới: Playwright và ảnh 360/390 đã có, kể cả ca đã duyệt giả lập.)

## Bằng chứng trình duyệt 17.12 (#1243): câu lý do trên màn khóa, hai màn dùng chung

Việc fix-forward của review PR #1242 (G2, §7.3 quy trình): thiếu test Playwright và ảnh 360/390 cho câu lý do ở `InsightQueryStates.tsx`. Không đổi code sản phẩm, sổ copy, `fallback-approval.json`, API hay cờ.

- Spec: `apps/web/tests/e2e/locked-reason-1243.spec.ts`. Hai màn dùng chung thành phần: `/insights` (`InsightsPage.tsx`) và `/insights/overview` (`ReadingDetailPage.tsx`). Bốn hồ sơ giả đang thật sự nhận `locked`: giờ không rõ (có và không có nơi sinh), giờ gần đúng thiếu nơi, giờ chính xác thiếu nơi. API giả lập trong test, không dữ liệu thật.
- Ca **chờ duyệt** (bản build đúng như đang ship, cờ `approved: false`): không có `.insight-precision-note`, không câu nào trong hai câu xuất hiện trên thẻ khóa; không cuộn ngang, không chữ bị cắt, không phần tử vượt mép ở 360 và 390; liên kết tùy chọn có mặt. Ảnh 390px.
- Ca **đã duyệt** (giả lập): bản build có đúng hai cờ `approved:!1`; test chỉ viết lại hai cờ đó thành `!0` trong gói JavaScript mà trình duyệt nhận, bằng chặn đường mạng của Playwright (không đổi file, không công tắc production, không đổi sổ copy) và báo đỏ nếu không tìm thấy đúng 2 chỗ. Kiểm: đúng một đoạn câu khớp hồ sơ (`not-exact` cho giờ không rõ/gần đúng, `no-place` cho giờ chính xác thiếu nơi), không câu kia; đoạn nằm trong màn và từ nào cũng nằm trong đoạn ở 360 và 390; thứ tự đọc: câu rồi liên kết "Thêm giờ & nơi sinh" / "Thêm giờ sinh" / "Làm rõ giờ sinh" / "Thêm nơi sinh" trỏ `/birth-time` (không bắt nhập); câu và liên kết không bị thanh điều hướng dưới che khi cuộn hết; không chữ ép buộc; axe WCAG 2.2 AA không lỗi; đi bằng Tab tới liên kết (chỉ Chromium: WebKit bỏ qua liên kết khi Tab). Ảnh 360 và 390.
- Ca "chỉ thêm câu": nội dung thẻ khóa khi duyệt, bỏ câu lý do đi, bằng đúng nội dung thẻ khi chờ duyệt.
- Test đầu tiên ghim hai câu trong spec với `precisionReasonCopy.ts` và kiểm cả hai cờ còn `false` (spec không import được từ `src` vì `tsconfig.node.json`). Khi cờ được bật thật, test này đỏ và các ca "chờ duyệt" phải đổi cùng lúc với cờ.
- Ảnh: `docs/reviews/2026-12-17-locked-reason-1243/mobile-chromium/` (`<màn>-<hồ sơ>-pending-390.png`, `<màn>-<hồ sơ>-approved-360.png`, `...-390.png`; WebKit iPhone 13, chụp khung nhìn sau khi cuộn hết, vì ảnh toàn trang vẽ thanh điều hướng cố định đè lên thẻ).
- Kết quả: 25 ca x 2 trình duyệt (WebKit iPhone 13, Chromium) đều xanh; `--repeat-each=3` trên WebKit 75/75. Đối chứng âm: bỏ dòng hiển thị đoạn câu làm 16 ca đỏ (8 ca đã duyệt, 8 ca "chỉ thêm câu"; 9 ca còn lại xanh); ép `white-space: nowrap` cho đoạn câu làm 8 ca đã duyệt đỏ ("no word runs past the paragraph at 360px"); đã khôi phục cả hai.
- Quan sát (không sửa, ngoài phạm vi): trên thẻ khóa câu lý do nằm sát dòng nhỏ "Dữ liệu bổ sung dùng để tính lá số..." bên dưới (khoảng cách dưới đoạn chưa có); không ảnh hưởng đọc được, Codex có thể xem khi duyệt copy.
- Giới hạn, chưa kiểm: API giả lập; ca đã duyệt là mô phỏng bằng viết lại bản build, không phải trạng thái đã duyệt thật (sổ copy vẫn `pending`, cờ vẫn `false`); chưa chạy trên trình duyệt Safari thật hay thiết bị thật; Tab chỉ ở Chromium. Duyệt copy (Codex) và bật cờ vẫn chưa làm; AC2 thuộc #1152.

## AC3 toàn thẻ, bốn trạng thái (31.12)

Trạng thái: giờ chính xác có nơi sinh, giờ gần đúng có nơi sinh, giờ không rõ, giờ chính xác thiếu nơi sinh. Caller thật: `NoteDetailPage`, `HomePage`, `InsightsPage`, `ReadingDetailPage` (tổng hòa và tổng quan) với `ReadingContent`.

Kế hoạch: [31.12](https://github.com/honghanh153-creator/la-lanh/issues/1117#issuecomment-8239847458), [phần còn lại 02.01](https://github.com/honghanh153-creator/la-lanh/issues/1117#issuecomment-8302173780).

Test mới `apps/web/src/features/home/noBirthTimeWholeCard.test.tsx` (23 ca, dữ liệu tổng hợp): thẻ Hôm nay, bản đọc tổng hòa và thẻ từng claim ở tổng quan được so **toàn bộ chữ, theo thứ tự** (kể cả phần gập) với dữ liệu API trả cộng đúng khung chữ cố định của độ chính xác đó. Thẻ bản đồ (Insights) so chữ của thẻ tổng hòa và ghi chú giờ gần đúng; thẻ Home so các câu lấy từ API và cấm chữ nói về lá số, cung mọc, nhà, "chính xác". Đối chứng âm trong file: đổi nhãn bản đọc ngày sinh thành "Aura · Tổng hòa lá số" và thêm "ở Nhà 7" vào một căn cứ đều bị phát hiện.

Lỗi thật test bắt được: hai hồ sơ đọc từ ngày sinh (giờ không rõ, thiếu nơi sinh), panel "Note này dựa vào đâu?" ghi "Note này dựa trên lá số gốc của bạn." dù không có lá số. Đỏ trước khi sửa (2 failed, 20 passed), xanh sau khi sửa (22 passed). Sửa: `ReadingContent.tsx` không hiện câu đó khi `mode` là `vibe_fallback`; không thêm chữ mới, không đổi API hay dữ liệu.

Trình duyệt: `apps/web/tests/e2e/no-birth-time-cards.spec.ts` nay mở panel căn cứ ở Hôm nay (kiểm câu trên chỉ có khi có lá số, không tràn ở 360 và 390) và chụp toàn thẻ ở cả 360 và 390 (WebKit iPhone 13), 4 hồ sơ x 3 màn: `docs/reviews/2026-12-12-no-birth-time-1117/mobile-chromium/`.

Bổ sung 02.01 (phần còn thiếu của AC3, gồm hai ghi chú P2 của #1639):
- Hai hồ sơ không có lá số mở thẳng `/insights/synthesis`: API giả trả đúng 409 `READING_INPUT_INCOMPLETE` như route thật; màn chỉ có thẻ "Bản đọc sâu chưa về kịp." (so toàn bộ chữ), không thẻ bản đọc, có "Thử lại" (gọi lại API) và "Quay lại Bản đồ Lá". Trước đây ca này thoát sớm, không kiểm gì. Đối chứng âm trong file: trả một bản đọc cho hồ sơ này thì phép so đỏ; thêm tạm một đoạn "lá số của bạn" vào thẻ lỗi của `ReadingDetailPage.tsx` làm 2 ca đỏ, đã khôi phục.
- Spec trình duyệt thêm hai màn Bản đồ (`/insights`) và bản đọc tổng hòa: nay 4 hồ sơ x 5 màn, ảnh 360 và 390 (`map-*`, `synthesis-*`). Thẻ tổng hòa ở cả hai màn được so toàn bộ chữ với dữ liệu giả; hồ sơ không lá số ra màn khóa (Bản đồ) hoặc thẻ thử lại (tổng hòa). Kết quả: 40/40 (WebKit iPhone 13 và Chromium desktop).
- Không đổi code sản phẩm, copy, API hay cờ.

Ghi nhận, chưa đổi:
- Panel của bản đọc ngày sinh vẫn có hai tiêu đề "Chi tiết lá số" và "Căn cứ trong lá số"; đổi tên là chữ mới, cần duyệt.
- Quan sát khi viết e2e (Chromium desktop, ngoài phạm vi): sau khi đi hết bằng Tab, cú bấm đầu tiên bị mất vì cửa sổ nhận lại focus, `SessionBoundary` kiểm lại phiên và thay trang bằng màn tải. Đó là cơ chế kiểm phiên sẵn có, không sửa ở đây; test mở panel trước khi đi Tab.
- `/insights/synthesis` không có ghi chú giờ gần đúng riêng (đường vào là thẻ bản đồ, nơi ghi chú đã hiện). Cần người review xem US-06 AC05 đã đủ chưa.
- Địa chỉ `/insights/synthesis` của hồ sơ không lá số (không màn nào dẫn tới) ghi "chưa về kịp", "Thử lại", dù bản đọc chỉ có khi thêm dữ liệu sinh. Không nâng độ chắc hay căn cứ; đổi câu là chữ hoặc hành vi mới, cần việc riêng.
- AC1: không thấy phần code nào còn thiếu ngoài việc duyệt ba câu `web.insights.precision-reason.*` và bật cờ `approved` cùng lúc.
