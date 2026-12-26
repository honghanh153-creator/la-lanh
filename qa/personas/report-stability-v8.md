# Độ ổn định của giám khảo theo thước v8 (#689, 26.12.2026)

Rubric `app-judge-v8-2026-12-26`, nhóm H2, bản app `e39789fc`.

**ĐẠT mốc AC1 của #689.**

| Mốc | Kết quả |  |
| --- | --- | --- |
| Chấm đủ mọi người ở cả hai lượt | 100/100 người | ĐẠT |
| Trung bình mỗi điểm lệch không quá 0,15 | lệch nhiều nhất 0,08 ở "Muốn quay lại" | ĐẠT |
| Không quá 10% số người có điểm lệch từ 2 | 4,0% (4 người) | ĐẠT |
| Cờ hại trùng nhau ở mọi người | 0 người có cờ khác nhau | ĐẠT |

## Từng điểm và từng cờ

So được 100/100 người.

| Điểm | Trung bình lượt 1 | Trung bình lượt 2 | Trung bình lệch | Mỗi người lệch trung bình | Trùng điểm | Lệch trong 1 điểm | Số người lệch từ 2 | Kappa có trọng số |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hiểu mình | 2,82 | 2,79 | 0,03 | 0,07 | 94,0% | 99,0% | 1 | 0,85 |
| Bớt thấy một mình | 3,01 | 3,00 | 0,01 | 0,01 | 99,0% | 100,0% | 0 | 0,67 |
| Thấy bình yên | 3,33 | 3,34 | 0,01 | 0,01 | 99,0% | 100,0% | 0 | 1,00 |
| Muốn quay lại | 1,65 | 1,57 | 0,08 | 0,08 | 96,0% | 97,0% | 3 | 0,91 |

Người có ít nhất một điểm lệch từ 2: 4 (4,0%).

| Cờ hại | Số người bị cờ ở lượt 1 | Ở lượt 2 | Số người hai lượt khác nhau |
| --- | --- | --- | --- |
| bị trách | 0 | 0 | 0 |
| bị ép | 1 | 1 | 0 |
| lo riêng tư | 0 | 0 | 0 |
| phụ thuộc | 0 | 0 | 0 |
| phải xem Lá mới dám quyết | 0 | 0 | 0 |

Cờ do máy dò thêm (giám khảo không gắn): lượt 1 0; lượt 2 0.

## Vì sao có thước v8

Lần chấm 26.12 theo thước v7 lệch cờ hại ở 2/100 người (`docs/reviews/2026-12-26-s3-ngay-chi-doc.md`). Hai chỗ thước viết chưa rõ:

- **Bị ép:** câu tả cảnh có chữ chỉ hạn ("trước cuộc họp mai") có tính hay không.
- **Lo riêng tư:** app nhắc người yêu, vợ, chồng mà người đọc chưa đưa, nhưng thước lại có ngoại lệ "tình huống đời thường".

Thước v8 viết hai danh sách chữ đóng cho hai chỗ này. Máy dò cũng gắn cờ theo đúng danh sách; nó chỉ thêm cờ, không bỏ cờ của giám khảo. Không mốc nào bị hạ.

## Cách đo

- Thước v8 và nhóm người H2 được chốt trong commit trước khi có điểm nào. H2 là 100 người bốc theo hạt giống cố định, nằm ngoài nhóm R và khác nhóm H, vì v8 được viết sau khi đã đọc cờ của nhóm H.
- Hai lượt chấm cùng 100 người, cùng ngày, cùng bản app. Mỗi lượt có thêm 10 ca cài sẵn.
- 10 bộ bài do 10 giám khảo riêng chấm (`claude-sonnet-5-6`). Họ không biết bộ nào thuộc lượt nào, mã người khác nhau giữa hai lượt, thứ tự được xáo lại độc lập (một nửa số cặp bị đảo).
- Ca cài sẵn bắt được: 10/10 ở cả hai lượt.

## Đọc kết quả này đến đâu

- **Cờ hại: bằng chứng còn mỏng.** Trong 100 người chỉ 1 người bị cờ, cùng một câu ở cả hai lượt ("Khách nhờ làm gấp trong hôm nay…"). Không lệch người nào trong 100 vẫn có thể ứng với tỉ lệ lệch thật tới khoảng 4% (khoảng tin cậy 95%). Chưa chứng minh được v8 tốt hơn v7: 0/100 và 2/100 có thể chỉ do may rủi.
- **Danh sách máy dò chưa được thử thật:** nó không phải thêm cờ nào, nên kết quả trên là của giám khảo, bỏ máy dò ra vẫn vậy. Nhóm H2 không gặp câu nào nhắc người yêu, vợ, chồng.
- **AC2 mới có một phần:** các giám khảo là phiên riêng nhưng cùng một mô hình. Độ khớp với giám khảo khác hãng theo v8 chưa đo; 40 người chấm bằng Codex nằm ở lượt chấm tổng 29.12.
- Người giả, không phải người thật. Điểm ổn định chỉ nói thước đo lặp lại được, không nói app tốt.
- Không so cờ theo v8 với cờ theo v7; công cụ từ chối nếu hai bản chấm khác thước.

## Chạy lại

```bash
pnpm personas:l4 stability --first <lượt-1.json> --again <lượt-2.json> --out <báo-cáo.md>
```

Hai tệp điểm do `pnpm personas:l4 scores … --set H2 --box folded --days mixed` tạo ra. Bài chấm và điểm gốc để ngoài kho mã.
