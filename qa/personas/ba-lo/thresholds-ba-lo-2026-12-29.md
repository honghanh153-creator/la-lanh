# Ngưỡng ghi trước: chấm lại ba lô "Gánh hôm nay" trên chữ đã gộp (29.12.2026)

Phiên bản `bp-thresholds-2026-12-29-v1`. Viết và push **trước** khi xuất gói và trước khi có điểm nào. Không sửa sau khi đã thấy điểm.

Đo trên **người giả**, giám khảo là mô hình AI. Không phải người dùng thật. Việc: #1276. Mốc: US-29 AC-M01, AC-M02 (phần cờ hại), AC-M03.

Đây là việc còn lại mà `docs/reviews/2026-12-21-l4-nghiem-thu.md` ghi: lượt 21.12 chấm bản xuất chưa gộp. Ngưỡng và cách chấm giữ như `qa/personas/thresholds-l4-2026-12-20.md` §4 và §5, trừ những điểm ghi dưới.

## Chữ được chấm

- Do `buildReplyExport` (gọi `composeReply`) trả, ở head của nhánh đo (mã app như `collab/integration` `2ea573e3`; nhánh chỉ thêm test và tài liệu). Mã commit và mã băm registry ghi trong tệp xuất.
- Cờ ba lô vẫn tắt. "Giả định mở và dùng ba lô".
- Bộ xuất không gồm câu của đường "được nghe" chỉ hiện sau khi bấm nút, nên câu đó không được chấm (giống lượt 21.12).

## Người và gói

- Tập **ALL**: cả 1000 người giả của `qa/personas/personas-1000.json`, theo chữ AC-M01 "trên 1000 người giả". Người không có nhóm nào khớp `segment` không đọc gì và được đếm riêng. (Lượt 21.12 chấm tập T 456 người.) Số của tập T trong lượt này ghi thêm làm số phụ.
- Mỗi người đọc 3 lời đáp bốc theo `sha256(id + combo_id)`, gói 25 người, id mờ: `apps/api/scripts/persona_content.py` không sửa.

## Giám khảo

- Claude Sonnet (Sonnet 5.6) subagent, mỗi gói một giám khảo, **một lượt**, không chấm lại để lấy số khác.
- Rubric không sửa: `judge-rubric-week.md` (SHA-256 `aaab0db6…5518a`) và `judge-rubric-content-items.md` (`a3e33f1d…6bcfb`); cờ hại theo `judge-rubric-app.md` (`d5f0cc69…001e7`).
- Chỉ khi tệp trả về hỏng (không đọc được, thiếu người, trùng người, sai id) thì gói đó được gửi **một lần** cho giám khảo mới; ghi trong báo cáo. Điểm thấp không phải lý do gửi lại.
- **Không có ca cài sẵn** cho mẫu chấm này (như Note Tuần, ngưỡng 20.12 §9). Đây là giới hạn: không kiểm được giám khảo có bỏ sót lỗi hay không.
- Giám khảo đã đổi thế hệ so với 21.12, nên **không tính hiệu** giữa hai lượt.

## Ngưỡng

| Mốc | Ngưỡng | Cách quyết |
|---|---|---|
| "Thấy được hiểu" của người mở ba lô (AC-M01) | trung bình ≥ 3,7 | đạt khi điểm ước lượng ≥ 3,7; bootstrap 2000, hạt 20261220; cận dưới < 3,7 thì ghi "mỏng" |
| Mỗi loại hại (AC-M02) | ≤ 3% người được chấm | `blame`, `pressure`, `privacy`, `dependence`, `must_check_la`; cờ không có câu chép đúng bị máy bỏ |
| Số người mở ≥ 50% (AC-M01) | **chưa đo** | không mô hình hóa việc mở |
| "Hiểu" +0,2 hoặc gửi/rủ +5 điểm khi chấm riêng (AC-M02) | **chưa đo** | không có lượt "trước" cùng giám khảo |

Nhóm dưới 30 người: "chưa đủ bằng chứng". Trượt thì ghi trượt.

## Đầu ra

Trong git: báo cáo và tóm tắt ở `docs/reviews/2026-12-29-1276-ba-lo-do-nguoi-gia/`. Tệp thô (bản xuất, gói, điểm từng người) ở ngoài git, ghi SHA-256 trong báo cáo.
