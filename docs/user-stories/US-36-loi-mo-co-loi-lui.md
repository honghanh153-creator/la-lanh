# US-36 — Lời mở có lối lui (Tuần 6)

> **Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Chưa có màn hình, route, cờ trong code hay số đo. Đã có sẵn 15 câu `opener.v1.*` trong kho câu chữ (#696, PR #1104), chưa có chỗ nào trong app gọi tới. Cỡ L. Nguồn: issue #1462; [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 6 và §Luật chung; #696; [`2026-11-15-sang-tao-viral.md`](../reviews/2026-11-15-sang-tao-viral.md) mục S9. Việc dựng là #1463, việc chấm là #1465, kiểm lộ dữ liệu là #1472.
>
> **Chữ lời mở và lối lui là chữ an toàn: trong tài liệu này đều là chữ giữ chỗ, chờ duyệt (owner-release-check).** Kho câu chữ hiện ghi 12 câu `approved` (Codex, 10.12.2026) và 3 câu `pending`; tài liệu này không đổi trạng thái nào. Muốn phát hành thì chủ dự án duyệt.

## Người dùng thấy gì hôm nay

Chưa thấy gì về lời mở. App đã có chỗ chép và chia sẻ khác: "Chép câu này" ở Hỏi về hai bạn (`apps/web/src/features/radar/RadarAsk.tsx`), chép link ở thẻ và lời mời (`features/card/CardPage.tsx`, `features/la-chung/InvitePreviewPage.tsx`, `features/radar/RadarStartPage.tsx`). Check kín (US-12) không gửi gì và không báo cho người kia. US-17 (chat, icebreaker) đang hoãn; US-36 không mở lại chat.

## Không nhầm với

- **US-17:** câu mở lời trong chat giữa hai người đã mutual. US-36 không có chat, không cần người kia dùng app.
- **US-29 Gánh hôm nay:** câu mẫu đi kèm món trong ba lô (`apps/web/src/features/ganh-hom-nay/copy.ts`). US-36 là mục riêng, người dùng tự chọn tình huống, không đọc ba lô.
- **Sticker "Nghe thôi, không cần khuyên":** việc tuần 5, không nằm ở đây.

## User story

Là người muốn nhắn một người nhưng chưa biết mở đầu sao, tôi muốn chọn tình huống, chép một câu có lối lui cho người nhận rồi tự sửa và tự gửi. Nếu lúc này không có ai để gửi, tôi vẫn có một đường đi tiếp.

## Mốc đo (chép từ kế hoạch 7 tuần, không hạ)

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Lời mở có lối lui | Người dùng chấm "bớt một mình" từ 3,6; nhóm không có ai an toàn không tụt điểm | 85 người dùng |

Luật chung, đủ ba điều:

1. Người dùng tới tính năng đó chấm "thấy được hiểu" từ 3,5 trở lên (thang 1–5).
2. Mỗi loại hại không quá 3%: thấy bị trách, bị ép, lo riêng tư, bị kéo phụ thuộc, phải xem Lá mới dám quyết. Không có ca lộ dữ liệu riêng nào.
3. Khi chấm riêng, nó làm "thấy được hiểu" tăng ít nhất 0,2, hoặc làm tỉ lệ gửi ảnh hay rủ người khác tăng ít nhất 5 điểm phần trăm.

Người giả chỉ là mô phỏng. Cần ít nhất 30 người giả dùng tới thì mới kết luận.

## Phạm vi

**Bao gồm:** mục "Lời mở" với 5 tình huống; nút chép; lối "Không có ai để gửi lúc này"; mục nói với nhà có ghi chú an toàn; các trạng thái màn hình; cờ tắt sẵn; kiểm không lộ dữ liệu.

**Không bao gồm:** app tự gửi; bảng chia sẻ của điện thoại; chọn hay nhập người nhận; ô gõ hay sửa câu trong app; lưu lịch sử, đếm lượt chép; câu do máy sinh theo lá số, mood hay ba lô; chat (US-17); thêm tab ở thanh dưới.

## Quyết định thiết kế (đề xuất, theo Q1–Q5 của `decision-checklist.md`)

1. **Lối vào:** một dòng "Lời mở" ở trang Khám phá (`/insights`), dẫn tới route `/loi-mo`. Không đổi thanh dưới và Trang chủ: US-27 đã để "Lời mở" ngoài thanh dưới vì chưa có tính năng.
2. **Chỉ chép, không chia sẻ:** người dùng tự dán vào Zalo, Messenger hay tin nhắn và sửa ở đó. App không biết gửi cho ai, có gửi hay không.
3. **Không ô gõ:** không phải thêm lớp kiểm câu nguy hiểm, không có chữ riêng nào nằm trong app.
4. **Chỉ dùng chữ trong kho câu chữ**, theo id; câu `pending` không bao giờ hiện.
5. **Chữ trên web:** chép từ kho vào file chữ của tính năng, có test so từng câu với kho theo id.
6. **Cờ** `LOI_MO_ON`, mặc định **tắt**, có test giữ là `false`. Bật là quyết định phát hành của chủ dự án.
7. **Phương án đã cân:** (A) danh sách cố định chép được (chọn); (B) mở bảng chia sẻ của điện thoại (loại: issue chốt "Sao chép để tự gửi"); (C) cho sửa câu trong app (loại: thêm chữ riêng phải bảo vệ); (D) đặt trong ba lô US-29 (loại: người không mở ba lô sẽ không tới được).

## Năm tình huống và câu (giữ chỗ, chờ duyệt)

Năm tình huống là năm tình huống của #696 AC1, đã có trong `apps/api/app/domains/content/copy_registry.json`. Nhãn tình huống chưa có trong kho: chữ giữ chỗ, chờ duyệt.

| # | Tình huống (nhãn giữ chỗ) | Id | Câu trong kho |
|---|---|---|---|
| 1 | Nhờ được nghe, chưa cần khuyên | `opener.v1.message.listen` | "Bạn nghe mình kể một lát được không? Mình chưa cần lời khuyên. Bận thì để hôm khác nhé." |
| 2 | Từ chối đi chơi vì muốn giữ tiền | `opener.v1.message.save-money` | "Hôm nay mình không đi chơi để giữ tiền. Bạn cứ đi nhé, không cần đổi lịch vì mình." |
| 3 | Nhờ một việc cụ thể | `opener.v1.message.specific-help` | "Bạn xem giúp mình đoạn mở bài được không? Không tiện thì thôi nhé." |
| 4 | Hỏi thăm bạn đang im lặng | `opener.v1.message.quiet-friend` | "Dạo này bạn thế nào? Muốn kể thì mình nghe. Chưa muốn nói cũng không sao." |
| 5 | Xin nghỉ ca vì mệt | `opener.v1.message.shift-rest` | "Hôm nay em mệt, em xin nghỉ ca tối được không? Nếu chưa thu xếp được, anh chị báo em nhé." |

## Lối "Không có ai để gửi lúc này" (giữ chỗ, chờ duyệt)

- Nút: "Không có ai để gửi lúc này" (`opener.v1.no-recipient.choice`), luôn thấy ở màn chọn tình huống, ngang hàng với 5 tình huống.
- Người dùng tự chọn một hoàn cảnh: "Mình đang đi học", "Mình đang đi làm", "Ai cũng dùng được" (`opener.v1.context.*.label`). Lựa chọn không lưu, không gửi.
- Mỗi hoàn cảnh có một việc làm một mình, không cần gửi (`opener.v1.no-recipient.{student,worker,anyone}.body`; câu `anyone` còn `pending`).
- Câu hỗ trợ (`opener.v1.no-recipient.support.safety`, `pending`): "Bạn chưa cần gửi câu này cho ai. Khi muốn tìm hỗ trợ, bạn chọn người hoặc nơi mình thấy an toàn."
- Nút "Dừng ở đây" (`opener.v1.stop.label`). Không giục, không quay lại hỏi.

## Nói với nhà (giữ chỗ, chờ duyệt)

Kho #696 có dòng ghi chú cho chuyện nhà nhưng chưa có câu mở lời nào nói với nhà. Mục S9 có thêm tình huống "nói với bố mẹ về áp lực điểm". US-36 để nó thành mục riêng "Nói với nhà", đóng sẵn, ngoài 5 tình huống:

- Ghi chú đứng **trước** câu (`opener.v1.family.safety-opt-out`, `pending`): "Nếu nói chuyện với nhà không an toàn với bạn, bỏ qua mục này."
- Câu giữ chỗ, mượn từ ba lô, chưa có id `opener.v1.*`: "Con đang áp lực chuyện điểm số. Con vẫn cố, và con muốn kể bố mẹ nghe một chút."
- Ghi chú hoặc câu còn chưa được duyệt thì cả mục không hiện.
- Sau này thêm lời nào nói về gia đình (ở bất kỳ tình huống nào) cũng phải kèm ghi chú này.

## User flow và trạng thái

```mermaid
flowchart TD
  A["Khám phá: Lời mở"] --> B["5 tình huống + Không có ai để gửi lúc này + Nói với nhà"]
  B --> C["Một câu + nút Chép"]
  C -->|Chép được| D["Báo đã chép, người dùng tự gửi ngoài app"]
  C -->|Không chép được| E["Câu vẫn chọn được bằng tay"]
  B --> F["Chọn hoàn cảnh"] --> G["Việc làm một mình + câu hỗ trợ + Dừng ở đây"]
```

| Trạng thái | Màn hình |
|---|---|
| Đang tải | Màn chờ sẵn có của app khi tải route; không nhấp nháy câu chưa duyệt |
| Rỗng | Chưa đủ chữ đã duyệt thì không có lối vào; vào thẳng `/loi-mo` thì về Khám phá |
| Lỗi tải | Trang lỗi sẵn có của app, có đường quay lại |
| Lỗi chép | Câu hiện dạng chữ chọn được; báo ngắn "Chưa chép được, bạn giữ vào câu để chép nhé." (giữ chỗ) |
| Ngoại tuyến | Là trang riêng nên app kiểm phiên khi mở và khi quay lại (`apps/web/src/app/SessionBoundary.tsx`): mất mạng lúc đó thì hiện màn mất mạng sẵn có. Đang ở trong trang thì chọn và chép không gọi máy chủ |
| Giảm chuyển động | Không hiệu ứng |
| 320 / 360 / 390 px, chữ 200% | Một cột, không cuộn ngang, không cắt câu, nút không bị thanh dưới che |
| Bàn phím, trình đọc màn hình | Mọi nút tới được bằng Tab; báo "Đã chép" qua vùng `aria-live`; tiêu điểm không nhảy đi |

## Tiêu chí đạt (AC)

- **AC-LM-01 — Năm tình huống (Issue AC1):** Given cờ bật và chữ đã duyệt, When mở `/loi-mo`, Then có đúng 5 tình huống ở bảng trên; chọn một thì thấy đúng câu của id đó, không thêm bớt chữ; mỗi câu có lối lui cho người nhận.
- **AC-LM-02 — Không có ai để gửi (Issue AC1):** Given màn chọn, Then nút "Không có ai để gửi lúc này" thấy được mà không phải chọn tình huống trước; chọn hoàn cảnh thì có việc làm một mình, câu hỗ trợ và "Dừng ở đây"; không có nút chép bắt buộc, không giục nhắn ai.
- **AC-LM-03 — Chép để tự gửi (Issue AC2):** Given một câu đang hiện, When bấm [Chép câu này], Then bộ nhớ tạm chứa đúng câu đó và màn báo đã chép; không tự chép khi mở màn.
- **AC-LM-04 — App không gửi thay (Issue AC2):** Given cả luồng, Then không gọi `navigator.share`, không mở `mailto:`, `sms:` hay link sang app nhắn tin, không có request gửi tin, không thông báo cho ai.
- **AC-LM-05 — Không lưu người nhận (Issue AC2):** Given cả luồng, Then không có ô chọn hay nhập người nhận, không đọc danh bạ; DOM không có `input`, `textarea`, `contenteditable`.
- **AC-LM-06 — Ghi chú chuyện nhà (Issue AC3):** Given mục "Nói với nhà" hay bất kỳ lời nào về gia đình, Then ghi chú bỏ qua đứng ngay trước câu, đọc được bằng trình đọc màn hình trước câu; không câu nào coi gia đình là chỗ dựa hay gợi người dùng phải nói với nhà.
- **AC-LM-07 — Không lộ, không lưu (Issue AC2):** Given dùng đủ luồng, Then tình huống, hoàn cảnh và việc đã chép không vào URL (kể cả query, hash), `history.state`, `document.title`, localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, log, báo lỗi, analytics hay request (đo bằng máy, có một ca cố ý rò để chứng minh test đỏ).
- **AC-LM-08 — Che nhanh:** Given máy dùng chung và Che nhanh (US-28) đã bật, Then `/loi-mo` nằm trong danh sách màn riêng và lựa chọn bị xóa. Che nhanh không xóa bộ nhớ tạm; US-36 không hứa điều đó.
- **AC-LM-09 — Trạng thái màn hình:** Given từng dòng trong bảng trạng thái, Then đúng như bảng; ảnh 360 và 390 px đính vào PR, test ở 320 px không cuộn ngang.
- **AC-LM-10 — Cờ tắt và chữ chờ duyệt:** Given `LOI_MO_ON = false`, Then không có lối vào, route chuyển về Khám phá, DOM Khám phá như trước. Given cờ bật nhưng còn câu `pending` bắt buộc (câu hỗ trợ, câu `anyone`), Then không có lối vào: không bật được mục mà thiếu đường cho người không có ai để gửi.
- **AC-LM-11 — Giọng và lằn ranh:** Given mọi câu và nhãn, Then tiếng Việt đời thường (R15), không hỏi số tiền, không đoán hoàn cảnh, không vi phạm `docs/content/learn-red-lines.md`, không hứa người nhận sẽ đáp.
- **AC-LM-12 — Đo trước khi giữ (#1465):** Given bộ người giả, Then tách ba bước gặp, mở, chép; đo đúng hai mốc ở bảng Mốc đo và ba điều Luật chung; dưới 30 người thì ghi "chưa đủ bằng chứng". Không đo bằng theo dõi người dùng thật.

## Edge cases

- Bấm chép nhiều lần hay chép câu khác: chỉ báo cho câu vừa chép.
- Trình duyệt không có Clipboard API hoặc trong trình duyệt của app khác: đi đường "Lỗi chép".
- Quay lại hay tải lại trang: về màn chọn, không nhớ lựa chọn.
- Người chưa khai ngày sinh: vẫn dùng được, vì lời mở không dùng lá số. Phiên thì như các trang riêng khác.
- Xưng hô trong câu (mình/bạn, em/anh chị, con/bố mẹ) có thể không hợp: người dùng sửa sau khi dán; app không đoán.

## Mô hình đe dọa ngắn

| Nguy cơ | Xử lý |
|---|---|
| Người khác nhìn màn hình hay dùng chung máy | Che nhanh; không lưu lựa chọn |
| Câu còn trong bộ nhớ tạm, hoặc đồng bộ sang thiết bị khác | Ngoài tầm app; chỉ chép khi người dùng bấm; không hứa xóa |
| Người trong nhà thấy câu nói về nhà | Mục đóng sẵn, ghi chú đứng trước |
| Câu bị dùng để ép người khác | Câu cố định, có lối lui, theo lằn ranh đỏ |
| Người đang gặp nguy | Luồng không nhận chữ nên không phát hiện được; câu hỗ trợ cần chủ dự án duyệt, không tự viết thêm số hay link |

## Phụ thuộc và vùng file

- Phụ thuộc: kho câu chữ (#696); Che nhanh (US-28, `apps/web/src/shared/privacy/quickHide.ts`) cho AC-LM-08; việc code tuần 5–6 chỉ làm khi mốc tuần 4 đã có kết quả.
- Vùng file dự kiến (#1463): `apps/web/src/features/loi-mo/**` (mới), một route trong `apps/web/src/app/router.tsx`, một dòng lối vào ở trang Khám phá, test và e2e. Không sửa Trang chủ, thanh dưới, Daily.

## Kiểm tra bản đồ dữ liệu

| Dữ liệu | Ở đâu | Lưu / gửi |
|---|---|---|
| Tình huống, hoàn cảnh đang chọn | Bộ nhớ của trang đang mở | Không lưu, không gửi, không log |
| Câu đã chép | Bộ nhớ tạm của máy, do người dùng bấm | App không đọc lại, không gửi |
| Người nhận | Không tồn tại trong app | Không |

Không thu, suy ra, lưu hay chia sẻ thêm dữ liệu cá nhân. Dự kiến không đổi `/privacy`, Apple App Privacy hay Google Data Safety; #1472 kiểm lại trước khi bật. Nếu khi làm thấy cần lưu gì thì dừng và ghi vào file việc chờ duyệt.

## Còn thiếu

- **Chủ dự án duyệt chữ (owner-release-check):** toàn bộ lời mở và lối lui trước phát hành; riêng 3 câu còn `pending` (`opener.v1.family.safety-opt-out`, `opener.v1.no-recipient.support.safety`, `opener.v1.no-recipient.anyone.body`).
- **Chữ chưa có trong kho:** nhãn 5 tình huống, tiêu đề mục, "Nói với nhà" và câu của nó, nút chép, báo đã chép, báo lỗi chép.
- **Phân nhóm chữ:** kho đang xếp các câu mở lời nhóm `reading` và đã `approved` bởi Codex. #1463 cần quyết cách ghi để đúng yêu cầu "chữ an toàn do chủ dự án duyệt" (#1462, mục Rủi ro).
- **Lối lui của câu nói với nhà:** câu mượn từ ba lô chưa có lối lui cho người nghe, mà #1463 AC2 đòi mỗi câu phải có. Cần thêm và duyệt trước khi hiện.
- **Chỗ hỗ trợ cụ thể:** S9 gợi ý phòng công tác sinh viên, tư vấn tâm lý của trường, nhân sự, công đoàn; 15 câu trong kho chưa nêu nơi nào. Thêm thì là chữ an toàn, chờ duyệt.
- **Chưa làm:** code, cờ, ảnh màn hình, test hành vi, số đo người giả. Không AC-LM nào đạt ở app.
- **Mã việc:** issue #1462 ghi mã nháp T6-11, lời giao việc ghi T6-08; tài liệu này theo số issue.
- `docs/user-stories/README.md` sẽ thêm dòng US-36 sau.
