# Không ngày nào lặp: mỗi người xoay sáu chủ đề, mỗi phần đủ năm câu (US-21 AC19–AC22, mức L)

Ngày: 25.12.2026. Người viết: Claude. Việc: [#1394](https://github.com/honghanh153-creator/la-lanh/issues/1394), [#626](https://github.com/honghanh153-creator/la-lanh/issues/626). Mọi số trong tài liệu này là mô phỏng trên máy, 1.000 người giả, từ 25.12.2026; chưa có gì chạy trên bản thật và không đọc dữ liệu người dùng thật.

## 1. Bối cảnh

Owner, 25.12.2026: "Tôi ko muốn lặp ngày nào hết, bạn tự tìm phương án cho lá lành đi". Con số 30 ngày là cách hiểu để làm việc, không phải con số của owner.

Vì sao đang lặp, theo mã ở `b19e5e3e`: lựa chọn của Daily được giữ cố định theo lá số, nên mỗi người chỉ gặp khoảng ba chủ đề. Đoạn giải thích có một câu cho mỗi chủ đề. Lời của Lá có câu thứ hai trở đi nhưng công tắc chọn câu đang tắt. Đổi thứ tự không đủ: ba chủ đề nhân số câu hiện có nhỏ hơn 30.

## 2. Lựa chọn đã đo

Tỷ lệ ngày có câu đã hiện trong những ngày trước, trong 30 ngày đầu:

| | Cách | Tiêu đề | Giải thích (hai câu) | Lời của Lá | Kết luận |
|---|---|---|---|---|---|
| 0 | Mã hiện tại | 34,5% | 84,3% và 85,5% | 85,5% | |
| a | Chỉ mở rộng lên sáu chủ đề mỗi người, dùng câu đã duyệt hôm nay | 0% | 80,0% và 27,1% | 40,8% | Loại nếu đứng một mình: thiếu câu |
| b | Chỉ thêm câu: ba chủ đề như cũ, coi mọi câu đang chờ trong kho là đã duyệt, bật cả trí nhớ trên máy (#1396) và luân phiên tiêu đề (#1398) | 0,2% | 81,9% và 27,0% | 33,2% | Loại nếu đứng một mình: ba chủ đề cần khoảng mười câu mỗi phần |
| c | Câu chung, không gắn chủ đề | | | | Chỉ dùng cho việc nhẹ và người không đủ dữ liệu: câu chung cho mọi phần thì hết lặp nhưng người đọc mất phần nói về mình |
| b+ | Như b, bật thêm luân phiên chủ đề bảy ngày đã có trong mã | 0,2% | 76,0% và 14,7% | 8,7% | Loại: vẫn lặp |
| d | Thứ tự cố định theo ngày cho từng người, trên a + b và một ít c | **0%** | **0% và 0%** | **0%** | **Chọn** |

Dòng a tính từ thứ tự chủ đề của cách d và số câu đã duyệt trong kho, với 60 người giả. Các dòng khác chạy cả đường Daily.

## 3. Quyết định

Chọn d, gọi trong mã là "wheel" (`no_repeat.py`).

- Mỗi người có sáu chủ đề, mỗi ngày một chủ đề, theo một thứ tự riêng. Một chủ đề quay lại sau sáu ngày, tức năm lần trong 30 ngày. Mỗi phần của thẻ có năm câu cho mỗi chủ đề và đi hết năm câu mới quay lại câu đầu.
- Chủ đề lấy từ tình huống mà lá số đó có, gần người đọc nhất trước. Người có giờ sinh đủ hoặc gần đúng có từ sáu chủ đề trở lên. Người chỉ có ngày sinh chỉ có ba hoặc bốn, nên thêm hai góc nhìn cho mỗi cung Mặt Trời (24 câu mới). Người sinh đúng ngày Mặt Trời đổi cung đọc chủ đề chung, thẻ không nói gì về riêng họ.
- Câu của một ngày là hàm của lá số, hạt xoay và ngày. Nghỉ mấy ngày không đổi gì. Không đọc lịch sử, không nhớ trên máy, không thu thêm dữ liệu. Vì vậy cách này không cần phần nhớ trên máy của #1396. Khi cả hai công tắc cùng bật, note của bộ này không đọc trí nhớ đó; chỉ note thường mới đọc.
- Bật theo cả bộ: một câu chưa duyệt thì `edition_ready()` sai và người đọc nhận đúng note như trước. Công tắc là `LA_LANH_DAILY_NO_REPEAT_FROM`, một ngày, mặc định không đặt.
- Các cổng nội dung của Daily giữ nguyên. `la.issue.missing-context.02.direct` đã duyệt nhưng cổng Daily chặn (đoán ý người khác), nên chủ đề đó dùng cặp 05 của nhánh `agent/claude/626-la-issue-rewrite`, chép nguyên chữ.
- Chỉ có giọng thẳng. Giọng Cà khịa đã ngừng từ 26.12 (#1431), nên bộ không chờ câu Cà khịa nào. Yêu cầu cũ còn mang `voice=roast` nhận đúng thẻ giọng thẳng, như AC-CK-05 của US-20-22.

## 4. Kết quả đo

1.000 người giả × 90 ngày trên mã của PR này, coi mọi câu của bộ là đã duyệt; 90.000 note, không note nào lỗi hay bị cổng chặn. Phần trăm là số ngày có câu đã hiện trước đó.

| Phần | Mã hiện tại, 30 ngày | Mã hiện tại, 60 / 90 ngày | Cách mới, 30 ngày | Cách mới, 60 / 90 ngày |
|---|---|---|---|---|
| Tiêu đề | 34,5% | 54,4 / 63,5% | **0** | 0,9 / 6,8% |
| Cảnh | 23,8% | 44,3 / 54,8% | **0** | 0,9 / 6,8% |
| Giải thích, câu mở đầu | 84,3% | 90,4 / 92,8% | **0** | 48,7 / 64,9% |
| Giải thích, câu chốt | 85,5% | 91,7 / 94,1% | **0** | 50,0 / 66,7% |
| Việc nhẹ theo tâm trạng | 19,2% | 29,1 / 37,3% | **0** | 9,0 / 15,2% |
| Việc nhỏ trên thẻ | 5,3% | 13,3 / 24,6% | **0** | 0,9 / 6,8% |
| Lời của Lá | 85,5% | 91,7 / 94,1% | **0** | 50,0 / 66,7% |
| "Vì sao hôm nay?" | 5,0% | 5,5 / 5,7% | **0** | dưới 0,1% |

Người không gặp ngày lặp tiêu đề nào trong 30 ngày: 0 trên 1.000 trước, 1.000 trên 1.000 sau. Khoảng cách ngắn nhất giữa hai lần gặp cùng một câu là 30 ngày.

Kiểm ở mức câu trên cả thẻ, giữa các phần với nhau: trong 90 ngày không câu nào hiện lại trước 30 ngày, kể cả hiện ở phần khác của thẻ.

**Đo lại 02.01.2027** trên nhánh chung `c20ff145`, sau khi bỏ giọng Cà khịa và viết lại các câu bị trả: 200 người giả × 30 ngày từ 10.01.2027, coi 163 câu còn chờ là đã duyệt. 6.000 note, không note nào lỗi hay bị cổng chặn, 0 ngày lặp ở mọi phần cho cả ba loại giờ sinh. Chỉ dùng câu đã duyệt hôm nay thì bộ chưa chạy và người đọc vẫn gặp 25,5 ngày lặp trong 30 ngày. Các bảng trong tài liệu này là số ngày 25.12.

**Cái mất:** "Vì sao hôm nay?" (câu nối vị trí hành tinh hôm nay với lá số) hiện ít hơn: từ 17,2% còn 0,7% số ngày của người có giờ sinh chính xác. Trước đây hành tinh trong ngày được quyền kéo chủ đề theo nó; nay chủ đề đi theo thứ tự cố định, và câu này chỉ hiện khi hành tinh thật sự chạm đúng chủ đề của ngày. Đã thử cho đổi thứ tự trong từng vòng sáu ngày để hợp hành tinh: 40 người × 60 ngày, nhiều nhất cũng chỉ 3,0% số ngày, mà mỗi phần phải thêm một câu cho mỗi chủ đề. Vì vậy không làm. Ngày 02.01.2027, điều phối của dự án chọn chấp nhận cái mất này để đạt 0 ngày lặp; đây là lựa chọn của điều phối, chưa phải chủ dự án duyệt. Muốn có lại câu này thường xuyên thì cần một dòng riêng về bầu trời, không gắn với chủ đề của thẻ; đó là chữ mới và tính năng riêng.

## 5. Hệ quả

- **Chữ:** ngày 02.01.2027 còn 163 câu chưa duyệt: 60 câu mở đầu giải thích, 54 việc nhẹ theo ngày, 24 câu cho cung Mặt Trời ở thẻ chỉ có ngày sinh, 21 câu chốt, 2 câu cung Mặt Trời của thẻ thường, 2 việc nhẹ. Tất cả `pending`; Codex duyệt theo lô như mọi câu khác, và lô duyệt lấy các nhóm này trước. Không câu nào thuộc nhóm đồng ý, khủng hoảng hay an toàn.
- **Câu đã bị trả:** từ 25.12 đến 30.12 các lô duyệt trả lại một số câu chốt bộ này từng chọn. Bộ đổi sang câu đã duyệt khi có, phần còn lại viết lại theo đúng lý do bị trả: nói rõ người đọc và việc đang xảy ra, không ẩn dụ, không đoán ý người khác, không khẳng định cho mọi trường hợp, không bảo phải làm gì.
- **Câu bị giữ lại:** #1395 giữ 16 câu không cho lô duyệt (`scripts/copy-batch-held.json`). Còn một câu bị giữ trong bộ là công tắc không bao giờ có hiệu lực, nên `test_the_edition_waits_for_no_line_that_cannot_be_approved` chặn chuyện này.
- **Sau 30 ngày:** câu quay lại từ ngày 31. Muốn 60 ngày thì mỗi chủ đề cần mười câu mỗi phần, 90 ngày cần mười lăm. Tiêu đề, cảnh và việc nhỏ đã có ít nhất mười bộ được duyệt cho mỗi chủ đề; giải thích và Lời của Lá là phần phải viết thêm.
- **Chủ đề vẫn quay lại** sau sáu ngày với chữ khác. AC03 (cả thẻ không lặp 90 ngày) xem ở bảng trên.
- **Lúc mới bật:** người đã đọc Daily cũ thuộc sẵn câu viết trong mã của từng chủ đề. Cách mới để câu đó ra sau cùng, ở lần gặp thứ năm của chủ đề, nên bốn tuần đầu gần như toàn câu mới. Mô phỏng 1.000 người đọc 30 ngày bản `main` rồi chuyển sang cách mới:
  - Bật ngay khi mã này lên bản chính: trung bình 2,0 ngày mỗi người trong 29 ngày đầu có một câu đã đọc trong 30 ngày trước đó (nhiều nhất 6, 38 người không có ngày nào), dồn vào ngày thứ 25 đến 29. Câu đó đã vắng ít nhất 25 ngày. Từ ngày thứ 31: 0.
  - Bản đầu của PR này, khi câu viết trong mã nằm lẫn trong vòng: 9,8 ngày mỗi người.
  - Phát hành rồi 30 ngày sau mới bật: 6,7 ngày với các câu đã duyệt hôm nay, 9,9 ngày nếu cả bộ đã duyệt, vì Daily thường cũng dùng dần các câu giải thích đã duyệt. **Vì vậy nên bật sớm nhất có thể sau khi phát hành**, ngay khi bản lùi gần nhất đã có mã này (mục 7). Khoảng chờ vài ngày chưa đo riêng, nằm giữa hai mức trên.
  - Muốn về hẳn 0 thì cần thêm một câu mỗi chủ đề cho câu mở đầu, câu chốt và Lời của Lá, khoảng 45 câu. Chưa viết.
- **Giữ nguyên ngày bật:** thứ tự câu đếm từ ngày đó. Đổi ngày là bắt đầu vòng mới, câu có thể quay lại sớm.
- **Khi sửa hồ sơ:** người đọc sửa ngày hay giờ sinh thì bắt đầu một vòng mới.
- **Góc nhìn, lời đáp tâm trạng, biến thể theo chip, lời chào:** mục 8.
- **Dữ liệu:** không thu, không lưu, không ghi nhật ký thêm.

## 6. Đề xuất, chưa đổi trong PR này

`persona_report.py` đang cho đạt khi tiêu đề không lặp trong 7 ngày và Lời của Lá lặp tới 20% số ngày. Đề xuất nâng thành 0 ngày lặp trong 30 ngày cho mọi phần của thẻ. Đây là đổi luật phát hành nên cần được duyệt riêng.

## 7. Cách hoàn tác

- Chưa bật: không đặt `LA_LANH_DAILY_NO_REPEAT_FROM` thì Daily giữ nguyên.
- Đã bật cần tắt: bỏ biến đó rồi khởi động lại API. Bật lại thì dùng đúng ngày cũ. Note đã lưu vẫn đọc được. Không có dữ liệu phải dọn.
- Rút duyệt một câu: cả bộ tự dừng cho note mới; note đã lưu có câu đó lùi về câu gốc của chủ đề.
- Lùi bản API: kế hoạch của note làm khi đã bật mang khóa `no_repeat_edition` và `no_repeat_day`; bản API cũ hơn PR này từ chối khóa lạ (`extra="forbid"`). Vì vậy phát hành mã với công tắc tắt trước, và chỉ bật khi bản lùi gần nhất cũng đã có mã này.
- Gỡ hẳn: chỉ revert PR khi chưa từng bật. Không có migration.

## 8. Những phần ngoài thẻ Daily chính (PR riêng, xếp trên PR của bộ này)

Mô phỏng 30 ngày, 300 người giả cho mỗi góc, người đọc mở đúng một góc mỗi ngày. "Trước" là khi bộ đã bật nhưng góc nhìn chưa đi theo wheel.

| Góc | Tiêu đề, trước | Lời của Lá, trước | Mọi phần, sau |
|---|---|---|---|
| Quan hệ | 59,9% | 86,3% | **0** |
| Giao tiếp | 50,3% | 85,9% | **0** |
| Công việc | 51,3% | 85,7% | **0** |
| Năng lượng, Chăm mình | 57,9% | 92,4% | **0** |

- **Cách làm:** cùng một wheel, thêm số thứ tự của góc. Mỗi góc xoay sáu chủ đề của riêng góc đó và đi qua năm câu của một chủ đề theo lượt khác với Daily. Không thêm công tắc, không thêm chữ. Daily chính không đổi chữ nào (so từng dòng với bản trước, 300 người × 30 ngày).
- **Quan hệ** vẫn chỉ dùng việc nhỏ viết riêng cho hai người, không dùng bộ ba tiêu đề, cảnh, việc có sẵn.
- **Dữ kiện:** kế hoạch của mọi góc mang chung các vị trí mà chủ đề trong ngày của bất kỳ góc nào cần. Vì vậy danh sách dữ kiện trong kế hoạch dài hơn trước; thẻ vẫn chỉ nêu dữ kiện của chủ đề đang đọc.
- **Đọc cả Daily lẫn một góc mỗi ngày:** xem mục 9.
- **Lời đáp tâm trạng:** mỗi tâm trạng có một câu. Người chọn tâm trạng mỗi ngày gặp câu cũ khoảng 26 trên 30 ngày. Cách nhỏ nhất: giữ Lời của Lá hôm nay (US-04 AC15), sau cờ web tắt. Cách khác là viết 30 câu cho mỗi tâm trạng và mỗi giọng, 300 câu; chưa chọn.
- **Biến thể theo chip (đang tắt, chưa sửa):** mỗi hoàn cảnh chỉ có một hoặc hai bộ cho vài chủ đề. Nếu bật trên wheel, người đang tìm việc gặp lại cùng một thẻ trung bình 4,2 ngày trong 30 ngày, vừa học vừa làm 3,3, đang kẹt tiền 2,0, bị gia đình thúc 1,0. Trước khi bật chip cần đổi để mỗi bộ chỉ ra một lần trong năm lần gặp chủ đề, các lần khác dùng thẻ thường.
- **Lời chào:** chỉ hiện khi note không có Lời của Lá. Trong 90.000 note mô phỏng không có note nào như vậy, nên không sửa.
- **Góc Tiền (đang tắt, #935):** đếm từ mã và kho câu, chưa có người dùng nào đọc. Góc này lấy tiêu đề và giải thích của Daily hôm đó, còn cảnh, việc nhỏ và việc nhẹ là ba câu cố định theo hoàn cảnh; Lời của Lá không hiện. Có bốn hoàn cảnh, mỗi hoàn cảnh đúng một bộ. Người mở cùng một hoàn cảnh mỗi ngày gặp lại cả ba câu 29 trên 30 ngày; đổi đủ bốn hoàn cảnh vẫn gặp lại ít nhất 26 ngày. Muốn không lặp thì mỗi hoàn cảnh cần 30 bộ ba câu, tổng 360 câu. Đây là việc phải quyết trước khi bật góc Tiền.

## 9. Người đọc cả Daily lẫn một góc: kệ câu thứ hai (PR riêng, xếp trên PR của mục 8)

Hai bên trùng chủ đề mà mỗi chủ đề chỉ có năm câu, nên câu giải thích và Lời của Lá quay lại 6 đến 15 ngày trong 30 ngày. Xếp lại lịch chủ đề không đủ: mỗi góc chỉ có từ 6 tới 13 chủ đề, gần như luôn trùng một phần với Daily. Vì vậy cần thêm câu.

- **Kệ thứ hai:** chủ đề của góc mà Daily cũng xoay tới thì lấy câu ở kệ riêng (`no_repeat_second_catalog.py`). Chủ đề chỉ góc đó có vẫn dùng kệ thứ nhất, giữ câu riêng theo lá số.
- **Câu có sẵn dùng trước:** mỗi chủ đề lấy một hoặc hai câu chốt của #1299 mà bộ thứ nhất chưa dùng và không bị giữ lại, sáu câu Lời của Lá của #1397, và mười thẻ có sẵn cho chủ đề "Nói lại một câu" (chủ đề duy nhất mà Daily không có thẻ).
- **Câu mới, trạng thái `pending`:** 75 câu mở đầu, 60 câu chốt, 70 câu Lời của Lá, 24 việc nhỏ: 229 dòng mới trong kho. Cộng 15 câu chốt của #1299, 2 câu Lời của Lá của #1397 và 10 câu viết lại trong các thẻ "Nói lại một câu", ngày 02.01.2027 kệ này cần 256 câu được duyệt, ngoài 163 câu của bộ thứ nhất. Cũng chỉ có giọng thẳng, như bộ thứ nhất.
- **Câu bị giữ lại:** như bộ thứ nhất, kệ này không chờ câu nằm trong danh sách giữ (`scripts/copy-batch-held.json`) hay câu chốt bảo người đọc phải làm gì, vì một câu như vậy sẽ giữ cả kệ tắt mãi. Có kiểm thử chặn.
- **Đủ mới dùng:** thiếu một câu thì góc đọc y như mục 8. Daily chính không đọc và không chờ kệ này. Hàng chờ duyệt xếp kệ này sau câu của bộ thứ nhất.
- **Ghi vào kế hoạch của note:** `no_repeat_shelf = 2`. Note cũ không có trường này và giữ nguyên mã băm.

Số đo mô phỏng, 300 người giả cho mỗi góc, 30 ngày từ ngày bật, coi câu chờ duyệt là đã duyệt, không phải bản live:

| Góc | Giải thích và Lời của Lá, trước (ngày lặp mỗi người) | Mọi phần, sau |
|---|---|---|
| Quan hệ | 14,4 | **0** |
| Công việc | 13,1 | **0** |
| Giao tiếp | 11,1 | **0** |
| Chăm mình | 8,1–8,4 | **0** |
| Năng lượng | 6,0–6,2 | **0** |

Còn lại, nói rõ:

- **Từ ngày 31**, đo tới ngày 66, 100 người mỗi góc: giải thích và Lời của Lá không quay lại trước 30 ngày. Ở Quan hệ, tiêu đề quay lại sớm trung bình 6,5 ngày và cảnh 1,8 ngày trong 36 ngày, vì góc này chỉ dùng việc nhỏ viết cho hai người nên mỗi chủ đề chỉ có sáu thẻ. Ở Giao tiếp và Công việc, tiêu đề và việc nhỏ quay lại sau 28 hoặc 29 ngày, trung bình dưới một ngày mỗi người.
- **Đọc Daily và từ hai góc trở lên** mỗi ngày: chưa phủ.
- **"Vì sao hôm nay?"** nói về bầu trời của ngày, rất hiếm khi hiện; 1 đến 5 trong 300 người mỗi góc gặp lại một câu trong 30 ngày.
