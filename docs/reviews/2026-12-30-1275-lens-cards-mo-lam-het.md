# Lá chọn góc: đếm lại, và vì sao chưa đo được "mở", "làm hết" (US-30 AC-LC-11, #1275)

Ngày 30.12.2026, Claude. Đây là **mô phỏng trên người giả hư cấu**, không phải người dùng thật.

## Kết luận ngắn

AC-LC-11 **vẫn đạt một phần**. "Gặp" đếm lại được 1000/1000. **"Mở" và "làm hết" chưa đo được** bằng cách nào trung thực với bộ công cụ đang có.

## Chạy gì

- Ngưỡng ghi và push trước khi chạy: [`thresholds-2026-12-30.md`](../../qa/personas/lens-cards/thresholds-2026-12-30.md). Không mốc nào đổi; bản mới chỉ ghi đúng bảy câu chữ.
- SHA đã đo: `4e8d0318ffba960be522886323649bfbd017d71c`, mã trong `apps/` không có sửa dở.
- Máy đếm: `apps/api/scripts/persona_lens_cards.py`; API thật trong tiến trình, SQLite tạm, không mạng ngoài, không tốn phí. Bộ người giả `personas-1000.json`, ngày 1, 8, 15, 22.
- Cờ: chỉ trong lúc đo coi cờ bật và chữ đã duyệt. Trong code thật: cờ tắt, chữ chưa duyệt.
- Kết quả đầy đủ: [`result-2026-12-30.json`](../../qa/personas/lens-cards/result-2026-12-30.json).

```bash
cd apps/api
uv run python -m scripts.persona_lens_cards --out <file.json>
```

## Số đo

1000/1000 người chạy xong, không lỗi.

| Nhóm | Người | Gặp | Mở | Làm hết |
|---|---|---|---|---|
| Cả bộ | 1000 | 1000 | chưa đo | chưa đo |
| Chỉ ngày sinh | 300 | 300 | chưa đo | chưa đo |
| Giờ gần đúng | 200 | 200 | chưa đo | chưa đo |
| Giờ chính xác | 500 | 500 | chưa đo | chưa đo |

Đối chứng: cờ tắt → 0 người gặp; đúng như code đang có → 0 người gặp.

Số phụ (không phải "mở" hay "làm hết"): gọi máy chủ cho từng góc, cả 1000 người đều nhận được bài đọc ở cả ba góc. Chữ khác note mặc định: Người 1000, Nghỉ 984, Việc 969. Mọi số theo nhóm giống hệt [lượt 28.12](2026-12-28-1275-lens-cards-count.md).

## Vì sao "mở" và "làm hết" chưa đo

1. Người giả không có dữ liệu nào về việc chạm lá: không biết ai chạm, chạm lá nào.
2. Luật đã ghi trước ([`thresholds-l4-2026-12-20.md`](../../qa/personas/thresholds-l4-2026-12-20.md) §4, §5, §7): không có số thì ghi "chưa đo", không mô hình hóa việc mở.
3. "Làm hết" chỉ có nghĩa sau khi đã chạm, nên cũng chưa đếm được.
4. Cho mọi người giả chạm cả ba lá rồi đếm sẽ ra 1000/1000 theo đúng cách dựng bài đo. Số đó chỉ nói máy chủ trả lời được, đã ghi ở số phụ.

Đường đi trên giao diện (chạm lá → gửi đúng một yêu cầu → note hiện, lỗi thì thử lại được) đã có test web với máy chủ giả (`apps/web/tests/e2e/lens-cards-1275.spec.ts`). Lượt này không chạy lại test đó, và test đó không đếm người.

## Muốn đo được thì cần gì

Cần một quyết định mới, ghi trước khi chạy, thuộc một trong hai hướng:

- Đếm trên người thật sau khi bật cờ: là thu thập dữ liệu mới, phải qua cổng riêng tư trước.
- Một luật mô phỏng việc chạm cho người giả, được duyệt trước: phải đổi điều §7 ở trên, và số ra vẫn chỉ là mô phỏng.

## Ba cổng

- Tài liệu: sửa dòng trạng thái AC-LC-11 trong US-30. Không đổi API, giao diện hay câu chữ.
- Bảo mật: chỉ đổi script đo cục bộ và test; không có đường vào mới.
- Dữ liệu riêng: chỉ người giả hư cấu; database tạm bị xóa sau lần chạy; file kết quả chỉ có số đếm.
