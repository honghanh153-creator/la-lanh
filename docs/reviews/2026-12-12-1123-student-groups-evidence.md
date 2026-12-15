# Báo cáo chung #1123 + #708: bằng chứng hai nhóm sinh viên (đang tìm việc, vừa học vừa làm)

Ngày 12.12.2026. Việc: [#1123](https://github.com/honghanh153-creator/la-lanh/issues/1123) (phần còn lại của [#704](https://github.com/honghanh153-creator/la-lanh/issues/704)), đồng thời là phần hai nhóm của [#708](https://github.com/honghanh153-creator/la-lanh/issues/708). Mức M. Người viết: Claude, dòng 2 trong 3 dòng kế hoạch 7 tuần (R7).

## Kết luận ngắn

| Tiêu chí | Kết quả | Một dòng lý do |
|---|---|---|
| AC1 dùng lại 4 bộ / 12 câu đã duyệt, đủ việc nhẹ / việc thường / nhãn / cả thẻ | **Đạt** | 123 test của kho này qua; 12 câu + 8 việc nhẹ đều `approved` bởi Codex; không sửa chữ nào |
| AC2 ảnh 360 và 390 px của output thật qua caller thật | **Đạt** (4/4 bộ) | Thân từ API thật; 14 ca Playwright qua; 56 ảnh. Nhóm "vừa học vừa làm" mới bắt được thẻ thật cho 2 trong 4 bộ |
| AC3 mỗi nhóm ít nhất 30 người giả tới được tính năng | **Chưa đủ bằng chứng** | 6 trên 53 (đang tìm việc) và 2 trên 58 (vừa học vừa làm) gặp một trong bốn bộ trong 29 ngày |
| AC4 "thấy được hiểu" tăng ít nhất 0,2 so với mốc tuần 1 | **Chưa đủ bằng chứng** | Chưa có mốc tuần 1 (#692 chưa chạy), bộ chấm chưa ổn định (#689), và đủ mẫu cũng chưa có |

**#1123 vẫn mở.** Không hạ ngưỡng, không sửa mốc nền, không thêm giám khảo hay nhà cung cấp, không bật cờ production. Người giả là mô phỏng, không phải người thật (xem cuối báo cáo).

## Nguồn đã đọc

Nội bộ: `AGENTS.md`; `docs/operations/luat-dang-hieu-luc.md` (R7, R10 và các luật liên quan); `codex-claude-collaboration.md`; `product-development-process.md`; `decision-checklist.md`; `docs/operations/personas-nightly.md`; `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (tuần 2, "Cách đo", luật chung ba điều); `qa/personas/README.md`, `README-1000.md`; `qa/personas/report-stability.md`; `qa/personas/runs/baseline-1000-2026-11-14/`; issue #1123, #704, #708, #692, #689, #705; PR #933 (kho câu), PR #1078 (biên bản duyệt chữ, merge `7e999bce9e30`); mã `apps/api/scripts/persona_sim.py`, `apps/api/tests/content/test_student_daily_situations.py`, `apps/web/src/shared/ui/ReadingContent.tsx`.

Nguồn ngoài (pháp luật, chính sách nền tảng): không đọc lại, vì việc này không đổi dữ liệu cá nhân, không đổi chữ về quyền riêng tư, không đổi khai báo App Privacy hay Data Safety (xem mục Bảo mật và riêng tư).

## SHA, cờ, mẫu

- Mọi số liệu dưới đây chạy ở `65c9e5984144a84076318964d5cfb077cbb6c957` (`origin/collab/integration` lúc nhận việc). PR này chỉ thêm file báo cáo, bằng chứng và một spec Playwright, không đổi mã app, nên bằng chứng vẫn đúng với mã sau khi gộp PR này.
- Cờ: dùng đúng cấu hình của `persona_sim.py`: `daily_variety_from = 2026-10-19` (như production); `daily_topic_schedule_from` và `daily_date_only_sky_from` để trống (tắt); tạo chữ bằng mô hình tắt; SQLite tạm trên máy; không mạng; không nhà cung cấp; không cờ production.
- Mẫu: người giả lấy từ `qa/personas/personas-1000.json`. "Đang tìm việc" = `final_year_job_hunt` (53 người). "Vừa học vừa làm" = `part_time_job` (58 người). Bộ 100 cũ chỉ có 8 người mỗi nhóm, nên không đủ để kết luận.
- Ngày mô phỏng: 14.11.2026 đến 12.12.2026 (29 ngày, hằng số `START` của `persona_sim.py`, giống lượt nền 14.11).
- Heavy job đều chạy qua `node scripts/collab-test-guard.mjs` (R10).

## AC1: dùng lại kho đã duyệt

Không viết lại, không sửa `copy_registry.json`. Bốn bộ `.13` của PR #933, đã được Codex duyệt trong PR #1078:

| Bộ (bundle) | Nhóm biên tập | Tiêu đề | Cảnh | Việc thường | Việc nhẹ 01 | Việc nhẹ 02 |
|---|---|---|---|---|---|---|
| `perfect-before-start.13` | tìm việc | Khi gần hạn nộp mà bạn vẫn sửa hồ sơ. | Khi hồ sơ trên máy đã đủ ý, bạn vẫn sửa mãi dù định gửi bạn xem giúp trước hạn nộp. | Gửi bản hồ sơ hiện có cho người bạn định nhờ xem giúp. | Để bản đang làm dở đó, duỗi vai và cổ một phút. | Gấp máy lại, thở chậm năm hơi, bản đó chưa cần đẹp ngay. |
| `defend-old-choice.13` | tìm việc | Khi hồ sơ gửi đi chưa có hồi âm. | Khi hồ sơ gửi vài nơi chưa có hồi âm, bạn vẫn giữ cách viết cũ vì tiếc công sửa. | Kiểm tra cách viết hồ sơ, chọn một chỗ sửa lại cho lần nộp tiếp theo. | Chưa cần chứng minh mình đúng, uống một ngụm nước và thở chậm. | Ngồi yên hai phút rồi mới nghĩ tiếp chuyện cách cũ hay cách mới. |
| `changed-plan.13` | vừa học vừa làm | Khi được đề nghị đổi ca trùng giờ học. | Khi được đề nghị đổi ca làm trùng lịch học, bạn chưa biết hai bên sẽ chốt giờ nào. | Nói rõ giờ học cần giữ và đề xuất giờ khác để hai bên chốt ca mới. | Kế hoạch đổi rồi thì nghỉ ba phút đã, chưa cần xếp lại ngay. | Đi vài bước rồi nghỉ, chưa cần tính tới lịch mới. |
| `decision-fatigue.13` | vừa học vừa làm | Khi mệt sau ca, bài còn nhiều phần. | Khi mệt sau ca làm, bạn phân vân chưa chọn được phần bài nào dù chưa cần quyết ngay. | Chọn phần bài gần hạn nộp nhất để làm trước, gác lại các phần chưa gấp. | Hoãn việc chọn lại năm phút, đi rửa mặt đã. | Nhắm mắt một phút, chưa cần chọn gì lúc này. |

Cả 12 câu bộ và 8 việc nhẹ đều `status: approved`, `approver: codex`, ngày 06 hoặc 08.12.2026, `digest` khớp chữ.

Kiểm bằng test hiện có, không thêm test mới:

- `tests/content/test_student_daily_situations.py`: **123 passed** (qua `collab-test-guard`). Gồm: đủ trường và nhãn; nhãn việc thường khớp `normal_action_tags.json`; hai ô việc nhẹ đúng thứ tự đóng băng và qua runtime; cổng mở khóa từ chối duyệt một phần bộ, ô việc nhẹ bị sửa chữ, nhãn sai; **thẻ nguyên vẹn** ở từng khung nền, từng giọng (trực tiếp, cà khịa) và cả hai ô việc nhẹ.
- Chạy chung với `test_student_money_family_situations.py` của #705: 298 passed (để cho thấy hai kho không đè nhau).
- Chưa đối chiếu bằng test: chữ của hai nhóm khác (tiền eo hẹp, áp lực gia đình) thuộc #705 và #708 phần còn lại, không nằm trong #1123.

## AC2: ảnh output thật

Cách làm, để không "suy từ registry":

1. `docs/reviews/2026-12-12-1123-student-groups-evidence/capture_real_daily.py` chạy **API thật** trong tiến trình (cùng `Settings` như `persona_sim.py`, SQLite tạm), cho người giả đi qua các ngày, bấm mood giống `persona_sim`, rồi gọi `GET /v1/daily-note`. Một ngày chỉ được lưu khi tiêu đề, cảnh và việc thường **do API trả về** trùng chữ bộ đã duyệt (cảnh có thể thêm câu dẫn của khung nền).
2. Thân JSON thật đó nằm ở `real-daily/`. Playwright cho **bản web build thật** nhận đúng thân đó (chỉ phát lại mạng), vào `/home` và `/note/today`, kiểm câu hiện đủ, không cắt chữ, không cuộn ngang, rồi chụp ảnh ở 360 và 390 px, mood "Rực" (việc thường) và "Đuối" (việc nhẹ). Spec: `apps/web/tests/e2e/student-groups-real-output-1123.spec.ts`.

| Tệp trong `real-daily/` | Bộ | Người giả (id tổng hợp, nhóm) | Ngày | Kiểu thẻ | Việc nhẹ trong thân API |
|---|---|---|---|---|---|
| `perfect-before-start.json` | perfect-before-start | P022, tìm việc | 17.11.2026 | `full_synthesis` | có |
| `defend-old-choice.json` | defend-old-choice | P771, tìm việc | 17.11.2026 | `full_synthesis` | có |
| `defend-old-choice.vibe.json` | defend-old-choice | P131, tìm việc | 03.12.2026 | `vibe_fallback` (chỉ ngày sinh) | có |
| `defend-old-choice.pt.json` | defend-old-choice | P476, vừa học vừa làm | 09.12.2026 | `full_synthesis` | có |
| `changed-plan.json` | changed-plan | P028, tìm việc | 09.12.2026 | `full_synthesis` | có |
| `changed-plan.pt.vibe.json` | changed-plan | P733, vừa học vừa làm | 05.12.2026 | `vibe_fallback` (chỉ ngày sinh) | có |
| `decision-fatigue.json` | decision-fatigue | P023, tìm việc | 11.12.2026 | `full_synthesis` | có |

Kết quả: `pnpm exec playwright test student-groups-real-output-1123 --project=mobile-chromium` qua `collab-test-guard`: **14 passed** (7 thẻ thật × Home và Note). 56 ảnh ở `screens/mobile-chromium/<tệp>-<home|note>-<360|390>-<normal|light>.jpg`. Spec ghi PNG; để repo công khai không phình (19 MB), ảnh được đổi sang JPEG chất lượng 70 bằng `sips` (5,5 MB) rồi xóa PNG. Mọi lời gọi API đều có mock, không lời gọi nào bị bỏ sót.

Luật của bằng chứng (sửa theo [#1148](https://github.com/honghanh153-creator/la-lanh/issues/1148)): bốn tệp **lõi** `perfect-before-start.json`, `defend-old-choice.json`, `changed-plan.json`, `decision-fatigue.json` là bắt buộc. Thiếu một tệp thì spec **đỏ** (không bỏ qua), nên một lượt chạy xanh luôn chứng minh đủ bốn bộ. Các tệp `.vibe`, `.pt`, `.pt.vibe` là **biến thể tùy chọn**: chỉ có ca khi tệp tồn tại, tên ca ghi `[optional variant]`, và không thay được ca lõi. Script chụp thoát khác 0 khi một bộ lõi không được phục vụ.

Chạy lại từ đầu, đã thử thật (#1148, 13.12.2026, thư mục tạm): lệnh capture đầu cho 3/4 bộ lõi rồi thoát 1 (thiếu `decision-fatigue`); lượt bổ sung `--issues decision-fatigue --prefer P023 --repeat 40` chụp được (P023, ngày 11) và thoát 0. Playwright với `LA_LANH_1123_CAPTURES` và `LA_LANH_1123_SHOTS` trỏ vào bộ mới: **8 passed** (4 bộ lõi × Home và Note, không có biến thể), 32 ảnh ghi ra thư mục mới; id ghi chú của cả bốn thân khác bộ đã commit, nên ảnh đó đến từ thân mới. Một lượt capture đơn không kèm `--prefer` (mặc định 400 ngày, 30 người giả) chỉ chụp được 1/4 bộ lõi sau 13 phút và thoát 1: đó là lý do lệnh có `--prefer`, `--repeat` và `--max-days 29`. Bộ đã commit không bị đổi.

Phủ nhóm: cả bốn bộ đều có ít nhất một thẻ thật. Người giả "vừa học vừa làm" mới bắt được thẻ thật cho `defend-old-choice` (đầy đủ) và `changed-plan` (chỉ loại chỉ-ngày-sinh). Cho nhóm này, thẻ thật của `perfect-before-start`, `decision-fatigue` và `changed-plan` đầy đủ **chưa bắt được** sau các lượt thử (vì sao hiếm: xem AC3). Bộ được chọn theo tình huống chứ không theo nhóm, nên chữ của một bộ giống nhau ở hai nhóm; ảnh của bộ nào do nhóm nào nhận chỉ đúng với bảng trên.

Điều đã thấy khi làm (không sửa trong PR này):

- **Thẻ chỉ có ngày sinh không hiện câu "cảnh" ở trang Note.** `ReadingContent.tsx:134` ẩn `manifestation` khi `mode = vibe_fallback`; Home thì hiện. Đây là thiết kế đã có, nên spec chỉ đòi cảnh hiện ở Home với loại thẻ này. 30% người giả chỉ có ngày sinh, nên với họ trang Note chỉ có tiêu đề, một câu ý nghĩa và việc nhỏ. Ghi lại để người duyệt biết, không coi là lỗi của kho câu.
- **Bộ không đi theo nhóm người đọc.** Người giả "tìm việc" cũng nhận bộ đổi ca và bộ mệt sau ca (và ngược lại). Bộ được chọn theo tình huống Daily của biểu đồ và ngày, đúng với ghi chú trong test ("nhóm biên tập mô tả chữ, không mô tả người đọc"). Điều này cũng quyết định AC3.
- Ảnh chụp cả trang (fullPage) vẽ thanh điều hướng dưới đè lên thẻ ở Home; đó là hiệu ứng của ảnh chụp cả trang với thanh cố định (spec "việc nhẹ" có sẵn cũng vậy), không phải lỗi bố cục.
- Không chạy axe trong spec này (spec axe của #1117 chưa vào nhánh chung lúc làm). Ảnh và kiểm tra bố cục chỉ phục vụ AC2; đọc màn hình bằng trình đọc, chưa kiểm.

## AC3: mỗi nhóm ít nhất 30 người giả tới được tính năng

Phép đếm bằng máy, không cần giám khảo: chạy `persona_sim` cho 111 người giả (53 + 58) ở mã và cờ nêu trên, đếm người có ngày API trả đúng tiêu đề của một trong bốn bộ. Tóm tắt: `reach-summary.json`.

| Nhóm | Người giả chạy | Người gặp ít nhất một bộ trong 29 ngày | Mốc | Kết luận |
|---|---|---|---|---|
| Đang tìm việc | 53 | **6** (defend-old-choice 3 ngày, changed-plan 2, decision-fatigue 1) | 30 | Chưa đủ bằng chứng |
| Vừa học vừa làm | 58 | **2** (defend-old-choice 1 ngày, changed-plan 1) | 30 | Chưa đủ bằng chứng |

Vì sao thấp: mỗi bộ chỉ được phát đúng một ngày trong mỗi 97 ngày của từng người (`BUNDLE_WINDOW_DAYS`), nên một lượt 29 ngày chỉ có vài người trúng ngày đó. Khoảng 34 đến 41 người trong mỗi nhóm có ít nhất một ngày được chọn đúng *tình huống* của bốn bộ, nhưng ngày đó không rơi vào ngày của bộ `.13`. Kế hoạch cấm tăng tỉ lệ bằng cách ép hiện lên màn hình, nên không ép bộ vào ngày của ai.

Hai ghi chú để người chạy lại không hiểu nhầm:

- **Kết quả này là một lần rút ngẫu nhiên.** Lịch bộ của mỗi người dựa trên mã chủ ngẫu nhiên của phiên khách, nên chạy lại cho số người trúng khác (cùng người P131 gặp bộ ở ngày 19 trong một lượt và ngày 1 trong lượt khác). Kết luận "dưới 30" có chắc cỡ cấp độ (khoảng 3 đến 11% người trúng, xa mốc 30 trên 53 hay 58 là 52 đến 57%), nhưng con số chính xác thì không lặp lại được.
- **Không đủ người trong bộ.** Bộ 1000 chỉ có 53 và 58 người cho hai nhóm; ngay cả khi mọi người đều gặp bộ thì mốc 30 cũng chỉ vừa đủ với nhóm đầu. Ước lượng sơ bộ: với tỉ lệ trúng khoảng 11%, cần khoảng 270 người giả hoặc cửa sổ dài hơn 29 ngày nhiều lần (phiên khách giả của `persona_sim` có vẻ hết hạn sau khoảng 30 ngày, chưa kiểm sâu). Cả hai đều là thay đổi bộ đo, chưa làm, thuộc quyết định của người giữ bộ đo (Codex / chủ dự án), không phải việc của PR này.

### Đầu vào còn thiếu để AC3 đạt

1. Một cách đo cho bộ đo 29 ngày hiện tại thật sự có tối thiểu 30 người mỗi nhóm gặp tính năng: cửa sổ dài hơn hoặc nhiều người giả hơn, **được ghi trước khi chấm** và áp dụng cho cả mốc nền lẫn lượt sau.
2. Lượt chạy phải qua R10, với SHA trước và sau, và chỉ chạy khi đầu vào đã đổi.

## AC4: so với mốc tuần 1

**Chưa đủ bằng chứng.** Lý do, theo thứ tự chặn:

1. **Chưa có mốc tuần 1.** [#692](https://github.com/honghanh153-creator/la-lanh/issues/692) (chấm 100 người giả sau #503 và #505, ghi riêng điểm bốn nhóm sinh viên) vẫn OPEN, chưa có báo cáo. Tổng kết tuần 1 (`docs/reviews/2026-11-28-tuan-1-tong-ket-698.md`) ghi rõ #692 đợi #689.
2. **Bộ chấm chưa ổn định.** [#689](https://github.com/honghanh153-creator/la-lanh/issues/689) vẫn OPEN. Lượt chấm lại gần nhất (`qa/personas/report-stability.md`, rubric `app-judge-v4-2026-11-21`) **chưa đạt** ở cả ba mốc: lệch tối đa 0,18 (mốc 0,15), 11% người lệch từ 2 điểm (mốc 10%), 2 người có cờ hại khác nhau. Kế hoạch yêu cầu so "cùng cách chấm"; cách chấm này chưa đủ chắc để kết luận mức tăng 0,2.
3. **Giám khảo "thấy được hiểu" là mô hình AI.** `personas-nightly.md` và `qa/personas/README.md` mô tả giám khảo là các Claude subagent chấm mù theo `judge-prompt.md`; không có đường chấm miễn phí chạy tại máy nào đã được duyệt cho điểm này. Theo giới hạn của việc này, không gọi hay dựng giám khảo mới, nên **không có điểm sau** nào được ghi ở đây.
4. **Không đủ mẫu** (AC3 ở trên).

Số duy nhất có sẵn là lượt nền cũ `baseline-1000-2026-11-14` (mã `3c74ccbd7a39`, 1000 người, rubric 14.11): "hiểu mình" trung bình **2,17** nhóm "Năm cuối, đang tìm việc" (53 người) và **2,18** nhóm "Vừa học vừa làm thêm" (58 người). **Đây không phải mốc #692** (trước #503, #505 và trước các bộ sinh viên; cách chấm cũ) và **không dùng để tính mức tăng**. Không so, không suy ra "đạt" hay "trượt".

Mốc của kế hoạch giữ nguyên: mỗi nhóm tăng "thấy được hiểu" ít nhất 0,2; ít hơn 30 người giả dùng tới thì ghi "chưa đủ bằng chứng".

### Kế hoạch chạy lại được (khi đủ điều kiện)

Điều kiện trước (đều là việc của người khác, chưa xong):

- #689 đạt ổn định, hoặc người giữ bộ đo ghi rõ chấp nhận cách chấm hiện tại.
- #692 chạy và ghi điểm bốn nhóm, SHA, phiên bản rubric.
- Có quyết định về cửa sổ ngày / số người để mỗi nhóm đủ 30 người gặp tính năng (AC3 ở trên).

Lệnh (đều qua `collab-test-guard`, ở worktree riêng):

```bash
# 1. Đếm người giả gặp tính năng, không cần giám khảo
uv run --directory apps/api python -m scripts.persona_sim --out <thư mục> --workers 4 \
  --personas ../../qa/personas/personas-1000.json \
  --only <id final_year_job_hunt> <id part_time_job>
# 2. Chụp output thật mới cho ảnh 360/390 (từ thư mục gốc của worktree). Hai lần chạy dùng chung
#    một thư mục tạm; `--fresh` bỏ qua capture cũ và từ chối thư mục không rỗng; script thoát
#    khác 0 nếu một bộ lõi không được phục vụ. Lệnh uv chạy ở apps/api nên tệp script phải theo
#    đường dẫn tuyệt đối ("$PWD/..."), không phải đường dẫn tương đối từ thư mục gốc.
OUT=$(mktemp -d)
CAP="$PWD/docs/reviews/2026-12-12-1123-student-groups-evidence/capture_real_daily.py"
# Phiên khách chỉ sống khoảng 29 ngày nên `--max-days 29` (mặc định 400 chỉ tốn thời gian). Mã chủ
# khách ngẫu nhiên nên mỗi lượt cho lịch bộ khác nhau: `--prefer` thử trước các người giả đã từng
# được phục vụ bộ (id trong bảng trên), `--repeat` cho mỗi người một số lượt khách mới.
uv run --directory apps/api python "$CAP" --fresh --out "$OUT/real-daily" \
  --max-days 29 --prefer P022 P771 P028 P023 --repeat 6
# Nếu lệnh trên thoát 1 và nêu bộ lõi còn thiếu (bộ hiếm như decision-fatigue có thể cần nhiều lượt
# hơn), chạy thêm cho đúng bộ đó vào CÙNG thư mục, không có --fresh (chỉ chụp phần còn thiếu, giữ
# những tệp mới vừa chụp), với `--repeat` lớn hơn, ví dụ:
#   uv run --directory apps/api python "$CAP" --out "$OUT/real-daily" --max-days 29 \
#     --issues decision-fatigue --prefer P023 --repeat 40
# Lệnh đầu thoát 1 sau khi chụp 3/4 bộ; lần chạy bổ sung thành công không đổi được mã thoát đó,
# và chạy lại lệnh đầu với `--fresh` sẽ bị từ chối vì thư mục đã có tệp. Nên điều kiện hoàn tất là
# một lần chạy cuối cho cả bốn bộ, KHÔNG có `--fresh`, vào cùng thư mục, phải thoát 0. Script đọc
# lại bộ đã có và bỏ qua, chỉ chụp bộ còn thiếu (capture_real_daily.py dòng 102-105; thoát 1 chỉ khi
# còn bộ lõi chưa có, dòng 204-205):
#   uv run --directory apps/api python "$CAP" --out "$OUT/real-daily" --max-days 29
# Đã chạy thử (12.2026) trên bản chép của bốn bộ đã commit: thoát 0, tệp không đổi; `--fresh` trên
# cùng thư mục thoát 1 ("is not empty"). Nhánh "thiếu một bộ rồi chụp bổ sung" chưa chạy thử được
# (lần thử gặp lỗi 503 từ dịch vụ cục bộ), chỉ dựa trên đọc mã.
# Chỉ chuyển sang bước Playwright khi lần chạy cuối không có --fresh đó đã thoát 0 (không đòi lệnh
# đầu thoát 0 nếu đã chụp bổ sung), hoặc khi đã tự kiểm đủ bốn tệp perfect-before-start.json,
# defend-old-choice.json, changed-plan.json, decision-fatigue.json trong "$OUT/real-daily".
# Playwright chỉ đọc thư mục trong biến môi trường; nếu không đặt, nó đọc bộ đã commit (không phải bộ mới)
LA_LANH_1123_CAPTURES="$OUT/real-daily" LA_LANH_1123_SHOTS="$OUT/screens" \
  node scripts/collab-test-guard.mjs -- pnpm --filter @la-lanh/web exec playwright test student-groups-real-output-1123 --project=mobile-chromium
# Ảnh mới nằm ở "$OUT/screens/mobile-chromium/". Muốn thay bằng chứng đã commit: chép cả
# "$OUT/real-daily" và ảnh đã đổi sang JPEG vào thư mục bằng chứng, rồi sửa bảng ở trên cho khớp.
# Biến thể tùy chọn (chỉ khi cần): chạy lại script không có --fresh, thêm
# --suffix .pt --only-segment part_time_job --issues <bộ> với cùng --out (tạo `<bộ>.pt.json`
# và `<bộ>.pt.vibe.json`). `<bộ>.vibe.json` do lượt lõi tự ghi khi gặp thẻ chỉ-ngày-sinh. Một bộ
# không được phục vụ ở biến thể chỉ được báo, không làm lệnh thất bại.
# 3. Chấm: theo qa/personas/judge-prompt.md mục A với rubric đã chốt ở #689/#692, rồi
#    pnpm personas:merge-scores / pnpm personas:report; ghi SHA, cờ, mẫu, so với số #692.
```

Số liệu cần ghi lại: SHA trước và sau, cờ, số người mỗi nhóm thật sự gặp bộ, điểm "thấy được hiểu" trước và sau theo nhóm, cùng bộ người giả, cùng ngày bắt đầu.

## Bảo mật và riêng tư

- Người giả hoàn toàn hư cấu (`personas-1000.json`); không dùng dữ liệu người thật hay của chủ dự án; không bí mật, token, khóa; không chạm production, nhà cung cấp, mạng ngoài, máy chủ hay CSDL thật.
- Các tệp bằng chứng chứa thân `GET /v1/daily-note` giả: có id ghi chú và ngày; đã kiểm không chứa ngày, giờ, nơi sinh hay tên của người giả. Không có lộ dữ liệu giữa người dùng.
- Không thêm trường dữ liệu, không đổi lưu trữ, nhật ký, chia sẻ hay SDK; nên không đổi App Privacy, Data Safety hay chính sách quyền riêng tư. Không đọc lại luật Việt Nam vì không đổi dữ liệu cá nhân.
- Không thêm phụ thuộc. Không đổi luật, ngưỡng, mốc nền, registry, chữ, hợp đồng API.

## Giới hạn

- Điểm của người giả là mô phỏng: giúp tìm lỗi và so hai bản với nhau, **không chứng minh** người thật cảm thấy được hiểu, mở, quay lại hay đọc thấy chuyện của mình. "Người thật được phục vụ đúng" vẫn là chưa xác nhận cho tới khi có người dùng thật.
- Ảnh là bản web build với mạng phát lại thân API thật; không phải thiết bị thật, không có trình đọc màn hình.
- Một lượt đếm AC3, mã chủ ngẫu nhiên, nên số chính xác không lặp lại.
- Không có người thật đánh giá, và không có phân tích riêng theo độ chính xác dữ liệu sinh (chỉ ngày sinh / giờ khoảng / chính xác) cho hai nhóm này.

## Trạng thái AC và DoD

| Mục | Trạng thái |
|---|---|
| #1123 AC1 | Xong |
| #1123 AC2 | Xong cho 4/4 bộ (14 ca); thẻ thật của người giả "vừa học vừa làm" mới có cho `defend-old-choice` và `changed-plan` (chỉ ngày sinh) |
| #1123 AC3 | Chưa đủ bằng chứng: 6/53 và 2/58 |
| #1123 AC4 | Chưa đủ bằng chứng: không có mốc #692, bộ chấm chưa ổn định, không đủ mẫu |
| #1123 DoD "một báo cáo chung liên kết #708 và child này, có artifacts và limitations" | Có (báo cáo này). Phần #708 cho hai nhóm tiền eo hẹp và áp lực gia đình chưa làm ở đây |
| #1123 DoD "không thêm AI judge/provider, không bật production" | Giữ nguyên |
| #708 AC1 (bốn nhóm tăng ≥0,2) | Chưa làm cho hai nhóm này; hai nhóm còn lại chưa thuộc phạm vi |
| #708 AC2 (≥30 người giả mỗi nhóm) | Chưa đạt cho hai nhóm này |
| #704 AC1–AC4 | Phần đã merge giữ nguyên; phần còn lại theo bảng trên |

## Danh sách tệp

- `docs/reviews/2026-12-12-1123-student-groups-evidence.md` (báo cáo này)
- `docs/reviews/2026-12-12-1123-student-groups-evidence/capture_real_daily.py`
- `docs/reviews/2026-12-12-1123-student-groups-evidence/real-daily/*.json` (7 thân API thật)
- `docs/reviews/2026-12-12-1123-student-groups-evidence/reach-summary.json`
- `docs/reviews/2026-12-12-1123-student-groups-evidence/screens/mobile-chromium/*.jpg` (56 ảnh)
- `apps/web/tests/e2e/student-groups-real-output-1123.spec.ts`
