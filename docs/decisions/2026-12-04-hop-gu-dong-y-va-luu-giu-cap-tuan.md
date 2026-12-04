# Hợp gu: ai đồng ý giữ ngày sinh, và giữ bao lâu ("Hai bạn tuần này")

- Ngày ghi: 04.12.2026. Việc: fix-forward #1045 của PR #830 (đã merge vào `collab/integration` ở `bba04756`).
- Phạm vi: lối vào và thời hạn lưu của "Hai bạn tuần này" (bảng `radar_weekly_pairs`), cùng link xem thẻ (`radar_share_cards`) ở phần dọn dữ liệu hết hạn.
- Trạng thái: **đã làm trong code** (#830). Hai công tắc `radar_weekly_pairs` và `radar_share_card_links` vẫn **tắt** khi phát hành.

## Ghi chú trung thực về bản ghi này

Bản ghi này viết **sau khi #830 đã merge**, để bù phần "kế hoạch 2–3 cách + quyết định kiến trúc" mà review của #830 báo thiếu (P2, `docs/operations/product-development-process.md` mục 7.2 và G4). Hướng đi do owner chọn (AR1, AV1, AQ1, AT1 ngày 21.11.2026, ghi ở spec §1a0); phần dưới đây so các cách làm kỹ thuật để thực hiện hướng đó. Bảng lựa chọn là đánh giá tại thời điểm ghi, không phải biên bản một buổi quyết định trước khi code, và không phải lời duyệt của owner hay Codex.

## Vấn đề

"Hai bạn tuần này" cần giữ ngày sinh của người thứ hai (B) tới 90 ngày. Đây là thu dữ liệu cá nhân mới (R2 loại 4). Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP coi đồng ý là việc của chính người có dữ liệu (spec §1e, đọc ngày 03.12.2026; bên kỹ thuật đọc, không phải đánh giá pháp lý). Trước #830, lối giữ duy nhất là ô tick của người gửi (A) trên form check riêng, tức A đồng ý thay B. AP2 đã bỏ form đó, nên tính năng không còn lối vào hợp lệ.

Ba câu hỏi kiến trúc:

1. Ai bấm đồng ý, ở màn nào, và máy chủ biết chắc điều đó thế nào.
2. Cặp đã giữ sống 90 ngày, còn kết quả gốc chỉ 30 ngày: sau 30 ngày B xoá cặp bằng cách nào.
3. Hết hạn thì dữ liệu có thật sự mất khỏi cơ sở dữ liệu không.

## Các lựa chọn cho lối vào (câu 1)

| | Lựa chọn | Được | Mất |
|---|---|---|---|
| A | Giữ ô tick của người gửi (A đồng ý thay B) | Không đổi gì | Không phải đồng ý của B; trái AP2 và cách đọc luật ở spec §1e |
| B | Ô riêng trên trang lời mời một ô, **B tự tick**, mặc định không tick; giữ ngay trong cùng giao dịch ghi lời đồng ý kết quả | Một bước, cùng lúc B đang nhập ngày sinh; máy chủ chỉ giữ khi request của chính B có `keep_weekly = true`; không cần tài khoản cho B | B phải quyết ngay khi đọc lời mời; câu trên trang phải nói đúng cả hai trường hợp có ô và không ô |
| C | B đồng ý sau, qua một link hay thông báo riêng | Tách rời hai quyết định | Cần kênh liên lạc với B (Lá không có), phải giữ ngày sinh tạm trong lúc chờ, thêm một luồng và một bảng |

**Chọn B** (owner AR1). C cần giữ ngày sinh trước khi có đồng ý, ngược mục tiêu. A không hợp lệ.

Hệ quả trong code:

- `GET /v1/public/radar/{token}` trả `weekly_offer` chỉ khi công tắc bật, đủ câu đã duyệt và A còn dưới 5 cặp (`RadarService._weekly_room`).
- `POST /v1/public/radar/current/accept-date` nhận `keep_weekly` (mặc định `false`); công tắc tắt mà gửi `true` thì 422.
- Đường check riêng của A gửi `keep_weekly` luôn 422: A không còn cách nào giữ ngày sinh của ai.
- Hết chỗ giữa lúc xem và lúc gửi: vẫn trả kết quả nhưng **không giữ**. Giữ ít hơn điều B cho phép là an toàn; báo lỗi sẽ làm B mất kết quả vì một giới hạn của A.
- Phiên bản đồng ý lưu theo cặp: `radar-weekly-recipient-v1`.
- Câu trên trang lời mời: `recipient-body` (AV1) chỉ hiện cùng ô; khi không có ô thì dùng `recipient-body-no-box` (câu 7 của AP2, đang chờ duyệt dưới id này); chưa duyệt thì không hiện câu giải thích nào, thay vì hiện câu sai.

## Các lựa chọn cho đường xoá sau 30 ngày (câu 2)

| | Lựa chọn | Được | Mất |
|---|---|---|---|
| A | Khoá ngoại `request_id` → kết quả, `ON DELETE CASCADE` | Đơn giản | Cặp bị xoá khi kết quả hết hạn ở ngày 30, tức không bao giờ sống tới 90 ngày như owner đã duyệt |
| B | Rút ngắn cặp còn 30 ngày cho bằng kết quả | Một đường xoá duy nhất | Trái AQ1 (90 ngày); phần mỗi tuần còn quá ngắn |
| C | Hai cột không khoá ngoại: `request_id` (rút kết quả trong 30 ngày xoá cặp cùng giao dịch) và `invite_token_hash` (cùng HMAC với `token_hash` của lời mời, nên link mời vẫn xoá được cặp cho đủ 90 ngày) | Giữ 90 ngày, B luôn có đường xoá bằng chính link B đang cầm; không lưu token thô | Hai chỉ mục mới; `request_id` có thể trỏ tới kết quả đã mất (cố ý) |

**Chọn C** (migration `20261121_0046`). Rút kết quả bằng biên nhận, phiên hoặc link đều xoá cặp (`_withdraw`); khi kết quả đã hết, `withdraw` qua link rơi xuống `_delete_weekly_by_invite`. A vẫn tắt được cặp trên Hôm nay; xoá dữ liệu khách hay tài khoản của A xoá theo (khoá ngoại `principal_id`).

## Các lựa chọn cho hết hạn (câu 3)

| | Lựa chọn | Được | Mất |
|---|---|---|---|
| A | Chỉ ẩn khi đọc (`expires_at > now`) | Không cần job | Ngày sinh đã mã hoá vẫn nằm trong cơ sở dữ liệu sau hạn |
| B | Job dọn hiện có (`scripts.cleanup_expired`) gọi một hàm xoá cứng cặp và link thẻ đã hết hạn | Dùng job đang chạy, một giao dịch, có số đếm trong log (không có dữ liệu cá nhân) | Xoá trễ tối đa một chu kỳ job |
| C | Lịch xoá riêng trong cơ sở dữ liệu (pg_cron) | Không phụ thuộc job | Thêm hạ tầng và quyền mới trên máy chủ thật |

**Chọn B**: `app.domains.radar.retention.purge_expired_keepsakes`, gọi từ `scripts.cleanup_expired`. Đọc vẫn ẩn ngay khi hết hạn (A vẫn giữ làm lớp thứ nhất).

## Quay lại (rollback)

- **Tắt nhanh, không cần phát hành:** `radar_weekly_pairs = false` (đang là mặc định). Trang lời mời không hiện ô, `keep_weekly = true` bị 422, Hôm nay không có thẻ tuần; cặp đã giữ vẫn xem và tắt được (`GET`/`DELETE /v1/radar/weekly` không phụ thuộc công tắc).
- **Mức sàn khi quay code cũ:** hai cột mới đều cho phép rỗng; code trước #830 không đọc chúng nên vẫn chạy với bảng đã migrate.
- **Hạ migration 0046:** bỏ `invite_token_hash` thì B mất đường xoá cặp bằng link sau ngày 30. Vì vậy chỉ hạ khi bảng `radar_weekly_pairs` không còn cặp nào có `invite_token_hash`; nếu có, xoá các cặp đó trước (giữ ít hơn là an toàn). Với công tắc tắt từ đầu, bảng này rỗng.
- Thứ tự khi phát hành: migrate trước, rồi mới chạy code mới (code mới ghi hai cột).

## Bằng chứng và phần còn mở

- Test API: `apps/api/tests/radar/test_weekly.py` (lối vào của B, 422 khi tắt và trên check riêng, hết chỗ thì không giữ, xoá qua rút kết quả và qua link sau 30 ngày, job dọn), `test_date_only.py`. Test web: `PublicRadarPage.test.tsx`, `ConsentPage.test.tsx`.
- **Còn mở (phần 2 của #1045):** test Playwright cho luồng lời mời và trang quyền riêng tư chạy trên trình duyệt thật, cùng ảnh 360 và 390 px. Các test component hiện tại giả lời đồng ý, nên chưa chứng minh được luồng trên trình duyệt.
- **Còn mở trước khi bật công tắc** (data map, mục "Hợp gu weekly pair delta"): đường để B hỏi và xoá theo hạn của Nghị định 356 Điều 5, bản xuất dữ liệu, hồ sơ đánh giá tác động. Câu `recipient-body-no-box` còn chờ owner duyệt. Bật công tắc và phát hành cần owner.

## Nguồn

- `docs/foundation/la-lanh-radar-hop-gu-spec.md` §1a0, §1e.
- `docs/legal/store-privacy-data-map.md`, mục "Hợp gu weekly pair delta" và "Hợp gu share card delta".
- `apps/api/app/domains/radar/service.py`, `retention.py`, `tables.py`, `consent_drafts.py`; migration `20261121_0046`; tại `bba04756`.
