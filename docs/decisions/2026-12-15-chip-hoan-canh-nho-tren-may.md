# Chip "Mình đang…" được nhớ trên máy người dùng (#707, mức L)

Ngày: 15.12.2026. Người viết: Claude (subagent, line B, kế hoạch 7 tuần). Việc: [#707](https://github.com/honghanh153-creator/la-lanh/issues/707) (cha #706, #1122). PR nháp: [#1205](https://github.com/honghanh153-creator/la-lanh/pull/1205). Tài liệu này không viết chữ privacy nào, không bật cờ, không đổi `copy_registry.json`.

## 1. Bối cảnh

Chip "Mình đang…" trên Home cho người dùng chọn 1 trong 4 hoàn cảnh (`job_search`, `study_and_work`, `money_tight`, `family_pressure`). Hoàn cảnh sống là thông tin riêng tư (tiền, gia đình). Hôm nay chip nằm sau cờ build `SITUATION_CHIP_ON = false`, không ghi gì. Owner đã chọn phương án "ab2" (18.11.2026, ghi ở #707): nhớ lựa chọn giữa các lần mở app, chỉ trên máy, có nút xóa ngay, tự xóa khi xóa lịch sử, xóa hồ sơ hoặc đăng xuất.

## 2. Lựa chọn đã cân nhắc

Bốn phương án A–D lấy từ comment Plan của #707 (15.12). Phương án E là phương án thay thế hiển nhiên khác, không có trong Plan.

| | Cách | Kết luận |
|---|---|---|
| A | Không lưu (như hôm nay) | Loại: không đạt "ab2" (Plan) |
| B | `localStorage`, chỉ mã đóng, gắn phiên, xóa qua đường xóa chung | **Chọn** (Plan). Cùng khuôn với `laLineMemory` |
| C | `sessionStorage` | Loại: mất khi đóng tab, không "nhớ giữa các lần mở" (Plan) |
| D | Lưu ở máy chủ | Loại: trái quyết định owner "chỉ trên máy" (Plan) |
| E | `localStorage` không gắn phiên | Không chọn: người khác đăng nhập trên máy dùng chung sẽ thấy lựa chọn. Không có trong Plan |

## 3. Quyết định

Chọn B. Mô-đun `apps/web/src/shared/storage/situationMemory.ts`:

- Khóa `la-lanh-situation-chip-v1` = `{ v: 1, scope, situation }`. `situation` chỉ là mã đóng (1 trong 4), không nhãn, không giờ, không id tài khoản. `scope` là mã phiên hiện tại của app.
- Khóa phụ `la-lanh-situation-chip-clears-v1` chỉ là một số đếm lần xóa, để tab mở trước lúc xóa không ghi lại được.
- Cờ nằm trong mô-đun: cờ tắt thì không đọc, không ghi, dù ai gọi. Xóa thì luôn chạy.
- Đọc: sai dạng, thừa trường, mã lạ thì bỏ qua và xóa; phiên khác thì bỏ qua.
- Ghi chạy dưới Web Lock và chỉ khi phiên và số đếm xóa còn như lúc chip mở.
- Đường xóa: "Bỏ chọn" hoặc bấm lại lựa chọn đang chọn; `clearPersonalDataOnDevice` (xóa hồ sơ, đăng xuất, đổi phiên); nút xóa lịch sử ở Hồ sơ. Xóa hỏng thì báo không xong, không im lặng: chip giữ lựa chọn hiện và dùng câu đã duyệt `privacy.history-clear-device-failed`, bấm lại để thử lại (vòng sửa r1).
- Mở tab mới cùng cookie (chưa có mã phiên trong tab): lần khởi tạo nguội này giữ đúng bản ghi có `scope` bằng mã phiên máy chủ vừa xác nhận, phần dữ liệu cá nhân khác vẫn bị xóa như cũ; mã phiên khác, bản ghi hỏng hoặc đổi phiên trong tab đang mở thì xóa hết. Tab đang mở theo dõi sự kiện `storage` của hai khóa trên, nên xóa lịch sử ở tab khác làm trống cả tab này (vòng sửa r1).

## 4. Hệ quả

- Dữ liệu: một mã đóng trên máy, không gửi, không log, không có trong export hay nhật ký xóa. Data map đã có mục "Situation chip delta"; Apple App Privacy và Google Data Safety không đổi theo cách đọc ở đó (dữ liệu chỉ xử lý trên máy).
- Người cầm máy đã mở khóa vẫn đọc được `localStorage` bằng công cụ trình duyệt, kể cả khi không qua app. Giảm thiểu: chỉ lưu mã đóng. Rủi ro còn lại, nói trong thông báo nếu owner muốn.
- Trình duyệt không có Web Locks: ghi không khóa, hiếm khi một tab cũ ghi được một lần sau khi xóa; bản ghi vẫn gắn phiên cũ và bị xóa ở lần xóa kế.
- Mã phiên theo tab: tab khác phiên không thấy lựa chọn (không bao giờ thấy của người khác).
- Native (Capacitor): **chưa làm, chưa kiểm** (sao lưu app, vị trí lưu của WebView, ảnh app-switcher). Cần rà MASVS/MASTG (MASVS-STORAGE) trước khi bật trên app native.
- Chữ privacy và dòng dưới chip: chưa có bản đã duyệt. Bản nháp pending ở `docs/content/2026-12-15-situation-chip-device-memory-privacy-draft.md`, chưa vào registry. Chữ chưa duyệt chặn phát hành, không chặn merge (R2 loại 3). Cờ giữ `false` tới khi owner duyệt chữ và ra lệnh bật (R2 loại 4).
- Luật VN: dùng kết quả đọc 05.12.2026 trong data map, chưa đọc lại hôm nay. Có thể một số hoàn cảnh là thông tin đời sống riêng tư; việc thông báo do owner quyết.

## 5. Cách hoàn tác

- Chưa bật (hôm nay): không có gì để hoàn tác, không ghi gì.
- Đã bật rồi cần tắt: đảo cờ về `false` và phát hành. Cờ tắt thì không đọc/ghi, và đường xóa chung chạy cả khi cờ tắt, nên mọi lần xóa (xóa lịch sử, xóa hồ sơ, đăng xuất, đổi phiên) vẫn dọn khóa này. Bản ghi của người chưa chạm đường xóa nào có thể còn trên máy tới lần xóa đầu tiên của họ: chưa kiểm có cần bước dọn chủ động khi tắt.
- Gỡ hẳn tính năng: revert PR #1205; khóa còn lại trên máy vô hại (một mã đóng, không ai đọc).
