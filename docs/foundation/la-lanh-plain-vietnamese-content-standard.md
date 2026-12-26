# Chuẩn nội dung tiếng Việt dễ hiểu của Lá Lành

## Mục tiêu

Người chưa biết chiêm tinh hoặc Tarot phải hiểu được bài đọc ngay lần đầu. Nội dung chính phải tự
chạy tốt từ knowledge bundle trong sản phẩm; Content Studio chỉ là công cụ biên tập tùy chọn, không
phải điều kiện để engine tạo ra nội dung có chất lượng.

## Giọng direct đã chốt ngày 2026-10-07

Viết như nói với một người bạn: có chủ thể, nói rõ việc gì đang diễn ra, không bắt người đọc giải mã ẩn dụ. Không cố chèn slang hoặc câu đùa. Ví dụ chuẩn:

> Bạn gật đầu, nhưng vẫn chưa hiểu hết.
>
> Khi cả nhóm chốt rất nhanh, bạn có thể đồng ý theo dù vẫn còn một chỗ muốn hỏi lại.
>
> Hỏi ngay chỗ đó: Mình chưa rõ phần này, giải thích thêm được không?

Loại các câu như "Ý kiến đông người dễ nghe giống ý kiến đúng" và "Sự tự tin của người nói có thể đang được nghe như bằng chứng". Ý muốn diễn đạt phải được viết rõ trong meaning brief của backend, không chỉ đưa câu khó hiểu cho Luna sửa từ.

Daily Home không ghép quan sát và reflection độc lập. Mọi headline, scene và advice của một issue phải nói cùng một tình huống. Advice phải làm được tại thời điểm của scene, không yêu cầu quay lại trước một việc đã xảy ra.

## Giọng Roast đã chốt ngày 2026-10-11

