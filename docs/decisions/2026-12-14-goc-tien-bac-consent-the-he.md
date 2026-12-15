# Góc Tiền bạc: thế hệ consent và API accept/status/withdraw (#935 AC2)

Ngày: 14.12.2026. Người viết: Claude (subagent của autopilot, line A, kế hoạch 7 tuần). Việc: [#935](https://github.com/honghanh153-creator/la-lanh/issues/935), mức L. Review: Codex (vòng tự động) và Antigravity phản biện, theo phiếu.

Tài liệu này **không thay** [quyết định #709](2026-11-25-goc-tien-bac-kien-truc.md) và [checklist 11.12](2026-12-11-goc-tien-bac-dieu-kien-bat.md). Nó chốt phần #709 mục 6 để lại cho #935: **thiết kế schema cho "generation identity"** mà AC2 đòi review, và phần API phía máy chủ chạy được dưới cờ tắt. Nó không viết chữ privacy/consent/disclosure nào (owner-only, AC1), không bật thu dữ liệu, không cấp secret, khóa, dịch vụ hay quyền.

## 1. Phạm vi

Làm trong đơn vị này (AC2 phía server, một phần AC7):

- Migration 0047 và model `ConsentRow`: nhiều generation cho purpose `money_context`.
- Miền `app/domains/money_consent/`: lưu, quy tắc, và `money_generation(guest_id)` đúng giao diện `MoneyConsentChecker` mà PR #1127 (#711) đang chờ.
- Route `POST|GET|DELETE /v1/session/money-consent` sau cờ `money_consent_enabled` (mặc định tắt) và `money_consent_version` (không có mặc định).
- Chặn đường consent chung (`save_consent`, `revoke_consent`, `has_consent`) khỏi purpose này; export bỏ receipt money đã rút.

**Không làm** (AC còn lại, mục 8): chữ và version do owner duyệt (AC1), fence create/read/list/history/saved/export (AC3), xóa plan/revision/saved_note/hidden root (AC4), journal độc lập và marker theo từng generation (AC5), `L`/`B`/`D` và purge receipt (AC6), data map/store/privacy/`pnpm check` đầy đủ (AC8), UI (#712), phần money của #711.

## 2. Vấn đề của schema hiện tại

`consents` có unique `(guest_id, purpose)` và `save_consent` ghi đè dòng khi accept lại (`revoked_at = NULL`, đổi `version`, `accepted_at`). Với money, một dòng duy nhất bị ghi đè nghĩa là: không có `E` bất biến để khóa dữ liệu theo từng lần quyền (`H(k, ..., [O,P,E,"money"])`, #709 mục 4); rút rồi đồng ý lại làm sống lại chính dòng cũ; bằng chứng lần rút bị xóa. Đó là đúng điều AC4 cấm ("reaccept dùng lần quyền mới", "không hồi sinh").

## 3. Phương án cho generation identity

| Phương án | Ưu | Nhược | Kết luận |
|---|---|---|---|
| **A. Mỗi lần accept là một dòng mới trong `consents`; `E = id` UUID server sinh; hai index một phần** | Đúng #709 mục 6 đã merge; cascade xóa tài khoản và export hiện có dùng lại; không bảng mới trong data map; purpose cũ giữ nguyên luật một dòng | Bảng chung nên mọi đường ghi chung phải được chặn khỏi purpose này (làm ở mục 5); cần migration constraint | **Chọn** |
| B. Bảng riêng `money_consent_generations` | Cách ly hoàn toàn khỏi code consent chung | Kho consent thứ hai: data map, export, xóa tài khoản, erasure phải làm lại; lệch quyết định đã merge mà không có lý do mạnh hơn | Không chọn. Nếu reviewer thấy rủi ro bảng chung lớn hơn, chuyển sang B là thay một model và một migration |
| C. Một dòng, thêm cột đếm hoặc ghi đè khi accept lại (hành vi `save_consent` hôm nay) | Không đổi index | `E` không bất biến, mất bằng chứng rút, dữ liệu khóa theo đếm cũ có thể sống lại | Loại |
| D. `E` suy ra từ HMAC(owner, version, accepted_at) | Không cần cột | Cần khóa HMAC (chưa cấp), trùng khi retry cùng thời điểm, không giải thích được bằng một dòng | Loại |

### Phương án A: bất biến

- `E` là `consents.id` (UUID v4, server sinh). Không bao giờ do client gửi, không trả ra client, không log.
- `purpose`, `version`, `accepted_at` của một dòng không bao giờ bị UPDATE bởi mã money. `revoked_at` chỉ được ghi một lần: `UPDATE ... WHERE revoked_at IS NULL`.
- `ix_consents_guest_purpose` vẫn unique `(guest_id, purpose)` nhưng chỉ cho `purpose <> 'money_context'`: mọi purpose khác chạy y như trước.
- `ix_consents_money_active_version`: unique `(guest_id, version)` khi `purpose = 'money_context' AND revoked_at IS NULL`. Đây là khóa idempotency: retry cùng lần accept lấy lại đúng `E`; sau khi rút thì được tạo dòng mới (đồng ý lại = `E` mới); hai version khác nhau cùng sống được (nâng version không tự rút hay ghi đè receipt cũ, #709 mục 6).
- Rút áp dụng cho mọi dòng chưa rút của purpose trong một giao dịch dưới khóa dòng `guest_sessions` (cùng khóa với các đường consent khác), nên một lần rút đã commit là hàng rào cứng với request đọc generation sau đó.
- Migration chỉ đổi hai index, không cột, không dữ liệu; chưa có dòng money nào khi cờ tắt. Downgrade từ chối chạy khi một guest có hơn một dòng money, không xóa bằng chứng để vừa index.
- Migration được kiểm bằng DDL thật trên SQLite (`tests/db/test_money_consent_migration.py`) và, theo CI báo cáo, trên PostgreSQL 17: suite `apps/api/tests/guest/test_money_consent_postgres.py` chạy ở bước riêng của `.github/workflows/postgres-concurrency.yml`; run 49259289080 tại head `a18ac049a8b9` của PR #1190 được báo xanh, phủ migration 0047 up/down, hai accept đồng thời, accept đua withdraw, hai withdraw đồng thời, accept lại = thế hệ mới. **Còn thiếu:** negative control trên PostgreSQL (chưa bẻ code để thấy test đỏ), quy tắc tương thích version khi nâng, và bằng chứng interleaving nào thực sự xảy ra (test không ghi lại thứ tự thực).

## 4. Cổng fail-closed của `money_generation(guest_id)`

Trả `None` (không có quyền) trong mọi trường hợp sau, và chỉ khi tất cả đúng mới trả một UUID:

1. `money_consent_enabled` đang bật;
2. `money_consent_version` đã được cấu hình. Đây là id mờ của chữ owner đã duyệt (R2); không có mặc định, không có chữ trong code. Chưa có approval thì để trống và không gì mở;
3. phiên guest còn `active` và chưa hết hạn;
4. có một dòng chưa rút đúng version hiện hành.

Consent của version cũ vẫn là một dòng sống nhưng **không** được trả: quyền đọc dữ liệu của `E` cũ khi nâng version cần quy tắc tương thích do owner/nội dung duyệt (#709 mục 6 nói "nếu chưa xác định được thì chặn quyền đó"). Đơn vị này chặn; việc xác định tương thích là việc còn lại.

Bảng từ chối của route (cờ tắt trả 404 y như đường không tồn tại; không lộ route tồn tại):

| Tình huống | Accept | Status | Withdraw |
|---|---|---|---|
| Cờ tắt | 404 | 404 | 204 (rút luôn dùng được) |
| Cờ bật, chưa có version | 503 `MONEY_CONSENT_UNAVAILABLE` | 503 | 204 |
| Không phiên | 401 | 401 | 401 |
| Thiếu/sai Origin hoặc CSRF | 403 | n/a (GET) | 403 |
| Version khác version hiện hành, rỗng, quá dài | 422 | n/a | n/a |
| Có trường thừa (generation, guest, ...) | 422 | n/a | n/a |

Mọi phản hồi `no-store`, lỗi không phản chiếu input. Admission middleware giới hạn theo peer/toàn cục. Cờ tắt kiểm trước khi đọc body (body thiếu, `{}`, JSON hỏng, sai content-type đều 404, không 422; #1191). Ngoại lệ đã biết: admission chọn theo đường dẫn, không biết cờ, nên vượt 30 request/phút/peer thì đường money trả 429 còn đường không tồn tại vẫn 404; test `test_money_consent_disabled.py` ghi lại điều này, chưa đổi middleware. Rút khi cờ tắt vẫn chạy (#709 mục 9: tắt kỹ thuật không chặn rút). Rút khi chưa có gì: 204, không phân biệt được "chưa từng đồng ý".

## 5. Chặn đường consent chung

`PostgresGuestRepository.save_consent` ghi đè một dòng mỗi purpose (sống lại dòng đã rút); `revoke_consent` UPDATE mọi dòng của purpose (ghi đè giờ rút cũ, và replay `CONSENT_REVOKED` của journal sẽ rút cả `E2`). Cả hai, cùng `has_consent`, giờ từ chối purpose `money_context` bằng `ConsentPurposeInvalid`; chỉ `PostgresMoneyConsentRepository` được ghi. **Cố ý không ghi marker journal `CONSENT_REVOKED` cho money** trong đơn vị này: marker đúng phải theo từng `(O,purpose,E)` và độc lập DB (AC5), việc mà journal hiện tại chưa làm được. Không ghi marker sai tốt hơn ghi marker làm rút nhầm `E2` khi replay.

## 6. Dữ liệu cá nhân (G8)

| Dữ liệu | Có mới không | Ghi chú |
|---|---|---|
| Dòng `consents` money: `id` (=E), `guest_id`, `version` (id mờ), `accepted_at`, `revoked_at` | Có (receipt), nhưng **chưa dòng nào được ghi**: cờ tắt mặc định | Không chuyện con, số tiền, revision. Cascade xóa tài khoản. Export liệt kê receipt còn hiệu lực; receipt đã rút không còn trong export mới |
| Log | Không | Route không log; `E` không trả ra |
| Bên thứ ba/SDK/AI | Không | Không có |

Bật thu receipt là bật thu dữ liệu cá nhân mới: **cổng owner R2**, cần AC1 (chữ và version owner duyệt), AC6 (`L`, `B`, `D`) và AC8 trước. Không có gì trong PR này bật nó.

## 7. Câu hỏi để reviewer trả lời

1. Bảng chung (A) hay bảng riêng (B)? Lý do chọn A ở mục 3; đổi sang B nhỏ.
2. Chặn quyền của `E` version cũ khi nâng version (mục 4) có đủ an toàn làm mặc định đến khi owner chốt tính tương thích không?
3. Rút luôn trả 204 kể cả khi chưa từng đồng ý: chấp nhận được (không lộ trạng thái, idempotent)?
4. Race thật cần Postgres. Test SQLite chỉ chứng minh index chặn người thua và người thua đọc lại người thắng. Suite PostgreSQL `test_money_consent_postgres.py` (bước trong `postgres-concurrency.yml`) đã thêm accept/withdraw đua nhau, theo CI báo cáo xanh trên PostgreSQL 17 (run 49259289080, head `a18ac049a8b9`). Còn thiếu trước bật: negative control trên PostgreSQL và xác nhận các interleaving thực sự xảy ra.

## 8. AC còn lại sau đơn vị này

| Việc | Trạng thái |
|---|---|
| AC1 owner chữ/version và R2 | Chưa. Cần owner. `money_consent_version` để trống |
| AC2 | Phía server: xong dưới cờ tắt. Migration và race đã có suite PostgreSQL, CI báo xanh (run 49259289080). Còn: negative control trên PostgreSQL, quy tắc tương thích version, bằng chứng interleaving thực sự xảy ra |
| AC3 fence export/create/read/list/history/saved/save | Chưa (chỉ làm: export bỏ receipt đã rút). #711 gọi `money_generation` làm fence |
| AC4 xóa plan/revision/projection/saved_note/hidden root | Chưa |
| AC5 journal/marker theo từng E, replay độc lập | Chưa (xem mục 5) |
| AC6 `L`, `B`, `D`, purge receipt | Chưa. Cần chốt số và căn cứ |
| AC7 tests | Một phần: missing/stale/revoked/wrong-version/khác chủ/gọi trực tiếp/cancel/rút rồi accept lại/cờ tắt. Chưa: đua với create/read/list/history/saved/save/export, purge L/D, xóa tài khoản + restore, native |
| AC8 data map, store, privacy, hồ sơ, `pnpm check` đầy đủ, Author check độc lập | Chưa |

## 9. Cổng G1–G10 (L)

- G1 Tài liệu: #935 AC2/AC7, #709 mục 4/6/9, US-03 AC22/23/27 (không liên quan trực tiếp đơn vị này).
- G2 UI/UX: không đổi giao diện.
- G3 Câu chữ: không có chữ nào; id version là mờ.
- G4 BE/kiến trúc: mục 3 và 5.
- G5 FE/contract: OpenAPI và `v1.ts` có ba thao tác mới; chưa web nào gọi.
- G6 QC: `tests/guest/test_money_consent.py`, `tests/db/test_money_consent_migration.py`.
- G7 Bảo mật: owner từ cookie phiên; Origin và CSRF cho POST/DELETE; no-store; version so với cấu hình; client không đặt được generation hay owner; khác chủ không đụng nhau; admission; không echo input; không log.
- G8 Dữ liệu cá nhân: mục 6.
- G9 Release: không phát hành, không bật cờ, không secret.
- G10 Chi phí/license: không dịch vụ hay thư viện mới.
