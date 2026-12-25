# Đối chiếu kế hoạch 7 tuần: sự thật từng việc (20.12.2026)

Line L10 "Đối chiếu kế hoạch". Đọc từng issue mở có nhãn `ke-hoach-7-tuan` (38 issue), từng tiêu chí đạt (AC) trong thân issue, và đối chiếu với code trên `collab/integration` ở `3a4ac510` (sau #1291). **Cập nhật tối 20.12** trên `a2b3b835` (sau #1327): xem mục "Cập nhật sau các PR gộp tối 20.12" ở cuối; số trong bảng đã tính lại. Mục đích là đếm đúng, không làm đẹp số. Không tự đóng issue nào: cột "Đề xuất" là để Codex xác nhận theo luật.

## Kết quả ngắn

- **38 issue mở**, tổng **181 AC**, có bằng chứng đủ cho **89 AC** (49%; bản đầu 88, thêm 1 AC của #1275 sau #1292).
- **6 issue đủ để đóng** (mọi AC có code, chỗ gọi và test, hoặc biên nhận): #693, #694, #704, #709, #711, #1116.
- **2 issue đủ về AC nhưng chưa đóng ngay**: #1113 và #1114 (còn một PR nhỏ của L1 để sửa tài liệu và khóa cách so C4; xem hàng của chúng).
- **30 issue còn thiếu**: 26 giữ, 4 tách phần còn lại (#502, #695, #1115, #935). Trong đó có 4 issue "hub" (#502, #512, #686, #698) không đóng được khi việc con còn mở.
- **Vì sao số "xong" chậm**: phần lớn AC còn thiếu không phải thiếu code mà là bốn thứ khác, đếm theo cách này:
  1. Câu chữ còn `pending` chưa Codex duyệt, nên người dùng chưa thấy (#701, #703, #706, #707, #1117, #1118, #1119, #1275, #1278…).
  2. Phép đo người giả "sau" chưa chạy hoặc mỗi nhóm dưới 30 người (#702, #708, #713, #1120, #1123, #689, #692).
  3. Việc chờ chị, mỗi việc theo đúng loại R2: #706 (chữ thông báo/privacy: loại 3; lệnh bật chip: loại 4), #707 (chữ `/privacy`: loại 3), #935 (chữ đồng ý và rút đồng ý: loại 3; khóa hoặc dịch vụ mới cho journal độc lập: loại 1), #712 (chữ chọn góc Tiền bạc: loại 3; lệnh bật cờ web: loại 4), #1121 (lệnh bật Tiền bạc: loại 4). Lựa chọn kỹ thuật trong kế hoạch không phải loại nào của R2: do agent và Codex quyết, không chờ chị.
  4. Tuần 4 chưa có dòng code giao diện nào trên integration, chỉ mới có hai PR tài liệu #1279 và #1282 và 6 câu chữ pending của thẻ chọn góc (#1292) (#1275, #1276, #1277, #1278, #1286).

## Cách đếm

- Một AC chỉ tính **đạt** khi có code trên `collab/integration`, có chỗ gọi thật (không chỉ định nghĩa) và có test; với AC kiểu "đo/chấm/ảnh" thì có biên nhận hoặc báo cáo trong `docs/`. Theo R16 không tính "đã có" khi thiếu chỗ gọi hoặc test.
- Câu chữ cho người dùng còn `status: pending` thì AC đó **chưa đạt** về phía người dùng.
- AC chờ chị (R2: chữ privacy/consent, bật thu dữ liệu, chi phí) tính **chưa**, ghi rõ "chờ chị", không tính vào việc agent làm thiếu.
- Không chắc thì ghi **chưa rõ** kèm lý do. Các hàng có "chưa rõ" được tính là chưa đạt.
- Issue "hub" (#502, #512, #686, #698) là mốc tổng; AC của chúng trùng với AC của việc con, nên số 88/181 có đếm hai lần phần hub. Không tính hub, số là **72/153 (47%)** trên 34 issue việc thật.
- Chưa chạy lại test trong lượt này: "có test" nghĩa là file test có trên integration và gọi đúng chỗ gọi. Test Postgres chỉ chạy ở CI nên không xem được kết quả (ảnh hưởng #935 AC3).
- Danh sách PR đang mở lấy từ `gh pr list` lúc 20.12; line lấy từ comment trong issue và nhánh/PR đang mở. Nơi nào là suy ra, ghi "chưa rõ".

## Bảng 38 issue

Cột "Đề xuất": **đóng** = đủ để đóng, chờ Codex xác nhận; **giữ**; **tách** = tách phần còn lại sang issue riêng.

| # | Tên ngắn | AC đạt/tổng | AC còn thiếu | Line giữ | Đề xuất |
|---|---|---|---|---|---|
| 502 | Đợt 1: Lá cho thấy đã nghe người dùng (hub) | 6/9 | 1b chữ "Supabase" còn hiện ở màn đồng ý/đăng nhập, chưa thấy quyết định giữ hay bỏ (chưa rõ); 4 nội dung sinh viên (#703, #704, #706–#708, #1123 còn mở); 5 số đo trước/sau theo từng PR chưa có | không ai (việc con: L8, L4, L9) | tách: phần sinh viên và dòng "Đo" đã có issue con; chỉ còn việc "Supabase" cần quyết định |
| 512 | Tuần 1: nền an toàn, bộ đo, nhãn, nút (hub) | 6/9 | V3 bộ đo chưa ổn định (xem #689); M1 mốc bộ đo; M3 chưa đo câu nơi lưu trên màn Hồ sơ (chưa rõ, chưa có issue đo) | L9 (hub); L4 cho #689, #692 | giữ |
| 686 | Tuần 2: kho việc, mood, sinh viên, Tiền bạc (hub) | 2/6 | Mốc 1 (mood thấp chấm lại), Mốc 2 (bốn nhóm sinh viên), Mốc 3 (câu chê "thiếu chuyện tiền"): chưa có lượt đo sau; chỉ 6/18 việc con đóng; thân issue ghi "#674 đã có" nhưng #674 còn mở | L9 (hub); L8, L4, L7 cho việc con | giữ |
| 689 | Bộ đo: chấm lại cùng 100 người phải ổn định | 3/4 | AC1: cờ hại trùng nhau vẫn trượt ở lượt đo mới nhất (PR #1214); luật chấm v6, v7 viết sau khi đọc các bộ đã chấm | L4 | giữ |
| 692 | Chấm 100 người giả sau #503, #505 | 3/4 | AC2: giám khảo chưa thấy màn Hồ sơ và câu nơi lưu, nên số "lo riêng tư" chưa nói gì về điều mốc cần đo; "bị ép" 10% chưa đạt | L4 | giữ; nên tạo issue riêng cho phép đo câu nơi lưu |
| 693 | Danh sách lằn ranh đỏ cho bài Học | 4/4 | không | xong (L3, L6) | **đóng** (PR #1311 hôm nay đã lấp khoảng trống lời nhắc Codex) |
| 694 | Bài đầu "khớp ba lô" và ranh giới Tán crush (nháp) | 5/5 | không (lưu ý: đây là bản nháp, chưa vào kho câu chữ, chưa tới người dùng; nhập kho và duyệt chữ là việc sau) | xong (L3) | **đóng** |
| 695 | Bài đầu "Tự tin hơn" và "Kết bạn ở chỗ mới" (nháp) | 2/3 | AC2: phép đo tuần 7 cho hai nhóm; chưa có phép đo, chưa có issue chứa việc này | không ai | tách: mở issue cho phép đo tuần 7; phần nháp bài coi như xong |
| 698 | Tuần 1: tổng kết mốc | 3/4 | AC4: Codex xác nhận rồi đóng 5 việc con; #512 chưa đóng được; comment tổng kết #512 đã soạn nhưng chưa đăng | không ai (L9 có thể nhận) | giữ |
| 701 | Mood Căng và Lạc trôi đổi việc | 3/5 | AC4: 6 câu `pending` chưa duyệt; AC5: còn 58/102 khung dưới 5 chuyện với nhóm chỉ ngày sinh, 3/37 người chưa đạt, cần quyết định kiến trúc (không cần owner: agent và Codex quyết) | L8 (AC4), L2 (AC5), Codex duyệt chữ | giữ; tách AC5 |
| 702 | Chấm người mood thấp | 0/3 | AC1 "bình yên" mới 3,32 (cần 3,5); chưa có số sau; AC2 và AC3 chưa có báo cáo sau | L4 | giữ |
| 703 | "Nhiều bạn cũng vậy" và việc "nhắn một người" | 1/3 | AC1: 5 trong 15 câu "làm một mình" còn `pending`; AC3: cùng lý do | không ai | giữ |
| 704 | Nội dung sinh viên: tìm việc, vừa học vừa làm | 4/4 | không (phần đo ở #1123 và #708) | không ai | **đóng** |
| 706 | Chip "Mình đang…" dựng tắt sẵn | 4/5 | AC2: chưa thấy biên nhận trong repo cho mục chờ chị; câu thông báo còn `pending` (chưa rõ) | không ai; chờ chị | giữ |
| 707 | Lưu chip trên máy giữa các lần mở | 2/3 | AC2: chữ `/privacy` mới là bản nháp `pending`, chờ chị duyệt | không ai; chờ chị | giữ |
| 708 | Chấm bốn nhóm sinh viên yếu | 0/2 | AC1: chưa có điểm sau; AC2: mọi nhóm dưới 30 người, luật chung chưa chấm | L4 | giữ |
| 709 | Góc Tiền bạc: quyết định kiến trúc và bản đồ dữ liệu | 5/5 | không (tiêu đề data map "not implemented" đã cũ; phần làm mới ở #1121) | không ai (phần sau: L7 ở #1121) | **đóng** |
| 711 | Góc Tiền bạc: API | 4/4 | không (cờ tắt, chưa câu nào được phục vụ vì 4 nhãn còn pending; khoảng trống ngoài AC: lọc client cũ, rollback, canary) | L7 | **đóng**; tách phần ngoài AC nếu L7 muốn |
| 712 | Góc Tiền bạc: web chọn góc và chuyện con | 1/3 | AC1: code có nhưng người dùng chưa thấy (cờ web tắt, `consent` null, 4 nhãn pending, chữ do chị); AC2: chưa có biên nhận leak-canary cho luồng tiền (chưa rõ) | L7 | giữ |
| 713 | Chấm câu chê "thiếu chuyện tiền" | 0/2 | AC1 và AC2: phép đo chưa chạy; #712 chưa bật nên nguy cơ ra "chưa đo được" | L4 | giữ |
| 935 | Góc Tiền bạc: consent riêng, rút, `/privacy` | 2/8 | AC1, AC6, AC8 chờ chị; AC5 (journal độc lập) cần khóa hoặc dịch vụ mới (R2 loại 1); AC3 chưa rõ (khóa FOR SHARE chỉ kiểm ở CI Postgres); AC7 thiếu vài test | L7 | tách: nhóm chờ chị (AC1, 6, 8) và nhóm code tắt cờ (AC5, 7) |
| 951 | Test chặn ô gõ chữ mới không gắn lớp an toàn | 0/3 | AC1 test quét tự động; AC2 danh sách ngoại lệ có lý do; AC3 chưa xét được. Hiện chỉ có danh sách route kiểm tay | L9 (PR #975 nháp, đang `tạm dừng`, L9 ghi sẽ rebase) | giữ; làm được ngay (cỡ S) |
| 1113 | Note Tuần: hợp đồng và ma trận kiểm | 4/4 | sửa dòng trạng thái ma trận ("chưa chạy"), §9 hợp đồng, ghi cách so C4 theo renderer gốc | L1 (PR #1289 mở) | giữ ngắn; **đóng** sau khi #1289 gộp |
| 1114 | Note Tuần: API và snapshot | 4/4 (AC2 có điều kiện) | "0 mâu thuẫn C4" chỉ đúng khi so renderer theo bản gốc; so nguyên chuỗi thì 225/225 cặp đỏ; cách so chưa nằm trong hợp đồng; chữ tuần còn ở PR #1303 | L1 | giữ ngắn; **đóng** sau khi #1289 gộp |
| 1115 | Màn Note Tuần và luồng đọc trên web | 3/4 | AC4: tỉ lệ mở ≥25% chỉ đo được trên người thật, cờ đang tắt, chữ `pending`, cách đo người thật chờ chị | L1 | tách: phần đo thành việc riêng (#1120 hoặc mục chờ chị) |
| 1116 | Không giờ sinh: chỉ dùng dữ kiện chắc | 4/4 | không (rủi ro ghi, không phải AC: `interval_transits.py` chưa có chỗ gọi ngoài test; danh mục nơi sinh chỉ có Việt Nam; phản hồi thô `/birth-profile` vẫn có Mặt Trăng và góc chiếu cho giờ gần đúng) | L2 | **đóng**, kèm comment nêu 3 rủi ro |
| 1117 | Bản không giờ sinh: lý do và giới hạn trung thực | 2/4 | AC1: cả 3 câu lý do `pending`, người dùng không thấy; AC2: công tắc API tắt mặc định, câu fallback `pending`, web đã đọc `fallback_reason` và hiện dòng khi chữ được duyệt (PR #1309 gộp 20.12, có test), nhưng cờ `approved=false` và công tắc API tắt nên người dùng chưa thấy | L2 | giữ |
| 1118 | Nội dung người làm ca | 1/4 | AC1: 8 `approved`, 13 `pending`, 0/7 bộ đủ ba dòng duyệt nên Daily chưa phục vụ chữ làm ca; AC2: việc nhẹ còn khe pending; AC4: chưa có bảng trước/sau | L3 | giữ |
| 1119 | Nội dung áp lực từ sếp, lối lui an toàn | 3/4 | AC2: bộ "bị sửa trước mặt người khác" chưa có việc nhẹ nào được duyệt (`specific-feedback.01`, `.02` pending) | L3 | giữ (ngắn) |
| 1120 | Nghiệm thu output thật: tuần, không giờ sinh, người đi làm | 1/5 | AC1 chưa có số sau (S2 sau 12:00 21.12); AC2 điểm chấm S1 mới ~2,8 (cần 3,5), tỉ lệ mở chỉ đo bằng người thật; AC3 làm ca 0/96 gặp, câu chê chưa giảm; AC4 mọi nhóm dưới 30 người, cờ "bị ép" 8,9% (ngưỡng 3%) | L4 | giữ |
| 1121 | #709 còn lại: đối soát nguồn và checklist bật Tiền bạc | 1/4 | AC2, AC3: bảng điều kiện bật ngày 11.12 còn ghi #1127, #1190, #1238 chưa gộp trong khi cả ba đã gộp; AC4 danh sách "sáu bằng chứng còn thiếu" sai ở mục consent và UI (chưa rõ) | L7 (nhánh `1121-money-checklist-r2`, chưa rõ có PR mở) | giữ |
| 1122 | #706 còn lại: bằng chứng và chữ trước khi bật chip | 2/4 | AC2: chữ "Đang đi học" `pending`, chưa có lựa chọn dùng được (chưa rõ cách hiểu AC); AC3: chữ thông báo/privacy và lệnh bật cần biên nhận của chị | không ai | giữ |
| 1123 | #704 còn lại: bằng chứng hai nhóm trong phép đo #708 | 2/4 | AC3: mỗi nhóm ≥30 người giả; AC4: tăng ≥0,2 chưa có (chờ L4 chạy 20–21.12, không hạ ngưỡng) | L4 | giữ |
| 1275 | Mở lá chọn góc (US-30) | 1/12 | 11 AC còn lại: chưa có code giao diện trên integration; chỗ gắn `angles` nằm ở #1280 chưa gộp. AC-LC-10 đạt theo đúng câu chữ của AC (6 câu `web.lens-cards.*` vào sổ chữ ở `pending`, test khóa cờ `approved` theo sổ, PR #1292), nhưng chưa có chỗ gọi trong app vì thẻ chưa có; chữ vẫn `pending` nên người dùng chưa thấy | L7 | giữ |
| 1276 | Gánh hôm nay (ba lô): US-29, luồng trên máy | 1/5 | AC1 tài liệu đạt; AC2–AC5 chưa gộp, phụ thuộc #1286 (PR #1287) | L5 | giữ |
| 1277 | Trang chủ gọn: ba khối, nghỉ sau 1 chạm | 0/7 | cả 7 AC: chưa gộp (PR #1280). Đây là chỗ nghẽn: L5 và L7 cần slot `pack` và `angles` từ đây | L6 | giữ (ưu tiên đưa vào hàng review) |
| 1278 | Che nhanh cho người dùng chung máy | 0/7 | cả 7 AC: chưa gộp. Nhánh `1278-quick-hide-core` có 7 commit và test e2e nhưng chưa thấy PR mở (hàng quá tải) | L6 | giữ |
| 1286 | Gánh hôm nay: lõi trên máy | 0/7 | cả 7 AC: lõi `composeReply` ở nhánh `1276-ba-lo-core` (PR #1287) chưa gộp, chưa có chỗ gọi; AC-B25, B26 chỉ đo được khi có luồng web | L5 | giữ; chuyển B25, B26 sang PR giao diện |
| **Cộng** | 38 issue | **89/181** | | | 6 đóng ngay; 2 đóng sau #1289 |

## Việc "không ai giữ"

Không phiên nào đang nhận (kiểm theo comment issue và nhánh/PR đang mở lúc 20.12):

1. **#695 AC2**: phép đo tuần 7 cho nhóm năm nhất xa nhà và nhóm ở trọ. Chưa có issue riêng. Đề xuất mở issue và giao L4.
2. **#703**: 5 câu "làm một mình" còn `pending` (`missing-context`, `automatic-caretaking`, `avoid-small-conflict`, `defend-old-choice`, `specific-feedback`). Cần viết lại hoặc để Codex duyệt; chưa phiên nào nhận.
3. **#698**: đóng 5 việc con và đăng comment tổng kết #512. L9 có thể nhận.
4. **#1122**: chữ "Đang đi học" và thông báo/privacy chip. Phần chữ nhạy cảm là việc chờ chị (R2 loại 3).
5. **#706, #707**: chờ chị duyệt câu thông báo, chữ `/privacy` và lệnh bật. Không phải việc của agent.
6. **Đo "câu nơi lưu" trên màn Hồ sơ** (liên quan #512 M3, #692): chưa có issue, giám khảo chưa thấy màn Hồ sơ. Đề xuất mở issue và giao L4.
7. **#502**: quyết định giữ hay bỏ chữ "Supabase" ở màn đồng ý/đăng nhập. Là việc chờ chị theo `/privacy`.

Đã có người giữ nhưng chưa có PR mở: #1278 (L6) và #1121 (L7, chưa rõ). (Kiểm lại tối 20.12: PR #1314 này là PR duy nhất của L10; #1313, #1303, #1299, #1289, #1287, #1283, #1280 vẫn mở.)

## Việc nhặt được ngoài nhóm

- **#1213**: PR #1230 đã sửa nhưng issue vẫn mở. Nên đối chiếu rồi đóng.
- **#674**: PR #1058, #1062, #1063 đã gộp; thân #686 ghi "đã có" nhưng issue còn mở. Đối chiếu bốn tiêu chí rồi đóng nếu đủ.
- `qa/personas/report-baseline.md:63` còn câu "chưa đo độ khớp" đã lỗi thời.

## Ghi chú về cách đối chiếu và rủi ro của chính bảng này

- Bảng do các tác nhân đọc song song rồi tổng hợp; phần "đủ để đóng" đã được đọc lại bởi người tổng hợp (#1116, #694) nhưng chưa chạy lại test.
- Một số tác nhân không dùng được `gh` trong lượt này, nên cột "Line" của #1278, #1121 suy từ nhánh trong `packed-refs` và comment; ghi "chưa rõ" khi không chắc.
- #1113 và #1114: AC đạt nhưng cách so C4 mới nằm trong comment issue, chưa nằm trong tài liệu hợp đồng. Không tính "đủ để đóng ngay".
- Sai số có thể về hai phía. Bảng này chỉ nói AC nào có bằng chứng trong repo, không nói việc có đáng làm hay không.

## Cập nhật sau các PR gộp tối 20.12

Nhánh này đã gộp `collab/integration` `a2b3b835` và đọc lại các AC bị ảnh hưởng. Chưa chạy lại test; chỉ đọc code và test trong repo.

| PR gộp | Là gì | Ảnh hưởng tới AC |
|---|---|---|
| #1327 | Máy xếp làn kế hoạch 7 tuần theo nhãn issue việc (L125) | Không đổi AC nào (việc máy). Có ích cho hàng: PR có `Việc: #N` trỏ issue kế hoạch không còn xếp sau PR ops; PR chỉ ghi `Related:` (#1283, #1289) vẫn ở làn quy trình, cần gắn nhãn hoặc ghi `Việc: #N` |
| #1324 | Sửa test chập chờn của sổ xóa cặp (L124) | Không đổi AC nào |
| #1308 | Canh kênh điều phối im lặng và máy quá tải (L117, L118) | Không đổi AC nào |
| #1309 | Màn Hôm nay hiện dòng lý do không giờ sinh (#1117 AC2, phía web) | #1117 vẫn 2/4: AC2 chưa đạt về phía người dùng vì câu `pending` và công tắc API tắt; khoảng trống "web chưa đọc" đã đóng |
| #1292 | 6 câu chữ thẻ chọn góc vào sổ ở `pending` (#1275) | **#1275: 0/12 thành 1/12** (AC-LC-10, kèm lưu ý chưa có chỗ gọi) |
| #1296 | Viết lại 5 câu roast của tiêu đề "mệt" (liên quan #701, #1120) | Không đổi AC nào: PR tự ghi không đóng AC; 5 câu còn `pending` |

Kết quả: **89/181 AC (49%)**, 72/153 (47%) khi bỏ issue hub. Số issue đủ để đóng vẫn **6** (#693, #694, #704, #709, #711, #1116), cộng #1213 và #674 đã có comment bằng chứng riêng ngoài bảng, và #1113, #1114 sau PR #1289. Chưa PR kế hoạch nào đang mở (#1280, #1283, #1287, #1289, #1299, #1303) được gộp, nên không AC nào khác tăng.