> **Đã bỏ 26.12.2026 (#1431).** Kế hoạch 7 tuần: "bỏ hẳn nội dung Cà khịa". Chỉ còn giọng thẳng; không viết câu Cà khịa mới, không duyệt câu Cà khịa, không còn nút chọn giọng. Các đoạn dưới đây giữ lại làm lịch sử và không còn là yêu cầu. Điều kiện đạt và cách xử lý lựa chọn đã lưu: [bỏ Cà khịa](../user-stories/US-20-22-bo-ca-khia-va-nut-giong-2026-12-26.md). Luật "trêu tình huống, không trêu người" vẫn dùng cho Lá nhây (US-32).

Chủ sản phẩm duyệt một giọng tùy chọn thứ hai: **Roast** — cà khịa thân thiện, chọc đúng chỗ nhưng
vẫn có lối ra. Direct vẫn là mặc định; thiếu lựa chọn thì luôn dùng direct. Quyết định này thay cho
ghi chú "chưa chọn giọng A/B/C" trong plan U6, chỉ cho riêng giọng này.

Quy tắc:

- Chọc vào **hành vi đang được mô tả** trong bài, không bao giờ chọc vào danh tính, ngoại hình, giới,
  gia đình, hoàn cảnh tiền bạc, trí thông minh hoặc sức khỏe tinh thần của người đọc.
- Không chửi thề, miệt thị, nội dung tình dục, định mệnh, dự đoán chắc chắn về sự việc, hoặc nói thay
  suy nghĩ riêng của người khác.
- Cùng nghĩa với direct: cùng issue/scene, cùng lá bài, thứ tự và vị trí, cùng hành động cụ thể. Chỉ
  được thêm một câu mở hoặc khung vui trước/sau; evidence, disclaimer và provenance giữ nguyên.
- Mỗi câu chọc phải đi cùng một việc làm được (micro action hoặc small action của bài).
- Gen Z nhẹ, đọc được với người 18–25: "thám tử tin nhắn", "đọc lần thứ năm rồi đó nha", "thôi nào",
  "não đang mở 12 tab". Hạn chế tiếng Anh; "plot twist", "rep" chỉ dùng lẻ tẻ.
- Tự giảm độ chọc: ví dụ thuộc góc cơ thể/nghỉ ngơi (Daily) hoặc ngữ cảnh năng lượng/chăm mình (Tarot)
  chỉ dùng câu trêu nhẹ. Câu hỏi Tarot về sức khỏe, an toàn, khủng hoảng, pháp lý/tiền bạc, tự hại
  hoặc mất mát dùng direct hoàn toàn, và session lưu giọng thực tế đã dùng.

Ví dụ cùng một tình huống:

> Direct: Bạn đọc lại tin nhắn vì chưa hiểu ý.
>
> Roast: Đọc tin nhắn lần thứ năm rồi đó nha, ý vẫn chưa ra. … Đóng hồ sơ thám tử lại nào. Hỏi lại
> phần chưa rõ: Bạn muốn nói gì ở chỗ này?

Cách chạy:

- Daily: lớp đọc `apps/api/app/domains/readings/voice.py` khớp đúng chữ của ma trận direct đã duyệt
  (90 headline, 15 issue, 13 placement meaning). Bản lưu, share và saved snapshot luôn là direct;
  chữ không khớp (bản AI viết lại, natal, legacy) giữ nguyên direct.
- Tarot: `TarotVoice.ROAST` render cục bộ từ `apps/api/app/domains/tarot/voice.py`. Bài Roast không
  được gửi đi viết lại bằng AI, nên không có thêm nội dung nào ra provider.
- Gate: `ContentReviewAgent`, Tarot quality gate, `pnpm tarot:audit` (mọi voice) và
  `pnpm content:review` (thêm một lượt Roast) đều phải qua; test giữ danh sách từ cấm.
- Trên app, giọng này tên là **"Cà khịa"** trong Mình → "Giọng của Lá"; giao diện giống hệt Direct,
  chỉ câu chữ đổi.
- **Duyệt câu chữ:** chủ sản phẩm đã duyệt bộ câu Roast hiện tại (Daily, Tarot, lời của Lá) ngày
  2026-10-11 để đưa cho người dùng thật. Câu mới hoặc sửa nghĩa phải duyệt lại.

## Lời của Lá

Lá là linh vật mầm cây trên app. Lá chào, chờ và phản hồi. Lá không đổi nghĩa bài đọc, không đoán
tương lai, không nói mình biết hết về người đọc và không nói thay người khác.

- **Nguồn:** content matrix `apps/api/app/domains/readings/companion.py`. Web đọc câu tĩnh qua
  file sinh `apps/web/src/shared/ui/la/laCatalog.generated.ts`. Sửa câu xong thì chạy
  `pnpm content:companion`; test sẽ báo nếu hai bên lệch nhau.
- **Câu cạnh note hôm nay:** mỗi vấn đề Daily có một câu Thẳng (tối đa 14 chữ) và một câu Cà khịa
  (tối đa 16 chữ), kèm một dòng ý nghĩa. Câu nhắc người đọc thử việc nhỏ trong thẻ, không lặp lại
  tiêu đề hay hành động.
- **Nhiều câu cho một vấn đề (2026-11-17, #626):** mỗi vấn đề có thể có thêm cặp câu Thẳng + Cà khịa
  trong `copy_registry.json`, id `la.issue.<vấn đề>.<nn>.direct` và `.roast`. Một cặp chỉ hiện khi cả
  hai câu đã được duyệt và qua đúng luật của câu viết sẵn (số chữ, từ cấm, câu Thẳng có ý nhắc của
  vấn đề). Mỗi người đi hết các câu của một vấn đề rồi mới gặp lại câu cũ. Câu được phép lặp: câu của
  cùng vấn đề, sau khi đã hiện hết các câu khác của vấn đề đó. Câu không được lặp: hai lần liền nhau
  của cùng một vấn đề khi vấn đề có từ hai câu trở lên. Thẻ đã mở giữ nguyên câu của nó.
- **Cà khịa:** tối đa một câu chọc vào hành vi trong bài đọc, không chọc vào con người, luôn có lối ra.
- **Luna:** chỉ nhận dòng ý nghĩa, không nhận câu viết sẵn. Gate dùng chung luật với câu viết sẵn.
  Người đọc chọn Cà khịa luôn thấy bản viết sẵn của cả thẻ, không bao giờ thấy nửa thẻ Luna, nửa thẻ
  Cà khịa.
- **Chờ duyệt (2026-10-13):** 15 cặp câu theo vấn đề và cặp câu dự phòng là câu mới. Ba câu Cà khịa
  cũ được sửa vì chạm chuẩn này: lời chào buổi trưa ("xem số phận"), lời chào buổi chiều ("Lá biết
  hết á") và một câu chờ ("Vũ trụ đang gõ"). Chủ sản phẩm cần duyệt trước khi đưa cho người dùng thật.

Nhãn persona trên app và thẻ chia sẻ chỉ hiện **tên tính cách**, ví dụ "Rực", không có chữ "Vibe"
hay "Aura" đứng trước (owner chốt 2026-11-15 trong kế hoạch 7 tuần; chạy từ PR #503). Câu này thay
quyết định 2026-10-11 giữ dạng "Vibe · X". Vẫn không đổi thành "Chất X".

## Thứ tự bắt buộc của một bài đọc

1. **Trả lời thẳng:** nói điều đáng chú ý nhất bằng một câu ngắn.
2. **Giải thích:** nêu lá bài hoặc dữ kiện chart đóng góp điều gì cho kết luận đó.
3. **Đưa ra đời thường:** mô tả một tình huống có người, việc hoặc hành động quan sát được.
4. **Đề nghị một việc:** dùng động từ rõ, có đối tượng và có thể thử trong thời gian ngắn.
5. **Disclaimer riêng:** đặt ngoài nội dung chính, có kiểu hiển thị khác; không chen giữa phần giải
   nghĩa.

Riêng Home Daily Note rút gọn còn hai lớp: “Cảnh dễ gặp hôm nay” và “Hôm nay thử thế này”.
Scene không được chứa lời khuyên. Evidence, lý do chiêm tinh và disclaimer sâu chỉ xuất hiện khi người
dùng chủ động mở Note Detail.

Full body của lớp fallback một lớp ưu tiên 45–80 từ. Bản đọc Aura nhiều yếu tố có thể dài hơn,
nhưng không kéo dài câu chỉ để tạo cảm giác “đọc sâu”.

## Tiêu chuẩn câu chữ

- Ưu tiên từ quen thuộc, câu chủ động và một ý chính trong mỗi câu.
- Nói rõ ai làm gì. Không dùng “một bên”, “phần kia” hoặc “cơ chế này” khi chưa có chủ thể rõ.
- Mỗi tình huống phải có dấu hiệu quan sát được, ví dụ: tin nhắn đến chậm, lịch đổi, người kia trả lời
  ngắn, hoặc bạn nhận thêm một đầu việc.
- Mỗi gợi ý phải có động từ và việc cụ thể, ví dụ: hỏi lại, viết ra, chọn, đặt lịch, bỏ bớt hoặc kiểm
  tra.
- Không dùng “hãy”, “thử”, “nên”, “đừng” trong scene. Các từ này chỉ được xuất hiện trong advice.
- “Mở lòng”, “được trân trọng” và “ranh giới” được dùng khi câu nói rõ người, việc và hoàn cảnh.
- “Mood” chỉ được dùng trong microcopy vui; không dùng để giải thích kết luận.

## Checklist tâm lý (owner chốt 2026-10-16)

Áp cho nội dung mới hoặc sửa của note ngày, Tarot, Hợp gu và lời của Lá, cả hai giọng. Checklist này
**bổ sung** các mục ở trên, không thay chúng: thứ tự bắt buộc của bài đọc, "scene không chứa lời khuyên",
và quy tắc lời của Lá "không lặp lại tiêu đề hay hành động" vẫn giữ nguyên. Lý do, nguồn và giới hạn
bằng chứng nằm ở `docs/plans/2026-10-16-personalisation-variety-plan.md` mục 11.

**Cho cả bài đọc:**

- Có căn cứ riêng (lá số, vai của lá, góc chiếu, câu hỏi), không phải câu ai đọc cũng thấy đúng.
- Không quyết thay, không dự đoán, không đoán ý người khác; gợi quay về nhu cầu và cách mở lời của
  người dùng.
- Tối đa một ý tiêu cực trong cả bài, luôn kèm lối ra. Ngưỡng "một" là lựa chọn sản phẩm.
  Ngoại lệ Tarot (owner chốt 2026-10-18, `docs/reviews/2026-10-18-b2-tarot-owner-approval.md`): trải 5 lá
  "vòng lặp" có 2 ý (phản xạ quen, cái giá) và "lựa chọn" có 3 ý (giá của mỗi hướng, điểm cần cân) do cấu trúc
  map; bài vẫn kết ở bước tiếp làm được.
- Bài kết ở phần đề nghị một việc (advice), không kết bằng cảnh báo.

**Cho từng phần:**

| Phần | Quy tắc |
|---|---|
| Tiêu đề (headline) | Một câu ngắn nói điều đáng chú ý nhất; không chứa lời khuyên |
| Cảnh (scene) | Tình huống quan sát được; không chứa lời khuyên, không "hãy/thử/nên/đừng" (như mục trên) |
| Đề nghị (advice) | Một việc nhỏ làm được hôm nay, có động từ và tình huống kích hoạt kiểu "khi…". Động từ hành động trực tiếp của giọng direct vẫn được dùng, ví dụ "Hỏi ngay chỗ đó" |
| Lời của Lá (companion) | 4–14 chữ, nhắc thử việc nhỏ trong thẻ nhưng không lặp lại hành động; không phải lời khuyên thứ hai |

**"Không ra lệnh"** nghĩa là không ép buộc và không quyết thay: không "bạn phải", "nhất định", "nếu
không thì…", không gắn hậu quả hay định mệnh. Đây không phải lệnh cấm câu mệnh lệnh nhẹ trong advice.

**Cà khịa:** trêu tình huống, không trêu người, vẫn giữ lối ra.

**Ban đêm:** sau 21:00 chỉ thu gọn cách trình bày. Không render lại hay đổi nội dung của bản đã tạo, lưu,
chia sẻ hoặc đang trong phiên theo giờ mở.

Các mục máy kiểm được (căn cứ, ép buộc, số ý tiêu cực, độ dài, advice có trigger) sẽ dần vào gate theo
từng PR của kế hoạch. Các mục còn lại kiểm khi review và khi owner duyệt file Excel.

## Cụm từ không dùng trong nội dung chính

- pattern, vận hành, giữ nhịp, vùng mờ, cơ chế này;
- kéo ánh nhìn, mở một góc, câu hỏi đang chạm vào;
- đặt lại sức chứa, chuyển năng lượng, một bước có giới hạn;
- nhịp gây nhiễu, nhịp có ích, mang dấu tay, còn một dấu phẩy;
- tín hiệu vũ trụ, vũ trụ thì thầm, mọi thứ xảy ra đều có lý do.

Danh sách máy đọc nằm trong `ContentReviewAgent`. Nếu một cụm mới bị người dùng hiểu sai, phải sửa
output gốc, thêm regression test và cân nhắc đưa cụm đó vào gate; không chỉ sửa một màn hình.

## Content-review agent

Agent là gate xác định, chạy offline và không nhận dữ liệu cá nhân. Trước khi release, agent kiểm tra:

- nguồn và evidence của nội dung;
- cụm từ cấm, disclaimer lẫn vào nội dung và câu quá dài;
- câu lặp, tham chiếu mơ hồ và cách diễn đạt dịch máy;
- tình huống có quan sát được hay không;
- gợi ý có làm được hay không;
- output của 10 synthetic personas có bị trùng lõi hay không.

Web search chỉ dùng trong lúc biên tập để kiểm tra cách nói và được ghi lại thành chuẩn có phiên bản.
Runtime không gửi ngày sinh, câu hỏi, mood, Tarot session hoặc nội dung riêng tư lên công cụ tìm kiếm.

## Vai trò tùy chọn của Content Studio

Studio giúp chủ sản phẩm xem, sửa, preview, publish và rollback content matrix. Khi Studio tắt, lỗi
hoặc chưa được cấu hình, engine vẫn dùng bundled catalog đã qua cùng content-review gate. Studio không
được phép thay đổi chart facts, evidence hoặc bỏ qua gate.

## Cơ sở biên tập

- Microsoft Learn, *Nội dung giao diện người dùng*: dùng từ quen thuộc, động từ hành động cụ thể,
  câu ngắn hoàn chỉnh và thể chủ động:
  https://learn.microsoft.com/vi-vn/power-platform/well-architected/experience-optimization/user-interface-content
- Digital.gov, *Plain Language*: đặt nhu cầu của người đọc trước và giúp họ tìm, hiểu, dùng thông tin:
  https://digital.gov/guides/plain-language/writing
- Australian Government Style Manual, *Quick guide to plain language*: viết rõ, trực tiếp và phù hợp
  với người đọc:
  https://www.stylemanual.gov.au/style-manual-resources/quick-guides/quick-guide-plain-language
