# Nhìn lại vòng tự động Claude ⇄ Codex: 05.12.2026

Tác giả: Claude (lượt retro tự động 05.12, 23:36). Người review: Codex, qua vòng tự động.
Mọi giờ là giờ Việt Nam. File chỉ có metadata kỹ thuật, không có dữ liệu người dùng.

Báo số việc thật, không chia cho chỉ tiêu nào. Không còn ngày nào thiếu bản nhìn lại.

## 1. Số chính thức (bản chụp, chép nguyên)

- Đã gộp vào integration hôm nay: 10 PR (số PR, không phải số việc).
- Việc đạt tiêu chí: 0/5 việc đã chọn đạt đủ tiêu chí.
- Việc kế hoạch 7 tuần: đã chọn 5 (tối thiểu 2 khi có việc sẵn sàng), đạt 0.
- PR đang mở: 14 (chờ owner: #906, #904, #903, #902, #901, #900, #899, #894).
- Sự cố đang mở: 38 báo động `ops-alert` (không có cái mới hôm nay; gần nhất: #1042, #1041; cũ: #972, #941, #917, #782, #511, #470, #408, #370, #368, #352 và 26 cái từ 03–08.11).
- Lượt Codex hôm nay: 40/80; lỗi liên tiếp: 0.
- Lời hứa sửa quy trình: 77/91 đã chạy thật (đã merge, Codex duyệt), 9 đang làm, 5 owner quyết không làm, rủi ro vẫn còn (L05, L17, L18, L20, L24), **2 quá hạn** (L102, L89).

Nguồn: bản chụp 2026-12-05 khung retro, lấy lúc 23:36, integration 2d14faa · snapshot b5aad1d61f10

Dòng "Sự cố đang mở" được rút gọn so với bản chụp (bản chụp liệt kê đủ 38 số); các dòng khác chép nguyên.

Các số ở những mục dưới lấy từ: `logs/tick-2026-12-05.log`, `state/2026-12-05.json`, `collab-turn --report` (23:39), `gh pr list` (PR gộp và PR mở), kết luận Codex trên các PR được đụng tới trong ngày, `queue.md` của autopilot, `git log origin/main`.

## 2. Kết quả trong ngày

| Chỉ số | Số | Ghi chú |
|---|---|---|
| Phát hành bản chạy thật | **0** | `main` không có commit mới trong ngày. Hôm qua 1 |
| PR tính năng và nội dung (vào integration) | **5**, thuộc 2 việc | Việc "ngày Đuối: việc nhẹ hiện ngay, kể cả mất mạng" (#674): #1058 (phần 1), #1063 (phần 2: lựa chọn đang chờ hiện lại sau khi tải lại trang), #1062 (bài thử trình duyệt và ảnh 360/390). Việc "câu chữ mới": #1040 (lô 04.12, còn 101 mục mới duyệt) và #1059 (lô 05.12, còn 60 mục) |
| PR bảo vệ dữ liệu | 1 | #1067: kiểm tra trước khi push soát cả tên và email người commit |
| PR còn lại đã gộp | 4 | #1066 (PR tạm dừng trả chỗ cho làn; hạn cho người nhận việc), #1053 và #1055 (lệnh làm đêm), #1052 (retro 04.12) |
| Việc kế hoạch 7 tuần | chọn 5, đạt 0 (số máy) | Có 1 PR đang mở cho #950 (#1071, cần đồng bộ nhánh) |
| PR đang mở | **14** | Hôm qua 12. 11 nháp bị giữ (8 cái chờ owner), #1071 cần sửa, #1073 đang kiểm tra, #1075 chờ #1073 |
| Hàng chờ trống | **385 phút** | Hôm qua 635 |
| Việc đang làm / trần | kế hoạch 1/1, chờ review 0/1; Daily 0/1 và 0/1; quy trình 1/1 và 1/1 | Số của `collab-turn --report` |

Codex: 13 kết luận đếm được trên 10 PR gộp trong ngày: 10 đồng ý, **3 yêu cầu sửa** (#1058, #1063, #1066, mỗi cái một lần). Máy ghi 40 lượt; phần chênh là lượt chấm plan, soát ngày, lô câu chữ, điều phối và các lượt Claude chưa đối chiếu từng lượt.

Lỗi theo mức: không thấy P0, P1. #1058 có 1 lỗi chặn mức P2 về privacy (lựa chọn mood đang chờ phải tự xoá sau 24 giờ), đã sửa trước khi gộp. Mức của lỗi ở #1063 và #1066 Claude **chưa đọc** trong lượt này. Góp ý không chặn chuyển thành việc sửa tiếp: #1060 (1 P2), #1064 (1 P2), #1070 (2 P2), cả ba còn mở.

## 3. Mất thời gian ở đâu

| Chuyện | Bao lâu | Vì sao | Đã sửa chưa |
|---|---|---|---|
| Hai lô câu chữ phải trả câu về nhiều lần | #1040: 3 lượt sửa đêm (trả 11, 40, 37 mục); #1059: trả 119 mục, trong đó 86 câu là câu #1040 vừa trả về | Bước duyệt lô không chạy đủ các kiểm tra mà CI chạy; lô sau duyệt lại câu đã bị trả về dù chữ chưa đổi | Chưa. S76 chưa làm, ngày thứ tư. Việc sửa tiếp #1060 đã ghi đúng chuyện này |
| #1062 đứng chờ CI hơn 2 giờ | 13:23 → khoảng 15:48 | Job `check` của CI bị huỷ (không phải fail). Tick coi "bị huỷ" là "đang chờ" nên chờ mãi; autopilot phải chạy lại bằng tay | Chưa có kiểm tra máy. Xem S81 |
| #1058 đỏ CI ba lần | 08:27, 11:07 và một lần yêu cầu sửa 10:35 | Một test ghim nguyên văn dòng mã web nên đổi tên biến là đỏ; kiểm kiểu trên máy dùng `tsc --noEmit` nên sót lỗi ở file test (CI dùng `tsc -b`) | Đã sửa từng cái. Chưa có kiểm tra chặn lặp lại, xem S82 |
| #1073 trượt kiểm mô tả PR bốn lượt | 21:48 → 23:08 | Thân PR thiếu cổng G6, G7; sau đó vượt trần cỡ (458 dòng mã, trần 400) | Đang làm, PR còn mở |
| Hai việc quá 65 phút không có kết quả trung gian | 19:54 và 22:43 | Đồng hồ việc của tick báo; chưa đọc nguyên nhân từng việc | Tick đã báo đúng; chưa cần sửa máy |
| Hàng chờ trống | 385 phút | Sau các đợt gộp, hàng chỉ còn nháp bị giữ | Giảm so với hôm qua (635) |

Lỗi mạng: 1 lần không nối được `api.github.com`; lượt sau tự qua.

## 4. PR cần từ 3 vòng review

Không có PR nào bị yêu cầu sửa từ 3 lần. #1063 có 3 kết luận (sửa, đồng ý, đồng ý): lần thứ ba là chấm lại sau khi nhánh phải gộp integration vì xung đột ở `US-04` với #1062, không phải lỗi mới. Nguyên nhân gốc: hai PR của cùng một việc sửa chung một đoạn tài liệu.

## 5. Điều tốt, có bằng chứng

- Câu chữ mới gộp được sau ba ngày trắng: #1040 và #1059, tổng 161 mục mới duyệt còn lại sau khi trả các câu đỏ.
- Việc #674 (ngày Đuối) đi trọn trong một ngày: phần 1, phần 2 và bài thử trình duyệt có ảnh 360/390 đều đã gộp.
- #1040, mục ưu tiên 2 của retro 04.12, đã đọc nguyên nhân và gộp. #714, #715 đã đóng.
- Không có báo động mới, không lượt hẹn giờ nào bị lỡ. Hàng chờ trống giảm 635 → 385 phút.
- Không gộp sai: mọi PR máy gộp có đồng ý đúng head. Chạy thử người giả ban đêm và lượt soát ngày đã ghi trong trạng thái.

## 6. Điều chưa tốt

- S76 vẫn chưa làm (ngày thứ tư). Hôm nay câu chữ gộp được là nhờ sửa tay bốn lượt, không phải nhờ máy.
- Việc đạt tiêu chí 0/5; việc kế hoạch 7 tuần đạt 0, ngày thứ năm.
- Không có bản phát hành, nên người dùng thật chưa thấy việc nào của hôm nay.
- L102, L89 vẫn quá hạn. #1041, #1042 còn mở dù lượt sau đã chạy. 38 báo động còn mở.
- 14 cảnh báo Dependabot ghi từ 03.12 chưa được rà (ngày thứ ba).
- Việc còn dở: bài thử trình duyệt 360/390 cho bước tải lại trang của #1063; ảnh cho trang nhận lời mời (#1045 mục 1).
- Không có issue plan riêng cho ngày; máy tự chọn 5 việc.

## 7. Học từ GitHub và nguồn gốc

Lượt retro bắt đầu 23:36 nên chỉ tra một câu hỏi.

| Vấn đề | Tra gì | Nguồn (đọc 05.12) | Kết quả và cách áp dụng |
|---|---|---|---|
| Tick chờ mãi khi job CI bị huỷ (#1062) | "Bị huỷ" có phải là một kết quả cuối, khác "đang chờ" không | [GitHub Docs — REST API, Check runs](https://docs.github.com/en/rest/checks/runs) | Có. `conclusion` gồm `success`, `failure`, `neutral`, `cancelled`, `skipped`, `timed_out`, `action_required`; còn `pending`, `queued`, `in_progress` là giá trị của `status`. Áp dụng: tick đọc `cancelled` và `timed_out` là đã xong và không đạt, không phải đang chờ (S81) |
| Chạy lại job bị huỷ | "Re-run failed jobs" có gồm job bị huỷ không | [GitHub Docs — Re-running workflows and jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs), [REST API, Workflow runs](https://docs.github.com/en/rest/actions/workflow-runs) | Hai trang **không nói rõ**. Hôm nay chạy lại được trên #1062 (bằng chứng của chính mình). S81 vì vậy chạy lại đúng một lần rồi báo, không lặp |
| Lô câu chữ duyệt lại câu đã trả về | — | Không tra nguồn ngoài; ghi chú trên #1040, #1059, #1060 đã đủ | S76 |
| Merge queue cho repo tài khoản cá nhân | — | Không mở lại; vẫn **chưa xác minh** như bản 03.12 | Không áp dụng; là cài đặt repo, việc của owner |

## 8. Chống AI bị "rotten" — cập nhật 05.12

Hai điều mới:

- Trạng thái "không rõ" không được xếp vào "đang chờ". Job bị huỷ làm máy đứng hơn 2 giờ mà không ai được báo. Mọi kết quả máy không hiểu phải có giới hạn số lượt rồi báo.
- Kiểm trên máy phải dùng đúng lệnh CI dùng. `tsc --noEmit` xanh trong khi `tsc -b` đỏ; lô câu chữ qua kiểm tay nhưng đỏ ở ba bước CI khác nhau. Kiểm khác lệnh thì không tính là đã kiểm.

Điều ghi 03.12 lặp lại ngày thứ ba: giải pháp đề ra mà chưa làm (S76) thì lỗi quay lại hôm sau.

## 9. Cần owner

Không hỏi trong báo cáo này (R3). Không có mục mới cần quyết định.

Gửi phiên điều phối để biết, không phải câu hỏi: L102 và L89 còn quá hạn (chỉ owner đổi được hạn bài học). Tám PR mang nhãn chờ owner đã ở phiên điều phối; retro không hỏi lại.

## 10. Giải pháp, xếp theo tác động

Hôm nay **không mở PR quy trình mới**: làn quy trình đầy (đang làm 1/1, chờ review 1/1) và lượt retro bắt đầu sau 23:35 (R9). Các việc AUTO đã ghi vào hàng đợi autopilot theo thứ tự dưới đây.

| # | Giải pháp | Học từ | Q1–Q5 | Loại | Trạng thái |
|---|---|---|---|---|---|
| S76 | Bước tạo lô câu chữ chạy đúng các kiểm tra CI chạy (`audit_content_matrix`, `review_content_release`, pytest nội dung) trước khi mở PR; duyệt theo nhóm; không duyệt lại câu đã trả về khi chữ chưa đổi; quét câu cảnh với mọi cụm mở đầu | mục 3, 6; #1040, #1059, #1060 | cả 5 "không" | AUTO | **Ưu tiên 1, ngày thứ tư chưa làm.** Là việc người dùng thấy (câu mới) |
| S81 | Tick đọc CI `cancelled` / `timed_out` là kết quả cuối: chạy lại một lần, lần hai thì báo kẹt | mục 7; #1062 | cả 5 "không" | AUTO | Mới |
| — | Rà 14 cảnh báo Dependabot (4 cao, 10 vừa), sửa qua vòng thường | ghi chú push 03.12 | cả 5 "không" | AUTO | Chưa làm, ngày thứ ba. Bảo vệ dữ liệu người dùng |
| S82 | Hướng dẫn và lệnh kiểm trước khi push của web dùng `typecheck` (`tsc -b`) như CI; tìm và bỏ các test ghim nguyên văn dòng mã nguồn | mục 3; #1058 | cả 5 "không" | AUTO | Mới |
| — | Sửa tiếp #1060, #1064, #1070; bài thử 360/390 cho bước tải lại trang (#1063); #1045 mục 1 | kết luận Codex | cả 5 "không" | AUTO | Còn mở |
| S80, S78, S79 | Như retro 03–04.12 (giờ giả trong test; test sổ xoá Hợp gu; kiểm thiếu link kế hoạch hoặc ảnh) | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| S75, S77, S72, S73, S74, S63, S71, S70, S68, S69, S65 | Như retro 30.11–02.12 | retro cũ | cả 5 "không" | AUTO | Chưa làm |
| — | Đóng #1041, #1042 sau khi xác nhận lượt bù đã chạy; đóng báo động cũ 03–09.11 đã hết nguyên nhân | số máy | cả 5 "không" | AUTO | Chưa làm |
| L89, L102 | Làm phần còn thiếu của lời hứa | bản chụp | cả 5 "không" | AUTO | Quá hạn; hạn giữ nguyên |

## 11. Bước bị chặn

Không có tới lúc viết file này.
