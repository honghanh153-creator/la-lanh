# Nhìn lại vòng tự động Claude ⇄ Codex: 29.11.2026

Tác giả: Claude (lượt retro tự động 29.11, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 14 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/4 việc đã chọn đạt đủ tiêu chí; 1 PR chưa gắn việc (#988), không tính.
- Việc kế hoạch 7 tuần: đã chọn 2 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 31 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894, #793, #734).
- Sự cố đang mở: 40 báo động `ops-alert`, cùng danh sách với bản 28.11 (#972, #956, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 29 cái từ 03–08.11). Hôm nay không có cái mới.
- Lượt Codex hôm nay: 24/3000; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 67/73 đã chạy thật (đã merge, Codex duyệt), 3 đang làm, 1 chờ owner, 2 owner quyết không làm, rủi ro vẫn còn (L17, L24), **2 quá hạn** (L18, L20).

Nguồn: bản chụp 2026-11-29 khung retro, lấy lúc 23:36, integration fc135e1 · snapshot ebb67b0234ce

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 40 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-11-29.log`, `state/2026-11-29.json`, `collab-turn --report` (23:38), `gh pr list` (PR gộp và PR mở trong ngày), kết luận Codex trên các PR gộp trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| PR người dùng thấy được (vào integration) | **4** | #859 (người chỉ có ngày sinh có 4 chủ đề Daily), #861 (tình huống Daily cho 9 tiếp xúc thuận), #862 (bầu trời hôm nay theo cung Mặt Trời, đang tắt), #795 (phần máy chủ của "Hỏi về tháng này"). Câu ở #859 và #861 còn chờ duyệt, #862 đang tắt, #795 chưa có màn hình (#797 còn mở). Người dùng chưa thấy thay đổi nào. Hôm qua 3 |
| Việc đã lên bản chạy thật | **0** | `origin/main` không có commit mới trong ngày |
| Việc kế hoạch 7 tuần | 0 đạt tiêu chí (số máy) | Máy chọn #698 và #705. #947 (đối chiếu tuần 1, #698) đã gộp; #952 (#705) còn xung đột |
| PR mới mở trong ngày | **4** (2 đã gộp: #989, #994; 2 còn mở: #998, #999) | Hôm qua 23. Luật "không mở việc mới khi từ 15 PR mở" (#978) có tác dụng |
| PR đang mở | **31** | Hôm qua 47 |
| Lượt tick | 79 lượt có việc, 40 lượt ngoài giờ, 2 lượt lỗi mạng | Không có lần ngừng nào dài hơn 40 phút. Hôm qua ngừng 56 và 153 phút |
| Hàng chờ trống | **26 phút** | Hôm qua 36 |
| Việc đang làm / trần | kế hoạch 2/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình **17/1** và 0/1 | `collab-turn --report` |
| PR xung đột chờ Claude sửa | **12** (#797, #798, #800, #802, #804, #807, #811, #825, #830, #840, #874, #952) | Hôm qua 4. Phần lớn là nhóm Hợp gu chờ sau #795 |

Codex, vòng tự động: log tick ghi 28 dòng "đồng ý" và 14 dòng "yêu cầu sửa". Mỗi lượt tick được ghi hai dòng, nên con số thật khoảng 14 và 7 (đây là suy ra của Claude, chưa đếm từng lượt). Không có lượt nào báo hết mức dùng. Hôm qua 4 lượt.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| #949 bị chặn ở bước kiểm thân PR | 6 lượt tick (PR 627–633 dòng) | Thân PR thiếu dòng `Size-exception`. Ngoài ra PR xung đột hai lần trong ngày (17:49 và 21:49), mỗi lần sau khi một PR quy trình khác gộp | Chưa. Tới 23:38 vẫn bị chặn vì cùng lý do |
| #796 | 2 lượt kiểm thân PR (1144 dòng), rồi author check đỏ lúc 23:29 | Sau khi #795 gộp, phần chênh của #796 tính lại theo integration và vượt cỡ. Autopilot thêm dòng lý do lúc 22:48. Chưa rõ vì sao author check đỏ | Chưa |
| #989 thiếu mục cổng G1–G10 | 2 lượt tick | Phiên mở PR không điền mẫu. Cùng loại với 9 PR hôm qua | Chưa có kiểm ở lệnh mở PR (S68). Hôm nay chỉ 1 PR |
| GitHub trả lỗi 504 | 2 lượt tick liền (20:15, 20:26), 1 lượt báo cáo | Lỗi phía GitHub khi đọc issue #133. Lượt 20:36 chạy lại bình thường | Chưa. S63 (thử lại 3 lần) chưa làm |
| Một quyền giữ ghi nhầm số issue (#996) | 1 lượt | Phiên sửa #955 giữ số của một issue. Tick 22:50 tự nhả | Tự nhả đã chạy (#986, L91). Lệnh giữ vẫn nhận số không phải PR (S69) |
| 12 PR xung đột chờ sửa | Cả ngày | Nhóm Hợp gu và "Hỏi về tháng này" xếp sau #795; #795 gộp lúc 22:17 | Đang làm. #795 đã vào, các PR sau cần gộp integration lần lượt |

## 4. PR cần từ 3 vòng review

| PR | Vòng | Nguyên nhân gốc |
|---|---|---|
| #955 (Anti chỉ review; máy nhà chạy việc và áp bản vá) | 4 lần yêu cầu sửa, 2 lần đồng ý; gộp 20:51 | Như retro 28.11: PR hơn 600 dòng, mở đường mới chạy lệnh git và ghi file; mỗi lượt Codex tìm ra một loại lỗi khác. Không có bảng mọi đường hỏng trước khi viết (S54) |
| #795 ("Hỏi về tháng này", phần máy chủ) | 2 lần yêu cầu sửa, 1 lần đồng ý; gộp 22:17 | Lượt 2 có 2 lỗi chặn ở phần dịch vụ trả lời: phải kiểm lại nguồn ngày sinh sau khi tính, ở cả ba đường. Lỗi thuộc loại "dữ liệu đổi giữa lúc tính", không có trong bảng kiểm khi viết |

## 5. Điều tốt, có bằng chứng

- PR đang mở từ 47 xuống 31. PR mới mở từ 23 xuống 4. Luật dừng mở việc mới (#978) chạy đúng: mọi lượt autopilot ghi "đang dọn PR mở".
- Tick chạy suốt ngày, không lần ngừng nào dài hơn 40 phút.
- #795 đã gộp sau nhiều ngày chặn các PR cùng file.
- Tick tự nhả quyền giữ bị bỏ quên (#986, L91) đã gộp và chạy thật trong ngày (nhả #996 lúc 22:50).
- Việc an toàn đi trước trong plan, file chung và làn (#994) đã gộp.
- Codex không báo hết mức dùng lần nào.
- Không gộp sai: mọi PR máy gộp đều có đồng ý đúng head.

## 6. Điều chưa tốt

- Người dùng chưa nhận được gì trong ngày: không phát hành, bốn PR có giá trị người dùng đều còn chờ duyệt câu, đang tắt hoặc chưa có màn hình.
- Máy vẫn ghi 0 việc đạt tiêu chí. Ghi chú plan của máy nêu #710, #714, #715 đã có PR gộp, đủ tiêu chí, chỉ cần đóng issue. Việc này mở từ 24.11.
- Làn quy trình 17 đang làm trong khi trần là 1.
- 12 PR xung đột, tăng từ 4.
- L18 (hạn 23.11) và L20 (hạn 21.11) vẫn quá hạn. Hạn giữ nguyên; chỉ owner được đổi hạn bài học.
- 40 báo động còn mở, trong đó 32 cái từ 03–09.11.
- Không có issue plan riêng cho ngày; máy tự chọn.
- Nợ "sửa sau": hôm nay không đếm lại (hôm qua 218).

## 7. Học từ GitHub và nguồn gốc

Hôm nay **không tra nguồn mới**: lượt retro bắt đầu 23:36, sau giờ dừng mở việc mới (R9), và các vấn đề trong ngày đều thuộc loại đã tra ở các bản trước. Bảng dưới chỉ lại nguồn cũ kèm ngày đã đọc.

| Vấn đề | Cách làm học được | Nguồn | Mình áp dụng thế nào |
|---|---|---|---|
| PR mở ra thiếu mục cổng hoặc dòng lý do quá cỡ | GitHub không kiểm mục bắt buộc trong thân PR; mẫu chỉ là chữ khởi đầu | [GitHub CLI — gh pr create](https://cli.github.com/manual/gh_pr_create) (đọc 28.11) | S68: lệnh mở PR tự kiểm thân PR và cỡ, từ chối khi thiếu |
| GitHub lỗi 504 | Thử lại có giới hạn khi lỗi phía máy chủ | GitHub Docs, REST best practices (đọc ở retro 27.11, hôm nay không mở lại) | S63: thử lại tối đa 3 lần |
| Quyền giữ ghi nhầm số | Quyền giữ có tuổi, nhả khi quá hạn | [Kubernetes — Leases](https://kubernetes.io/docs/concepts/architecture/leases/) (đọc 28.11) | #986 đã chạy. Còn S69: từ chối số không phải PR |

## 8. Chống AI bị "rotten" — cập nhật 29.11

Không có điều mới. Điều học hôm qua (kiểm ở lệnh dùng chung thay vì nhắc từng phiên) có thêm một bằng chứng: luật dừng mở việc mới nằm trong máy (#978) nên giảm PR mới từ 23 xuống 4 ngay trong một ngày, trong khi lời nhắc "WIP 1" bằng chữ không giảm được.

## 9. Cần owner

Không có mục mới từ retro. Mười PR mang nhãn chờ owner là các PR cũ. Retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình 17/1, đang có 31 PR mở (từ 15 là dừng mở việc mới) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| — | Gỡ xung đột nhóm sau #795 theo thứ tự phụ thuộc: #796 (xem vì sao author check đỏ) → #797 → #799, rồi nhóm Hợp gu #798 → #800 → #802 … | R7; #978 | cả 5 "không" | AUTO | **Ưu tiên 1** |
| — | #949: thêm dòng `Size-exception` có lý do, hoặc tách PR | bước kiểm thân PR | cả 5 "không" | AUTO | Ưu tiên 2. 6 lượt phí hôm nay |
| — | Đóng issue #710, #714, #715 nếu tiêu chí đã đủ; xem vì sao máy ghi 0 việc đạt | số bản chụp | cả 5 "không" | AUTO | Mở từ 24.11 |
| S68 | Lệnh mở PR kiểm thân PR (mục cổng, cỡ, nhãn area) và từ chối khi thiếu | gh pr create | cả 5 "không" | AUTO | Ngày thứ hai. Chờ làn quy trình có chỗ |
| S69 | Lệnh giữ PR từ chối số không phải PR | Kubernetes Leases; #986 | cả 5 "không" | AUTO | Ngày thứ hai. Hôm nay lặp lại một lần (#996) |
| S63, S65 | Thử lại tối đa 3 lần khi GitHub lỗi mạng; báo động "tick ngừng" kèm dòng lỗi cuối | GitHub Docs | cả 5 "không" | AUTO | Chưa làm. Hôm nay 2 lượt lỗi 504 |
| S61, S66 | Như retro 28.11 | retro 23–28.11 | cả 5 "không" | AUTO | Chưa làm. Hôm nay không thấy lặp lại |
| — | Đóng các báo động cũ 03–09.11 đã hết nguyên nhân (đóng issue, không xoá) | bản chụp | cả 5 "không" | AUTO | Chưa làm |
| L18, L20 | Người lập plan đổi theo tuần; kiểm chính Codex tuần này | lời hứa L18, L20 | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |
| Các mục S cũ hơn | Như retro 20.11–28.11 | retro 14.11–28.11 | cả 5 "không" | AUTO | Chưa làm |

## 11. Bước bị chặn

Không có tới lúc viết file này.
