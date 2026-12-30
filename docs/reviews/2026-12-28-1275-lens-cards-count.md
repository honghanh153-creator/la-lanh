# Đếm trên người giả: lá chọn góc (US-30 AC-LC-11, #1275)

Ngày 28.12.2026, Claude. Đây là **mô phỏng trên người giả hư cấu**, không phải số người dùng thật.

## Kết luận ngắn

AC-LC-11 **đạt một phần**. Bước "gặp" đã đếm bằng máy. Bước "mở" và "làm hết" là **chưa đo** (ghi `null`, không ghi 0). Không có kết luận nào về mốc "thấy được hiểu từ 3,5" hay mốc hại.

## Chạy gì

- Ngưỡng ghi và push trước khi chạy: `qa/personas/lens-cards/thresholds-2026-12-28.md` (v2; lý do sửa từ v1 ghi trong file).
- Máy đếm: `apps/api/scripts/persona_lens_cards.py`, API thật trong tiến trình, SQLite tạm, không mạng, không nhà cung cấp, không tốn phí.
- SHA đã chạy: `aab36117ad52d94c77baaf501558517661fdb369`. Bộ người giả: `qa/personas/personas-1000.json`, ngày 1, 8, 15, 22.
- Cờ: chỉ trong tiến trình đo coi `LENS_CARDS_ON` bật và sáu câu đã duyệt. Code phát hành: cờ tắt, chữ còn chờ duyệt.
- Kết quả máy đọc được: `qa/personas/lens-cards/result-2026-12-28.json`.

```bash
cd apps/api
uv run python -m scripts.persona_lens_cards --out <file.json>
```

## Số đo

1000/1000 người chạy xong, không lỗi; cả 1000 có note ở đủ bốn ngày.

| Nhóm | Người | Gặp | Mở | Làm hết | Kết luận cho "gặp" |
|---|---|---|---|---|---|
| Cả bộ | 1000 | 1000 | chưa đo | chưa đo | đủ mẫu (≥ 30) |
| Chỉ ngày sinh | 300 | 300 | chưa đo | chưa đo | đủ mẫu (≥ 30) |
| Giờ gần đúng | 200 | 200 | chưa đo | chưa đo | đủ mẫu (≥ 30) |
| Giờ chính xác | 500 | 500 | chưa đo | chưa đo | đủ mẫu (≥ 30) |

Đối chứng: cờ tắt → 0 người gặp; đúng như bản đang có trong code → 0 người gặp.

Số phụ (không phải bước, không có mốc), trên người đã gặp, ngày gặp đầu tiên:

| Góc | Đọc được | Chữ khác note mặc định | Nhóm giờ chính xác: chữ khác |
|---|---|---|---|
| Nghỉ (`self_care`) | 1000 | 984 | 484/500 |
| Người (`relationships`) | 1000 | 1000 | 500/500 |
| Việc (`work`) | 1000 | 969 | 469/500 |

Không người nào có cả ba góc đều giữ nguyên chữ. Với 16 người (góc Nghỉ) và 31 người (góc Việc), đều ở nhóm giờ chính xác, chạm lá đó ra chữ y như note đang đọc (tính trên câu mở, ý chính, biểu hiện, việc nhỏ). Có thể vì note mặc định đã ở góc đó; lượt này chưa tìm nguyên nhân.

## Đọc số này thế nào

- "Gặp" gần như là điều kiện kỹ thuật: ai mở Trang chủ và có note hôm nay thì khối được hiện. Nó cho biết khối **có thể** tới được ai, không cho biết ai để ý hay thích.
- Người giả được giả định là mở Trang chủ vào các ngày trên. Máy không mô hình hóa việc có mở app hay không.
- Máy không chạy giao diện web. Luật hiện khối được chép lại từ `offered.ts` và `HomePage.tsx`, có test báo đỏ nếu hai chỗ đó đổi. Test giao diện của khối nằm ở web.
- "Đọc được góc" và "chữ khác note mặc định" nói về API, không nói người đọc có thấy khác.

## Chưa đo và vì sao

- "Mở" và "làm hết": bộ người giả không có hành vi chạm được duyệt. `thresholds-l4-2026-12-20.md` §5 ghi phần "dùng/mở" của lá chọn góc là chưa đo và §7 không mô hình hóa việc mở. Đặt một tỷ lệ chạm tự nghĩ sẽ là số bịa.
- Muốn có số ước lượng bằng giám khảo AI thì cần một quyết định riêng, vì trái luật đã ghi trước ở trên. Lượt này không chạy giám khảo nào.
- Số người dùng thật: chưa có, vì cờ đang tắt.

## Ba cổng

- Tài liệu: US-30 ghi lại trạng thái AC-LC-11. Không đổi API, web hay câu chữ.
- Bảo mật: chỉ thêm script đo và test chạy cục bộ; không đường vào mới.
- Dữ liệu riêng: chỉ người giả hư cấu; database tạm bị xóa sau lần chạy; file kết quả chỉ có số đếm và mã người giả nếu lỗi.
