# Góc Tiền bạc: đối soát nguồn và checklist điều kiện bật (#1121)

> **Đã thay phần trạng thái ngày 20.12.2026:** bảng dưới viết khi PR #1127 chưa gộp, nay đã cũ. Trạng thái hiện tại nằm ở [bảng lần 2](2026-12-20-goc-tien-bac-dieu-kien-bat-lan-2.md). Mục 1 (đối soát nguồn ngày 11.12) vẫn là bản mới nhất.

Ngày: 11.12.2026. Người viết: Claude (line C, kế hoạch 7 tuần). Việc: [#1121](https://github.com/honghanh153-creator/la-lanh/issues/1121), phần còn lại của [#709](https://github.com/honghanh153-creator/la-lanh/issues/709). Mức M. Plan và so sánh phương án: [comment trên #1121](https://github.com/honghanh153-creator/la-lanh/issues/1121#issuecomment-7610417373).

Tài liệu này **không thay** quyết định [2026-11-25-goc-tien-bac-kien-truc.md](2026-11-25-goc-tien-bac-kien-truc.md) (đã merge ở #932) và **không thay căn cứ pháp lý**. Nó chỉ (1) đọc lại một số nguồn chính thức, (2) tách thiết kế đã có khỏi runtime chưa có, (3) lập bảng điều kiện bật có chủ sở hữu và bằng chứng. Nó không bật tính năng, không tạo consent, không cấp dịch vụ hay quyền, không viết chữ privacy/consent mới.

Mốc đối chiếu: nhánh gốc `collab/integration` @ `1a999d1c`; PR [#1127](https://github.com/honghanh153-creator/la-lanh/pull/1127) (API money, cờ tắt, **draft**, chưa merge) @ `1e56192a`. Dòng "runtime PR #1127" nghĩa là có trong nhánh PR, **chưa có** trên integration.

## 1. Đối soát nguồn chính thức (AC1)

Đọc ngày **11.12.2026**, chỉ văn bản công khai; không gửi dữ liệu người dùng hay tên dự án ra ngoài. Kết luận được phân ba mức: ĐÃ KIỂM (đọc được văn bản chính thức hôm nay), CHƯA KIỂM LẠI (chỉ dựa vào lần đọc 25.11 trong quyết định, hôm nay không trích được chữ), không có mức "đã xác nhận pháp lý" nào: báo cáo này không phải ý kiến pháp lý.

| # | Kết luận cần kiểm | Nguồn đọc ngày 11.12.2026 | Phạm vi đọc | Trạng thái |
|---|---|---|---|---|
| L1 | Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 đã có hiệu lực, ban hành 26.06.2025, hiệu lực 01.01.2026 | [Cổng văn bản Chính phủ](https://vanban.chinhphu.vn/?pageid=27160&docid=214590&classid=1&typegroupid=3); [Công báo](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm) (số 971+972, 24.07.2025) | Chỉ trang thuộc tính văn bản | ĐÃ KIỂM (ngày ban hành/hiệu lực). Trang không có toàn văn |
| L2 | Nghị định 356/2025/NĐ-CP hướng dẫn luật, ban hành 31.12.2025, hiệu lực 01.01.2026 | [Cổng văn bản Chính phủ](https://vanban.chinhphu.vn/?docid=216387&pageid=27160) | Chỉ trang thuộc tính | ĐÃ KIỂM (số, ngày, hiệu lực). Việc nó thay NĐ 13/2023 chỉ thấy ở nguồn thứ cấp ([PwC](https://www.pwc.com/vn/vn/publications/legal-news-brief/20260128-new-rules-personal-data-protection.html)), trang Chính phủ không nêu: CHƯA KIỂM nguồn chính thức |
| L3 | Luật Đ.9/10/11/12 (đồng ý theo mục đích, trước thu, rút đồng ý, mã hóa vẫn là dữ liệu cá nhân) và NĐ 356 Đ.4.1(c), Đ.6 (chứng minh được consent, không chọn sẵn) là căn cứ cho consent riêng của money | Quyết định 25.11 §7–8 đã đọc bản Công báo. Hôm nay: PDF Công báo tải được nhưng lớp chữ không trích được qua công cụ, các trang cổng Chính phủ và thuvienphapluat không trả toàn văn (403 hoặc chỉ thuộc tính) | Không đọc được điều khoản | **CHƯA KIỂM LẠI** hôm nay. Giữ nguyên là yêu cầu thiết kế; reviewer phải đọc điều khoản trên bản PDF có chữ trước khi bật |
| L4 | Hạn giữ bằng chứng consent đã rút (`L`) và hạn backup (`B`) phải có căn cứ pháp lý/mục đích | Quyết định §6 ghi chưa chốt số | Không có nguồn nào cho số | **CHƯA KIỂM** (không có con số để đối chiếu; đang chặn bật) |
| S1 | Apple: "Other Financial Info" gồm thu nhập, tài sản, nợ "hoặc thông tin tài chính khác"; "collect" là gửi khỏi máy để bên phát triển truy cập lâu hơn mức cần phục vụ request tức thời; dữ liệu là "personal data" theo luật riêng tư thì coi là linked | [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) | Phần Types of data, Linked, Collect/retention. Trang không ghi ngày cập nhật (chỉ ©2026) | ĐÃ KIỂM các định nghĩa. Việc bốn chuyện con rơi vào Other Financial Info là **suy luận thận trọng của dự án**, Apple không nêu đích danh |
| S2 | Google: "Other financial info" là thông tin tài chính khác như lương, nợ; xử lý "ephemeral" chỉ khi chỉ ở bộ nhớ và giữ không lâu hơn mức phục vụ request; ngoại lệ service provider chỉ khi xử lý thay theo chỉ dẫn; nhà phát triển tự chịu trách nhiệm khai đúng hành vi | [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) | Phần Financial info, Ephemeral, Service provider. Mục nhật ký thay đổi mới nhất trên trang: 05.12.2023 | ĐÃ KIỂM các định nghĩa. Vì thiết kế lưu revision/saved note nên **không** ephemeral; mapping bốn chuyện là suy luận của dự án |
| S3 | Apple App Review 5.1.1–5.1.2, Google User Data policy (disclosure và consent nổi bật, quyền xóa) | Quyết định §8 đã đọc 25.11 | Không đọc lại hôm nay | CHƯA KIỂM LẠI |

Kết luận của mục 1: có **hai nhóm** được kiểm hôm nay bằng văn bản chính thức (hiệu lực luật và nghị định; định nghĩa tài chính và "collect/ephemeral" của hai cửa hàng), đủ AC1 "ít nhất hai kết luận". Phần điều khoản consent của luật/nghị định **chưa** được đọc lại và không được coi là xác nhận. Bản khai store thật và `/privacy` phải kiểm theo cấu hình bản phát hành, không theo bảng này.

## 2. Thiết kế đã có và runtime chưa có (AC2)

Thiết kế nằm ở quyết định 25.11 và [data map](../legal/store-privacy-data-map.md#money-context-design-delta--2026-11-25-not-implemented), đã merge; **không làm lại**. Điểm đã đúng, đối chiếu lại hôm nay:

| Yêu cầu AC2 | Thiết kế (đã merge) | Runtime hôm nay |
|---|---|---|
| Chỉ POST riêng, scope private | Quyết định §2 (khối JSON, "Lựa chọn chỉ gửi cho lần đọc đang yêu cầu qua POST context riêng"), US-03 AC23 ([US-03:426](../user-stories/US-03-doc-note-hom-nay.md)) | Integration: **chưa có** `money` (web `BackgroundLens` chỉ 5 giá trị, `apps/web/src/shared/api/client.ts:39`). PR #1127@1e56192a: `ContextProjectionRequest.money_situation` trong `daily_notes.py`, ba DTO downstream từ chối `money`, `money` bắt buộc đúng một chuyện con, voice chỉ `direct` |
| Không số tiền, không free text | Quyết định §2 ("Từ chối mã lạ, mảng, số tiền, free text"); data map dòng 295 | PR #1127: enum đóng 4 mã, lỗi 422 không phản chiếu giá trị (test `test_money_lens_api.py`, 27 passed theo thân PR; **tôi chưa tự chạy lại**) |
| Không URL, log, cache | Quyết định §5 "Cache, export và native"; data map bảng "Downstream boundaries" | PR #1127: phản hồi `no-store` cho POST context. Chưa có bằng chứng cho GET history/saved/export, canary log/network (đó là việc #690 cho phần nền; mục money chưa có) |
| Không AI | Quyết định §2 | PR #1127: `external_generation_authorized=False` khi money, kể cả consent AI chung bật. Chưa chặn ở worker/adapter (chưa có đường money tới đó) |
| Rollback | Quyết định §9 (reader tương thích, SHA sàn BE và UI, tắt cờ không bỏ reader) | **Chưa có** SHA sàn nào, chưa có diễn tập. Thân PR #1127 nói rõ chưa lưu revision mã hóa: bài tiền hiện là lớp trình bày lúc đọc |
| Cờ tắt mặc định | Quyết định §9 | PR #1127: `money_lens_enabled=False`, `money_hmac_keys=None` trong `config.py`; khi tắt trả 403 `MONEY_LENS_DISABLED` |
| Fail closed | Quyết định §5–6 | PR #1127: thứ tự cờ, DAILY_NOTE, key ring, consent (`DenyAllMoneyConsent` mặc định từ chối), câu duyệt. Trên dữ liệu thật mọi request money đang bị từ chối vì 16 câu `lens.money.*` vẫn `pending` ([copy_registry.json:16337](../../apps/api/app/domains/content/copy_registry.json) trở đi) |

Tóm lại: thiết kế đầy đủ; runtime mới có **lớp cổng và lớp trình bày** trong một PR draft chưa merge. Chưa có lưu trữ, consent, journal, xóa, export, UI.

## 3. Bảng điều kiện bật (AC3)

Cột "Task" là task sở hữu phần việc. Không dòng nào dưới đây được coi là xong nếu cột bằng chứng ghi "chưa có".

| Hạng mục | Điều kiện trước bật (nguồn thiết kế) | Task | Trạng thái | Bằng chứng / còn thiếu |
|---|---|---|---|---|
| Consent riêng `money_context`, đa generation `E` | Quyết định §6; data map dòng 303 | #935 (issue mở, 0 comment, chưa có người nhận); #711 phối hợp | **Chưa có.** OFF | Bảng consent hiện có ràng buộc duy nhất `(guest_id, purpose)`: `apps/api/app/domains/guest/tables.py:37` (index `ix_consents_guest_purpose`), nên chưa chứa được nhiều generation. Chưa có API accept/status/withdraw, chưa có migration. #1127 chỉ có interface `MoneyConsentChecker` mặc định từ chối. Còn thiếu: người thực hiện và reviewer độc lập cho #935, schema đa generation, chữ consent do owner duyệt |
| Chữ `/privacy`, disclosure, consent | Quyết định §7; data map "Privacy copy and official-source gate" | #935; cổng owner R2 | **Chưa có.** Giữ ở owner | Không soạn trong #1121. `ConsentPage.tsx` chưa nhắc money. 16 câu `lens.money.*` `pending` (câu của góc, không phải câu consent) |
| Khóa HMAC riêng, key ring có phiên bản | Quyết định §4; data map dòng 302 | #711 (code); cấp secret là mục owner **LL-HMAC-20261210** | Code: có trong PR #1127 (`money_lens.py`, `MoneyKeyRing.parse`, `identity()`), chưa merge. Secret: **chưa cấp** | Thiếu: merge #1127, cấp khóa (owner), nơi giữ khóa tách khỏi DB, quy trình xoay. Không dùng `guest_hash_key`: đúng trong #1127. Chưa có test xoay k1→k2 trên bản ghi thật vì chưa có lưu trữ |
| Lưu revision mã hóa, replay, khóa giao dịch đa key, không cột plaintext money | Quyết định §3–4 | #711 | **Chưa có** | Thân PR #1127 ghi rõ "CHƯA" (replay, key ring dùng cho `lens_variant/scope_key/plan_key/revision_key`, đọc lại đúng bản đã thấy, lưu riêng, export). Đây là phần chặn lớn nhất của #711 |
| Journal xóa độc lập snapshot | Quyết định §6 "Rút đồng ý" bước 4; data map dòng 304 | #935 (schema/journal), #711 | **Chưa có** | Cần khóa journal riêng và nguồn replay độc lập: dịch vụ/quyền mới là mục owner, không cấp trong #1121. Chưa có marker, chưa diễn tập restore |
| Retention: `L`, `B`, `D = revoked_at + L + B + 6 giờ` | Quyết định §6 "Thời hạn và backup" | #935 chốt số; owner/ops xác nhận backup thực tế | **Chưa có số** | Quyết định ghi thẳng "chưa chốt"; mặc định journal 15 ngày không chứng minh phủ mọi backup. Xem thêm [backup-restore-and-deletion-reconciliation.md](../operations/backup-restore-and-deletion-reconciliation.md). L4 ở mục 1 là CHƯA KIỂM |
| Backup/restore không hồi sinh dữ liệu đã rút | Quyết định §6, §10 AC4 | #935, #711 | **Chưa có** | Chưa có test restore trước/tại/sau `purge_at`; chưa kiểm hạn backup của bên hạ tầng |
| Export "Dữ liệu của tôi" có money, hủy khi rút thắng | Quyết định §5, §6 bước 5; data map dòng 305 | #711 (BE), #935 (fence) | **Chưa có** | Có route export chung `apps/api/app/api/v1/routes/data_export.py` nhưng chưa biết gì về money. #1127 ghi chưa có export bài tiền |
| Native (iOS/Android): file tạm, backup thiết bị, WebView cache, quyền | Quyết định §5 "Cache, export và native"; MASVS-STORAGE-2/MASTG | #712 (UI), #690 phần nền đã đóng; native money chưa có việc rõ | **Chưa có** | Chưa có kiểm native riêng cho money. Không xin quyền nền tảng mới. Thiếu chủ sở hữu cụ thể cho kiểm iOS/Android: ghi như khoảng trống điều phối, không tự mở việc |
| UI chọn góc và chuyện con, không tự điền, không offline queue | Quyết định §10 (#712); issue #712 | #712 (phụ thuộc #711) | **Chưa có** | Web chưa có `money` (xem mục 2). Chưa có màn hình, chưa có thông báo cờ tắt |
| Chia sẻ, giữ việc, feedback bị chặn cho bài tiền | Quyết định §5; US-03 §25, US-05 §21 | #711 | Một phần, **PR #1127 draft** | #1127: ba DTO từ chối money; bài tiền không có held action/feedback. Chưa kiểm provenance revision (chưa có revision money). Delta US-03/US-05 chưa có review độc lập ghi nhận |
| Câu chữ bốn chuyện con | #710 | #710 (đã đóng) | Đã soạn, **chưa được duyệt** | 16 mục `lens.money.*` đều `status: pending` (copy_registry.json:16337–16430); `money_copy()` trả `None` đến khi đủ bốn câu duyệt (`money_lens_copy.py:50`) |
| Hồ sơ đánh giá tác động/chuyển dữ liệu ra nước ngoài (hosting) | Quyết định §7 | Owner/#935 | **Chưa có bằng chứng** | Quyết định yêu cầu xác định lập mới hay cập nhật; chưa có tài liệu ghi nhận. Không tự nhận miễn trừ |
| Khai Apple App Privacy / Google Data Safety | Quyết định §7; data map "Proposed … answers" | Phát hành/owner | **Chưa có** (suy luận dự án) | Khai phải khớp binary và cấu hình bật; hôm nay chưa nộp gì, không đổi khai báo hiện hành |
| Canary rò rỉ (log/network/URL/error/cache/file) cho money | Quyết định §10 | #690 (đã đóng, phần nền), #711 | **Chưa có cho money** | Cần canary riêng và một ca cố ý rò để chứng minh báo đỏ |
| Diễn tập rollback (SHA sàn BE và UI) | Quyết định §9 | #711, #712 | **Chưa có** | Chưa có SHA sàn; chưa có diễn tập |

## 4. Cổng owner và trạng thái bật (AC4)

- **Chữ privacy, consent, disclosure** và **việc bật thu dữ liệu mới** (nhận chuyện tiền, revision, receipt consent) thuộc cổng owner R2 ([luật đang hiệu lực](../operations/luat-dang-hieu-luc.md)). Tài liệu này không viết, không duyệt thay.
- Mục **khóa HMAC** liên quan mục owner **LL-HMAC-20261210**; chỉ nhắc mã, không chép nội dung.
- Hôm nay có **ít nhất sáu** bằng chứng còn thiếu nên trạng thái bắt buộc là **OFF**: (1) consent `money_context` và schema đa generation; (2) chữ privacy/consent do owner duyệt; (3) khóa HMAC được cấp và lưu trữ mã hóa + replay chạy được; (4) journal xóa độc lập và `L`/`B`/`D` được chốt; (5) câu `lens.money.*` được duyệt; (6) UI #712 và kiểm native. Thêm: hồ sơ tác động, khai store khớp bản phát hành, canary và diễn tập rollback.
- Phần làm sẵn và để tắt (code cờ tắt, test) không cần owner chờ; chỉ khi bật thu dữ liệu mới cần owner. Không đặt owner wait cho việc local.

## 5. Phần chưa làm trong #1121

- Không đọc lại được điều khoản consent trong Luật 91/2025/QH15 và NĐ 356 (L3), con số `L`/`B` (L4), Apple 5.1.x và Google User Data policy (S3): reviewer đọc bản PDF có chữ.
- Không tự chạy lại test của PR #1127; số liệu "27 passed" lấy từ thân PR.
- Không sửa data map: đối chiếu thấy các dòng money vẫn đúng với integration (nó mô tả thiết kế, ghi "not implemented"). Khi #1127 merge thì dòng "runtime" cần cập nhật ở PR đó hoặc PR sau.
- Không bật cờ, không tạo secret, không đổi code, không đổi `copy_registry.json`.
