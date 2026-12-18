# #1117 Bản không giờ sinh: lý do và giới hạn hiển thị (bảng yêu cầu, caller, test)

Tuần 3 của kế hoạch 7 tuần. Đối chiếu AC1 trước khi sửa; phần "Đủ" giữ nguyên. Đây là bản làm dở (WIP), chưa đóng việc.

| Yêu cầu | Caller / code | Test | Kết luận |
|---|---|---|---|
| AC1 không bắt nhập giờ sinh | `apps/web/src/features/insights/ReadingDetailPage.tsx`: chỉ có liên kết "Thêm vào nhé" tới `/birth-time`, bản đọc vẫn hiện đủ | `ReadingDetailPage.test.tsx` "keeps claim text and evidence identical..." (liên kết tùy chọn, không có nút bắt buộc) | Đủ, thêm test |
| AC1 không giả chắc chắn, không tiên tri trong phần ghi chú độ chính xác | cùng file; ghi chú chỉ mời thêm giờ sinh | cùng test (cấm "chắc chắn", "nhất định", "sẽ xảy ra", "phải nhập") | Đủ cho ghi chú; nội dung claim do server sở hữu, ngoài phạm vi |
| AC1 câu lý do tách phần tính và phần đọc | `ReadingDetailPage.tsx` (màn tổng quan): hai câu từ `precisionReasonCopy.ts`, chọn theo `time_precision` và theo việc đã lưu nơi sinh hay chưa (`getBirthSupplement`, `place_display_name`); đã ghi vào `copy_registry.json` ở trạng thái `pending` (`web.insights.precision-reason.not-exact`, `web.insights.precision-reason.no-place`, nhóm `reading`) | `ReadingDetailPage.test.tsx` (mục "precision reason sentences"): giờ chính xác có/không có nơi sinh, giờ gần đúng có/không có nơi, giờ không rõ; khi còn pending không câu nào hiện và chữ hiện tại giữ nguyên; khi được duyệt chỉ hiện đúng câu; tra nơi sinh lỗi thì không nói gì. `precisionReasonCopy.test.ts` ghim cờ `approved` với trạng thái và digest trong sổ | **Giao ở dạng chờ duyệt có chốt** (sửa 16.12, #1201: câu "không có nơi sinh" và mọi ca giờ không rõ chỉ nằm ở màn khóa, xem mục "Sửa 16.12" dưới bảng; trên màn tổng quan thật chỉ giờ chính xác và giờ gần đúng có nơi sinh được hiện bản đọc): chưa tới người dùng cho tới khi Codex duyệt lô copy và cờ `approved` ở web được bật cùng lúc (test báo đỏ nếu chỉ một bên đổi). Chưa claim "đã duyệt" |
| AC2 câu fallback "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc." | không có trong `copy_registry.json`, không có caller ở web | không có | **Hở, chưa duyệt**: câu chỉ nằm trong Plan (§Tuần 3 mục 6). Cần mục sổ copy ở trạng thái chờ duyệt và nơi chọn bài phía API; chạm vùng file bị khóa và có thể đổi mức |
| AC3 nhãn/khung không đổi dữ kiện, căn cứ, độ chính xác trong exact/approx/unknown/thiếu nơi sinh | `ReadingDetailPage.tsx` `FocusedClaimContent` dùng cùng claim và evidence cho mọi độ chính xác | test mới 4 ca: claim, căn cứ, ghi chú disclaimer giống nhau; dòng nhà và góc chiếu chỉ ở exact. Đối chứng âm: ép hiện dòng nhà cho mọi độ chính xác thì 5 test đỏ. 14.12 thêm 4 ca "never shows house and aspect lines ... even when houses_available is true" (tổng quan và màn một claim, gần đúng và không rõ, API báo có nhà): bỏ điều kiện "exact" ở cả hai chỗ trong `ReadingDetailPage.tsx` làm đúng 4 ca này đỏ, khôi phục thì xanh (29/29) | Đủ ở màn đọc đơn lẻ. Thẻ Home, Hôm nay, Insights: xem dòng dưới |
| AC3 toàn thẻ (Home `HomePage.tsx` với lời mời từ `birthCompletionPrompt`, Hôm nay `NoteDetailPage.tsx`, thẻ `InsightsPage.tsx`) | cùng các component thật | `apps/web/src/features/home/noBirthTimeCards.test.tsx`, 11 ca (Home 4 hồ sơ, Hôm nay 4, Insights 3): nội dung bản đọc giống nhau; không có chữ khẳng định chắc chắn; không có dòng nhà, góc chiếu, cung mọc ở thẻ; lời mời thêm giờ sinh chỉ là liên kết, để 3 ngày sau được và bản đọc vẫn còn. Đối chứng âm (đã khôi phục): thêm chữ "chắc chắn" vào lời mời giờ gần đúng làm Home đỏ; hiện ghi chú giờ gần đúng cho mọi độ chính xác làm Insights đỏ; chèn dòng "cung mọc" vào Hôm nay làm Hôm nay đỏ | Đủ cho Home và Hôm nay (bản đọc ngày sinh) và cho Insights ở giờ chính xác và giờ gần đúng có nơi sinh. Insights của giờ không rõ và giờ chính xác thiếu nơi sinh là màn khóa, không phải bản đọc (sửa 16.12, #1201): test cũ cho các hồ sơ này một bản đọc sẵn sàng mà thật không có. Ghi nhận: nhãn cố định của nút hệ Tây phương ("nhà · góc chiếu") hiện với mọi người; nó mô tả phương pháp, không phải lá số của người đọc. Đổi chữ cần duyệt copy, chưa làm |
| AC4 360/390px, reflow, focus, a11y | giao diện không đổi; kiểm bằng trình duyệt thật: Home `/home`, Hôm nay `/note/today`, Insights `/insights/overview` | `apps/web/tests/e2e/no-birth-time-cards.spec.ts`: 4 hồ sơ giả (giờ chính xác, gần đúng, không rõ, giờ chính xác nhưng thiếu nơi sinh) x 3 màn x 2 bề rộng (360, 390) x 2 trình duyệt (WebKit iPhone 13, Chromium). Mỗi ca kiểm: không cuộn ngang, không chữ bị cắt, nút cao từ 44px, không chữ khẳng định chắc chắn, không dòng nhà/góc chiếu ngoài Insights giờ chính xác, axe WCAG 2.2 AA không lỗi, và (Chromium) đi bằng Tab: có vòng focus, thứ tự đọc từ trên xuống, liên kết thêm giờ sinh có trên đường Tab đúng hồ sơ. Ảnh 390px: `docs/reviews/2026-12-12-no-birth-time-1117/mobile-chromium/` | Đạt cho các màn người dùng thật gặp (sửa 16.12, #1201: Insights của giờ không rõ và thiếu nơi sinh được kiểm ở dạng màn khóa; ảnh `insight-unknown-390` và `insight-no-place-390` chụp lại). Giới hạn: API được giả lập trong test, hồ sơ giả; WebKit mặc định bỏ qua liên kết khi bấm Tab nên phần Tab chỉ chạy ở Chromium |

## Hai câu AC1: đã vào sổ copy, trạng thái pending (R15)

Đường duyệt có sẵn (quyết định owner 06.11.2026, `docs/operations/decision-checklist.md` Q2): câu mới ghi vào `apps/api/app/domains/content/copy_registry.json` với `status: pending`, không người duyệt, không digest; lô copy hằng ngày (`scripts/codex-copy-review.mjs`) cho Codex chấm câu pending ngoài nhóm owner-only. Nhóm hai câu này là `reading`, không phải privacy, consent, crisis hay safety, nên không cần owner. Web theo mẫu `profile/historyClearCopy.ts`: bản sao chữ ở web có cờ `approved` (đang `false`), `precisionReasonCopy.test.ts` ghim cờ với sổ.

- `web.insights.precision-reason.not-exact`, hiện khi giờ gần đúng hoặc không rõ, dưới ghi chú "Bạn biết giờ sinh chính xác?": "Chưa có giờ sinh chính xác nên Lá chỉ nói điều đúng dù bạn sinh lúc mấy giờ. Phần đọc chỉ là gợi ý, bạn tự thấy hợp hay không."
- `web.insights.precision-reason.no-place`, hiện khi giờ chính xác nhưng chưa lưu nơi sinh: "Chưa có nơi sinh nên Lá chỉ nói điều đúng dù bạn sinh ở đâu. Phần đọc chỉ là gợi ý, bạn tự đối chiếu."

Kiểm R15 bằng mắt: chữ đời thường, ngắn, không câu thơ, không nêu nguyên nhân kỹ thuật (không nói múi giờ). Không ép nhập giờ, không từ khẳng định chắc, không dự đoán. Chưa kiểm: câu 1 nói "điều đúng dù bạn sinh lúc mấy giờ" là đúng với những gì máy tính hiện tại cho giờ gần đúng/không rõ; Codex duyệt copy cần đối chiếu điểm này với phía tính. Khi giờ gần đúng và cũng thiếu nơi sinh, chỉ hiện câu 1.

Viết lại 18.12.2026 (#1117 AC1): ngày 16.12 Codex loại cả hai câu ở lô copy hằng ngày. Lý do loại: `not-exact` "Giải thích cách tính kỹ thuật; “những gì không đổi” và “chúng” mơ hồ."; `no-place` "Giải thích cách tính theo nơi sinh; “những gì không đổi theo nơi” khó hiểu ngay lần đầu." Lô nhớ câu bị loại theo digest nên chữ cũ không thể tới người dùng; hai câu trên là chữ mới, vẫn `pending`, chưa duyệt, cờ `approved` vẫn `false`. Cách giải: không mô tả cách tính, chỉ nói phạm vi Lá chắc ("điều đúng dù bạn sinh lúc mấy giờ hoặc ở đâu") rồi nói phần đọc là gợi ý để người dùng tự xét; không bắt nhập giờ hay nơi.

## AC2: tín hiệu còn thiếu, ghi chính xác

Câu: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."

- Web đã nhận gì: `DailyNote.fallback_used` và `DailyNote.fallback_reason` (`packages/contracts/src/v1.ts` dòng 2218; API `apps/api/app/domains/daily/models.py` `FallbackReason` = `ambiguous_sun`, `incomplete_natal_chart`, `missing_sun`, `legacy_row`). Mã web chạy thật (không tính test) không đọc hai trường này.
- Vì sao chưa đủ: các mã này nói về cung Mặt Trời mơ hồ hoặc chart thiếu hành tinh, không nói "không có yếu tố nào đứng vững trong cả khoảng giờ sinh". `incomplete_natal_chart` còn gộp cả giờ gần đúng với chart thiếu. Cũng chưa có nơi nào ở web đưa ra "chọn chủ đề khác" cho người đọc.
- Thiếu cụ thể: một trường ở API nói rõ "lượt đọc hôm nay không chọn được bài từ lá số vì không còn yếu tố ổn định trong khoảng giờ" (tên đề xuất `fallback_reason: "no_window_stable_factor"` trong `FallbackReason`, `apps/api/app/domains/daily/models.py` và hợp đồng `packages/contracts/openapi/v1.json`), cùng chỗ chọn bài phía API (`apps/api/app/domains/daily/service.py`, nhánh `result.time_precision is not TimePrecision.EXACT`), và một mục sổ copy pending cho câu trên.
- Ai làm: issue của line API tuần này (planner/ghi chú tuần, line A) hoặc một issue API mới nối #1116; không thuộc line này (không đụng API, schema, `week_*`).
- Trạng thái: chưa làm, vì web chưa có tín hiệu đủ. Câu chưa được duyệt.

## Còn lại, chưa làm

- AC1: hai câu đã vào sổ pending và vào màn sau cờ chốt. Còn lại: Codex duyệt lô copy, rồi bật `approved` ở `precisionReasonCopy.ts` cùng lúc với trạng thái duyệt trong sổ.
- AC2: cần tín hiệu API như mô tả trên (không thuộc line này).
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
