# Góc Tiền bạc trên web: chọn góc và chuyện con (#712)

Ngày: 17.12.2026. Người viết: Claude (line A). Mức: **M** (issue ghi S; nâng lên M vì có bước đồng ý riêng và đổi giao diện chọn góc). Dữ liệu trong ảnh và test là dữ liệu giả. Gói này **không bật gì**: cờ web `MONEY_LENS_ON` là `false`, cờ máy chủ `money_lens_enabled` và `money_consent_enabled` giữ tắt.

Nguồn đã đọc: US-03 §25 (AC-MONEY-01..04), [quyết định #709](../../decisions/2026-11-25-goc-tien-bac-kien-truc.md) mục 2, 6, 9, 10, [điều kiện bật](../../decisions/2026-12-11-goc-tien-bac-dieu-kien-bat.md), route `money_consent.py`, POST `/daily-note/context`, `copy_registry.json`, [luật R1–R17](../../operations/luat-dang-hieu-luc.md), [quy trình](../../operations/product-development-process.md).

## 0. Phần nào đã có bằng chứng, phần nào chờ

| Phần | Trạng thái |
|---|---|
| Luồng web: chọn Tiền bạc, bước đồng ý, bốn nút, note đổi | **Đã làm, đóng kín.** Có test đơn vị qua `HomePage` thật và e2e ở 360/390 px (mục 3) |
| Chữ đồng ý riêng, nút Đồng ý/Không đồng ý, mã phiên bản chữ | **KHOẢNG TRỐNG, chặn bật.** Chưa có chữ đã duyệt ở đâu: API status chỉ trả `{version, consented}` (mã mờ), registry không có mục đồng ý cho Góc Tiền bạc. Theo #935 AC1 chữ do owner cung cấp. Web để `consent: null` nên góc **không hiện**. Không đặt chữ giữ chỗ |
| Bốn nhãn chuyện con | Có trong registry nhưng `pending` (#710). Web để `approved: false`, test ghim với registry |
| Tên góc "Tiền bạc", dòng mô tả, nút "Quay lại" | Câu mới của web, **chưa có trong registry**; để `approved: false`. Cần bên giữ registry thêm vào như `pending`, Codex duyệt (không phải chữ privacy) |
| Bật cờ | Chờ owner (R2 loại 2, 3, 4; R12) |

## 1. Hành vi

- Cổng đóng kín, cả ba phải đạt mới thấy góc: (1) cờ build `MONEY_LENS_ON` (file `money/flag.ts`); (2) mọi câu đã duyệt và có chữ đồng ý (`moneyCopyReady`); (3) máy chủ xác nhận (GET `/session/money-consent` trả 200 và đúng mã phiên bản của chữ đã duyệt; 404, 401, lỗi mạng hay mã khác = ẩn).
- Thiếu một trong ba: picker y như cũ, không gọi API nào (cờ tắt hoặc chữ chưa duyệt: không hỏi máy chủ).
- Mở "Đổi góc đọc" mới hỏi trạng thái. Không gửi gì trước khi bấm nút.
- Chưa đồng ý: bước đồng ý, không chọn sẵn; "Không đồng ý" = không gửi gì, note nền giữ nguyên. "Đồng ý" gửi đúng mã phiên bản đã hiện. 403 khi chọn chuyện (rút ở nơi khác) = hỏi lại.
- Bốn nút (không ô gõ chữ) gửi `{background_lens:"money", money_situation}` bằng một POST riêng; note tiền chỉ nằm trong state của trang.
- Note tiền: không nút chia sẻ, phản hồi, giữ việc, không link "Đọc đầy đủ"/"Vì sao hôm nay" (US-03 §25). Chọn góc khác hoặc "Để Lá chọn" thì quay về note nền. Đổi chart/phiên giữa chừng thì bỏ.

## 2. Ánh xạ AC

| AC | Bằng chứng | Trạng thái |
|---|---|---|
| AC1 góc mới cùng chỗ chọn góc, nút không ô gõ chữ | `HomePage.money.test.tsx` ("four buttons and no text box…"), e2e `money-lens.spec.ts`, ảnh 1–3 | **Đạt về code**; hiện cho người dùng bị chặn bởi khoảng trống chữ |
| AC2 không lưu ngoài cách góc hiện có; không URL, nhật ký, báo lỗi (#690) | test "leaves nothing behind" (storage, URL, tiêu đề, history, query cache, console), `moneyCopy.test.ts` quét nguồn (không Storage/URL/timer/console/useMutation), e2e so trước/sau và log | **Đạt** trên mô phỏng; chưa chạy trên bản triển khai thật |
| AC3 360/390 px, ≥44 px, bàn phím, trình đọc màn hình | e2e đo từng nút ≥44 px, không tràn ngang, không bị che, ở 360 và 390; test bàn phím (Enter, Space, focus về tiêu đề mỗi bước); nhóm có nhãn, tiêu đề nhận focus | **Đạt về đo máy** (WebKit mobile preset). Chưa thử VoiceOver/TalkBack thật |

Kiểm đối chứng (cờ tắt thì không đổi gì): test "flag off", "copy not approved (the real set today)", bốn ca máy chủ từ chối, "does not ask before the sheet is opened"; e2e bản build thật xác nhận picker còn sáu góc và không có request nào tới đường tiền.

## 3. Ngoài phạm vi, còn thiếu (AC-MONEY và DoD chưa đủ)

- Nút rút đồng ý trên web (API có; chữ nút/xác nhận là chữ consent, chờ owner).
- Danh sách đã lưu, "Lưu riêng" cho note tiền, bản xem trước bản nền có xác nhận, thông báo khi cờ tắt giữa phiên (chữ mới, #710/#712 pending), SHA sàn UI cho reader/history/saved, lối web cho client cũ.
- Native (Capacitor): chưa kiểm; web không đụng native.
- Thông báo chữ mới cần được thêm vào registry dưới dạng `pending` (file của apps/api, ngoài phạm vi việc này).

## 4. Ảnh

`360-*.png` và `390-*.png`: 1 danh sách có "Tiền bạc", 2 bước đồng ý, 3 bốn nút, 4 note sau khi chọn. **Chữ trong ảnh là chữ thử nghiệm đánh dấu "(thử)" / "[THỬ NGHIỆM]", không phải chữ đã duyệt**, chỉ có trong bản build tạm của test e2e.
