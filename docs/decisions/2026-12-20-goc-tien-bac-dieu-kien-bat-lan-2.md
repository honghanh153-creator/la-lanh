# Góc Tiền bạc: điều kiện bật, làm mới theo code đã gộp (#1121, lần 2)

Ngày: 20.12.2026. Người viết: Claude (L7). Việc: [#1121](https://github.com/honghanh153-creator/la-lanh/issues/1121), phần còn lại của [#709](https://github.com/honghanh153-creator/la-lanh/issues/709). Mức M. Plan: [comment trên #1121](https://github.com/honghanh153-creator/la-lanh/issues/1121#issuecomment-7870809227). Chốt do Claude theo lệnh chị 19.12.

Tài liệu này **thay phần trạng thái** của [bảng 11.12](2026-12-11-goc-tien-bac-dieu-kien-bat.md), vốn viết khi API (#1127) chưa gộp và chưa có consent hay giao diện. Nó **không thay** [quyết định thiết kế 25.11](2026-11-25-goc-tien-bac-kien-truc.md) và **không thay căn cứ pháp lý**. Nó không bật tính năng, không cấp khóa, không viết chữ nào cho người dùng. Mốc đối chiếu: `collab/integration` @ `5988bab9` (đọc code, **chưa chạy lại test** trong lượt này; "có test" nghĩa là file test tồn tại, kết quả lấy từ review và CI của PR đã gộp).

Đã gộp trên integration: API và cờ tắt [#1127](https://github.com/honghanh153-creator/la-lanh/pull/1127), consent theo thế hệ và accept/status/withdraw [#1190](https://github.com/honghanh153-creator/la-lanh/pull/1190) (migration 0047 đã có trên production từ 18.12, cờ vẫn tắt), web đóng kín [#1238](https://github.com/honghanh153-creator/la-lanh/pull/1238).

## 1. Kết luận

**Mọi cờ vẫn phải TẮT.** Phần code chạy dưới cờ tắt đã gần đủ. Những gì còn thiếu để gọi là "đủ điều kiện bật" chia ba nhóm:

- **Của chị (R2):** chữ đồng ý riêng kèm mã phiên bản; đoạn `/privacy`; con số giữ bằng chứng đồng ý đã rút (`L`) và hạn backup (`B`); cấp khóa HMAC riêng (mục `LL-HMAC-20261210`); hồ sơ đánh giá tác động/chuyển dữ liệu; lệnh bật.
- **Của Codex (lô chữ):** tám câu `lens.money.*` còn pending, trong đó cả bốn nhãn chuyện con; câu `web.money.lens.name`. Khi bốn nhãn chưa duyệt, mọi yêu cầu tiền thật đều bị từ chối (`COPY_UNAPPROVED`).
- **Việc code còn làm được dưới cờ tắt:** nhật ký xóa độc lập bản chụp backup và dấu mốc theo thế hệ (AC5); đua trên PostgreSQL cho đọc/liệt kê/xuất so với rút; đối chứng âm trên PostgreSQL cho consent; canary rò rỉ riêng cho tiền ở web; nút rút đồng ý ở web; kiểm native; SHA sàn quay lui và diễn tập; lưu riêng bài đọc Góc Tiền bạc (đường lưu được phép, danh sách đã lưu, test AC-MONEY-S02/S03/S04; hiện hàng rào chặn mọi lần lưu bài tiền).

## 2. Bảng điều kiện (trạng thái hiện tại)

"Xong" = có code và có file test trên integration. Không dòng nào xong nghĩa là được bật.

| Hạng mục | Task | Trạng thái | Bằng chứng | Còn thiếu |
|---|---|---|---|---|
| Hợp đồng API: bốn chuyện con, sai thì 422 không phản chiếu, cờ tắt, fail closed khi thiếu khóa/consent/câu duyệt | #711 | **Xong** (code) | `routes/daily_notes.py:128-145`; `money_lens.py:297-325`; `config.py:65`; `tests/readings/test_money_lens_api.py`, `test_money_lens_storage.py` | Trên registry thật mọi yêu cầu bị từ chối vì nhãn chưa duyệt (hành vi đúng). Comment đầu `money_lens_copy.py:11-13` ("chưa ai gọi") đã cũ |
| Lưu revision mã hóa, khóa HMAC có phiên bản, xoay khóa, không dùng `guest_hash_key` | #711 | **Xong** (code) | `money_lens.py:82-199`; `readings/postgres.py:205-344`; test xoay `test_money_lens_storage.py`; PostgreSQL `test_money_lens_postgres.py` | **Khóa thật chưa cấp** (chị), nơi giữ khóa tách khỏi DB và quy trình xoay chưa có tài liệu |
| Consent theo thế hệ, accept/status/withdraw | #935 | **Xong** (code), một phần chứng minh | migration `20261214_0047`; `routes/money_consent.py:99-160`; `tests/guest/test_money_consent*.py`, `tests/db/test_money_consent_migration.py`, `test_money_consent_postgres.py`; bước CI `postgres-concurrency.yml:112-115` | Kết quả CI của từng lần chạy **chưa kiểm lại**; chưa có đối chứng âm trên PostgreSQL cho các đua consent; quy tắc nâng phiên bản chữ chưa chốt |
| Hàng rào đọc/xuất/tạo bài, và chặn lưu riêng bài tiền (AC3) | #935, #711 | **Xong** trên SQLite và TestClient; **một phần** trên PostgreSQL. Phần "cho phép lưu" **chưa có** (xem dòng sau) | `daily_notes.py:454-502`; `data_export/service.py:135-230`; `test_money_read_fence.py`, `test_money_delivery_fence.py`, `test_money_lens_data_rights.py` | Đua trên PostgreSQL chỉ có cho tạo và lưu so với rút (`test_money_lens_withdraw_postgres.py`); chưa có cho đọc, liệt kê, xuất. Tài liệu 14.12 mục 8 ghi "chưa" là đã cũ. Dòng này chỉ chứng minh hàng rào **chặn** lưu, không phải lưu được |
| Lưu riêng bài đọc Góc Tiền bạc: đường lưu được phép, danh sách đã lưu (US-05 §21; AC-MONEY-S02, S03, S04) | #711, #712, #935 | **Chưa có** (hiện bị chặn có chủ ý) | `apps/api/app/domains/saved/postgres.py:67` từ chối mọi revision tiền; `tests/readings/test_money_read_fence.py:340` kiểm đúng việc từ chối đó; `docs/reviews/2026-12-17-money-lens-712/README.md` mục 3 liệt kê "Lưu riêng" và danh sách đã lưu cho note tiền là còn thiếu; bộ test PostgreSQL của dòng consent và xóa kiểm lưu bản đọc theo góc, không kiểm `SavedNote` | `SavedNoteRequest` cho phép bài tiền đúng chủ, nguồn, consent, cờ; lưu lặp không tạo bản thứ hai; qua ngày hay đổi phiên bản vẫn đúng bản chụp E1 còn quyền; nhận lại E2 không bị dấu xóa E1 làm mất; giữ gốc khi còn bản lưu, bỏ lưu/rút/xóa dọn đúng; không có chữ tiền ở cột không mã hóa (S02). Danh sách và chi tiết luôn no-store, chỉ ngày và nhãn như bài nền, không lộ số bài ẩn (S03). Cờ tắt thì vẫn đọc, xuất, bỏ lưu nhưng không lưu mới, bấm Lưu đúng lúc cờ tắt không tạo bản ghi (S04). Phần web "Lưu riêng" cần chữ mới ở trạng thái pending. Không bật tính năng khi chưa có đường này và test của nó |
| Xóa khi rút đồng ý, thử lại không làm sống lại (AC4) | #935 | **Xong** (SQLite và PostgreSQL) | `money_erasure.py:91-145`; `test_money_withdraw_erasure.py`, `test_money_erasure_generation_scope.py`, `test_money_lens_withdraw_postgres.py` | Ca khôi phục từ backup chưa có test (xem dòng sau) |
| Nhật ký xóa độc lập bản chụp và dấu mốc, phát lại sau khôi phục (AC5) | #935 | **Chưa có** | Không có mã nhật ký riêng cho tiền trong `apps/api/app` | Khóa nhật ký, nguồn phát lại, định dạng dấu mốc; dịch vụ hay quyền mới nếu cần là mục của chị (không tự cấp) |
| Hạn giữ bằng chứng đã rút `L`, hạn backup `B`, `D = rút + L + B + 6 giờ` (AC6) | #935 | **Chưa có số** | Chỉ có công thức ở quyết định 25.11 mục 6; `docs/operations/backup-restore-and-deletion-reconciliation.md` nói backup hiện có giữ 14 ngày nhưng không có `L`, `B` cho tiền | Con số và căn cứ do chị chốt (R2); chưa chốt thì giữ tắt |
| Web chọn góc và chuyện con, đóng kín | #712 | **Xong** (build đóng kín) | `money/flag.ts` (`MONEY_LENS_ON=false`); `useMoneyLens.ts:69-110`; `HomePage.money.test.tsx`; `tests/e2e/money-lens.spec.ts`; ảnh `docs/reviews/2026-12-17-money-lens-712/` (chữ trong ảnh là chữ thử "(thử)") | Chưa có nút rút đồng ý ở web (client không gọi DELETE); chưa có canary rò rỉ riêng cho tiền (chỉ có canary không phản chiếu ở API); chưa kiểm trình đọc màn hình thật |
| Chữ đồng ý riêng, nút, mã phiên bản | #935 AC1 | **Của chị** | Không có chữ đã duyệt ở registry, web hay docs; web để `consent: null` nên góc không hiện; `money_consent_version` không có mặc định | Chị cung cấp hoặc duyệt. Bản nháp đề xuất ở mục 4, **chưa duyệt, không vào code hay registry** |
| `/privacy`, App Privacy (Apple), Data Safety (Google) | #935 AC8 | **Của chị** | `ConsentPage.tsx` và `/privacy` không nhắc tiền | Đoạn `/privacy` nháp ở mục 4; khai cửa hàng phải khớp bản phát hành thật |
| Câu chữ `lens.money.*` và `web.money.*` | #710 | **Một phần** | 8 trong 16 câu `lens.money.*` còn pending (`copy_registry.json`, từ dòng 16367); `web.money.lens.name` pending; `web.money.lens.detail`, `web.money.back` đã duyệt | Codex duyệt theo lô chữ; khi duyệt thì cờ `approved` ở `moneyCopy.ts` phải theo (test ghim sẵn) |
| Hồ sơ đánh giá tác động/chuyển dữ liệu ra nước ngoài | — | **Của chị** | Chưa có tài liệu | Xác định lập mới hay cập nhật; không tự nhận miễn trừ |
| Quay lui: SHA sàn cho máy chủ và giao diện, diễn tập | #711, #712 | **Chưa có cho tiền** | Chỉ có mốc ảnh ứng dụng chung `la-lanh:8d682aabd435` trong `production-release-2026-12-18/receipt.md` | SHA sàn riêng và một lần diễn tập |
| Native iOS/Android | #712 | **Chưa kiểm** | `docs/reviews/2026-12-17-money-lens-712/README.md` ghi "chưa kiểm"; không có mã tiền trong `apps/mobile` | Kiểm riêng theo MASVS-STORAGE-2; không xin quyền nền tảng mới |
| Chia sẻ, giữ việc, phản hồi bị chặn cho bài tiền | #711 | **Xong** (code) | Ba DTO từ chối `money`; `test_money_revision_readers_inventory.py` | Delta US-03 §25 và US-05 §21 chưa có review độc lập ghi nhận |
| Hợp đồng OpenAPI | #711, #935 | **Xong** | `packages/contracts/src/v1.ts:1639-1652`, `:3502` | `pnpm contracts:check` chưa chạy lại trong lượt này |

## 3. Đối soát nguồn chính thức

Lần đọc ngày 11.12 vẫn là bản đối soát mới nhất: [mục 1 của bảng 11.12](2026-12-11-goc-tien-bac-dieu-kien-bat.md#1-đối-soát-nguồn-chính-thức-ac1). Hai nhóm đã kiểm bằng văn bản chính thức (hiệu lực Luật 91/2025/QH15 và NĐ 356/2025/NĐ-CP; định nghĩa tài chính, "collect" và "ephemeral" của Apple và Google). **Chưa kiểm lại hôm nay:** điều khoản đồng ý trong luật và nghị định (bản PDF Công báo không trích được chữ qua công cụ), con số `L` và `B` (chưa có số để đối chiếu), Apple App Review 5.1.x và chính sách dữ liệu người dùng của Google Play. Reviewer phải đọc điều khoản trên bản có chữ trước khi bật. Báo cáo này không phải ý kiến pháp lý.

## 4. Bản nháp chữ cho chị duyệt (chưa duyệt, `owner-release-check`)

**Không để vào code, registry hay giao diện.** Web vẫn để `consent: null`, cổng đóng kín. Bản nháp chỉ để chị sửa hoặc thay. Chữ đời thường, ngắn (R15). `[...]` là chỗ chị chốt.

**Chữ đồng ý (hiện trước chuyện tiền đầu tiên, không chọn sẵn):**

> Chuyện tiền của bạn
>
> Để đọc theo chuyện tiền, bạn chọn một trong bốn chuyện. Lá không hỏi số tiền và không đoán bạn đang thiếu gì.
>
> Lựa chọn của bạn được dùng để viết bản đọc này và được lưu kèm bản đọc, chỉ bạn xem được. Bạn rút đồng ý lúc nào cũng được. Khi rút, Lá xóa các bản đọc về tiền của bạn. Bằng chứng bạn đã đồng ý được giữ thêm [L ngày] rồi mới xóa.
>
> [Đồng ý] [Không, quay lại]

Ý cần chị quyết: `L`; có nói rõ nơi lưu (máy chủ ở ngoài Việt Nam hay không) trong câu này hay chỉ trong `/privacy`; bản đọc đã giao trước lúc rút không thu hồi được nếu bạn đã chụp hay chép ra ngoài (quyết định 25.11 không hứa thu hồi file ngoài app).

**Đoạn `/privacy` (nháp):**

> Chuyện tiền. Nếu bạn chọn góc Tiền bạc, Lá nhận chuyện bạn chọn trong bốn chuyện có sẵn. Lá không hỏi số tiền. Chuyện bạn chọn và bản đọc đi kèm được mã hóa và lưu gắn với hồ sơ của bạn để mở lại đúng bản đã thấy; không dùng để quảng cáo, không chia sẻ và không gửi cho dịch vụ AI. Bạn rút đồng ý trong [chỗ rút] lúc nào cũng được; Lá xóa bản đọc về tiền, chỉ giữ bằng chứng đồng ý trong [L ngày]. Bản sao lưu hết hạn sau [B ngày].

## 5. Việc tiếp theo (không đợi chị)

1. Bản đồ dữ liệu `docs/legal/store-privacy-data-map.md`: đã đổi các dòng "chưa triển khai" thành "đã có dưới cờ tắt" trong PR này (dòng 5, 289–293, 303, 322, 328); giữ nguyên các dòng nhật ký, SHA sàn và hồ sơ.
2. Code dưới cờ tắt, mỗi việc một PR nhỏ, theo hàng review một PR mỗi lần: (a) nút rút đồng ý ở web; (b) canary rò rỉ riêng cho tiền kèm một ca cố ý rò; (c) đối chứng âm và đua đọc/liệt kê/xuất trên PostgreSQL; (d) nhật ký xóa độc lập (cần quyết định về khóa và dịch vụ trước, nên chỉ làm phần thiết kế và test giả lập); (e) lưu riêng bài đọc Góc Tiền bạc: đường lưu được phép ở API và test AC-MONEY-S02/S03/S04 (US-05 §21), rồi phần web "Lưu riêng" và danh sách đã lưu; hiện hàng rào chặn mọi lần lưu bài tiền, nên (e) phải xong trước khi bật.
3. Ghi vào file việc chờ duyệt của chị (R3, do coordinator chuyển): chữ đồng ý và `/privacy` ở mục 4, `L` và `B`, khóa HMAC, hồ sơ chuyển dữ liệu.

## 6. Không làm trong tài liệu này

Không bật cờ, không đổi `copy_registry.json`, không cấp khóa, không tạo consent, không đổi mã. Số "đã chạy" lấy từ review và CI của các PR đã gộp; lượt này chỉ đọc code và danh sách test.
