# Gói trước khi bật chip "Mình đang…" (#1122, cha #706)

Ngày đọc: 12.12.2026. Người viết: Claude (line C, kế hoạch 7 tuần). Dữ liệu trong gói là dữ liệu giả. Gói này **không bật gì**: cờ `SITUATION_CHIP_ON` vẫn `false`, chip chưa nằm trong bản phát hành nào (`origin/main` `8d682aab` không có thư mục `home/situation`).

**Cập nhật 15.12.2026 (#707).** Gói này viết khi chip chỉ nằm trong RAM của trang. Từ #707 (owner "ab2", 18.11), khi cờ bật chip còn được nhớ trên máy giữa các lần mở (một khóa `localStorage` chỉ giữ mã lựa chọn, gắn phiên, xóa qua đường xóa chung). Mọi câu "chip không lưu gì, lưu 0, không có gì để dọn" bên dưới đúng cho thời điểm 12–13.12 và **không còn đúng cho bản có #707**; mô tả hiện hành nằm ở mục "Situation chip delta" của `docs/legal/store-privacy-data-map.md` và ở **mục 8 của gói này (ghim hiện hành, 15.12 tối, line A)**. Hai bằng chứng e2e ở mục 2 đã được #1205 sửa kỳ vọng và chạy lại (8 passed); máy kiểm đầy đủ #690 đã chạy với chip bật (mục 8.3). Bản nháp câu privacy mới: `docs/content/2026-12-15-situation-chip-device-memory-privacy-draft.md`.

Đầu vào tái dùng, không viết lại: PR #1080 (chip, cờ tắt), PR #1085 (bằng chứng trình duyệt 360/390, ảnh ở `docs/reviews/2026-12-06-situation-chip-706/`), việc #1084 (nợ tài liệu, đã xử lý ở #1085).

## 0. Phần nào đã có bằng chứng, phần nào chờ owner

| Phần | Trạng thái |
|---|---|
| Chip không rời máy (request, header, log, URL, storage, Cache, IndexedDB, báo lỗi) khi cờ bật cục bộ | **Có bằng chứng hiện hành** (mục 2 cho 12.12; mục 8.3 cho bản có #1205: máy kiểm đầy đủ #690 xanh với chip bật) |
| 360/390 px, 44 px, focus, bàn phím; 320 px với chữ 200% | **Có bằng chứng hiện hành** (mục 2) |
| Chữ 6 nhãn và 24 câu chuyện | Codex đã duyệt trong registry (mục 4); không phải chữ privacy |
| Chữ thông báo/privacy đi kèm chip | **Chưa được duyệt.** Có bản nháp đề xuất ở mục 4.2, trạng thái pending, chờ owner theo R2 |
| Lệnh bật và thứ tự bật | **Chờ owner theo R2** (mục 5) |
| Mỗi lựa chọn nhận chữ nào (4 lựa chọn đang có) | **Có bằng chứng** bằng test trên chip thật (mục 3.1) |
| Lựa chọn "Đang đi học" | Không có trong code; **chưa có nội dung đã duyệt**. Đã có bản nháp pending riêng ở `docs/content/` (mục 3.2); chưa dùng |
| Dòng chip trong data map | **Đã thêm** (mục 6) |

**Trạng thái AC1–AC4 sau khi gộp `collab/integration` `0cd6ce702713` (13.12.2026, line C).** Phép gộp mang theo #1158 (SessionBoundary giữ nội dung riêng tư ẩn), #1153/#1165/#1168 (ghi chú tuần) và #1169 (7 bộ Daily người làm ca vào `copy_registry.json` ở trạng thái pending). So với head `75e441a040c0`, delta chạm `NoteDetailPage.tsx` và test/bản nháp người làm ca; **không chạm** code chip (`home/situation/*`), spec e2e của chip, data map hay mục chip trong registry. Các test dưới đây đã chạy lại sau khi gộp.

| AC | Trạng thái ở head này |
|---|---|
| AC1 (chip không rời máy; 360/390, 44 px, focus) | **Xong, có bằng chứng.** Chạy lại sau khi gộp (13.12): `situation/` + `HomePage.situation.test.tsx` 4 file, 19 passed; `situation-chip-width.spec.ts` 8 passed (desktop và mobile); không thấy ca flake `:214` (#1149); #1158 không làm đổi kết quả |
| AC2 (nguồn "Đang đi học") | **Chưa xong, đúng thiết kế.** Codex **chưa quyết** bản nháp: nó **chưa từng được nộp** vào batch chữ. Nó **vẫn chưa được nhập vào `copy_registry.json`**. Ở head này registry đã có 7 bộ Daily người làm ca (#1169, pending) nhưng không có `web.chip.situation.in_school` hay `daily.bundle.perfect-before-start.14` / `daily.bundle.too-many-open-loops.14` của bản nháp (bộ người làm ca dùng `too-many-open-loops` đến số 13 nên số 14 của bản nháp vẫn trống; `test_situation_chip_study_draft.py` xanh: không trùng id hay chữ). "Chưa nộp" nghĩa là chưa duyệt, không phải được duyệt. Bước tiếp theo đúng, **không thuộc PR này**: một PR registry riêng, tuần tự, nhập 7 mục pending dưới claim riêng (kiểm lại số thứ tự id lúc nhập); rồi Codex duyệt; rồi một PR thêm lựa chọn vào code. Phần "mỗi lựa chọn nhận chữ nào" của 4 lựa chọn hiện có: xong, có test |
| AC3 (thông báo/privacy, lệnh bật) | **Chờ owner (R2 loại 2 và 3).** Hai câu ở mục 4.2 vẫn pending; không có biên nhận owner; cờ `SITUATION_CHIP_ON` vẫn `false` |
| AC4 (ghim, data map, quay lại) | **Xong cho gói**, đối chiếu lại ở head này: mục data map vẫn khớp code (chọn chỉ trong state của trang; không storage, mạng, log, analytics). Còn thiếu bằng chứng native (MASVS/MASTG) trước khi bật trên app native |

DoD của #1122: chứng cứ và phần chờ owner đã tách ở bảng trên; việc này không được đóng bằng đổi cờ.

## 1. Ghim code, chữ, cờ (AC4)

| Mục | Giá trị |
|---|---|
| Base khi viết gói | `collab/integration` `36076236826cd855ae30ae64c4968bdb9f1394c4` |
| Code chip | `apps/web/src/features/home/situation/` (đổi lần cuối bởi #1080 `f25ccde2a6b5cecdd2a7963f58f232198a82c7de`; test `8a697eb5`); gắn vào Home ở `HomePage.tsx:509` |
| Cờ | `SITUATION_CHIP_ON = false` trong `situation/flag.ts`. Là hằng số lúc build, không có cờ chạy lúc dùng, không có biến môi trường, không có cấu hình từ máy chủ. Test `situations.test.ts` giữ `false` |
| API / DB | Không đổi, không endpoint, không migration, không bảng |
| Chữ | 30 mục registry (6 nhãn `web.chip.situation.*` + 8 chuyện × headline/scene/action), tất cả `approved`, người duyệt `codex`, ngày 2026-12-08. Chuỗi digest ghép (sha256 của 30 digest theo thứ tự bảng dưới, cắt 16 ký tự): `36e590829ca32b7a` |

Digest (12 ký tự đầu) của 6 nhãn: legend `a79db990510b`, job_search `41afca735d4b`, study_and_work `f389bf67cd02`, money_tight `3b80b48138d1`, family_pressure `defd57c48fa0`, clear `7d977bec7677`. 24 câu chuyện ghi digest từng dòng trong `apps/api/app/domains/content/copy_registry.json` (id `daily.bundle.<nhóm>.<số>.{headline,scene,action}`); `situations.test.ts` giữ câu trong code bằng câu trong registry.

**Cách quay lại.** *(Đoạn này đúng cho bản 12–13.12, khi chip chưa lưu gì. Từ #1205 chip nhớ một mã trên máy: cách quay lại hiện hành ở mục 8.5.)* Chip không lưu gì nên không có dữ liệu cần dọn. Trước khi bật: không có gì để quay lại. Sau khi owner cho bật (một PR đổi `flag.ts` thành `true`, rồi một lần phát hành web): quay lại = PR đảo cờ về `false` rồi phát hành lại, hoặc đưa lại bản phát hành trước trong `docs/operations/lich-su-phat-hanh.md` (bản weekly 04.12 `8d682aabd435` không có chip). Người dùng đang mở trang thấy chip tới khi tải lại; chọn của họ chỉ nằm trong RAM của trang nên mất khi tải lại. Không có tài khoản, bảng hay file nào cần xoá. Quay lại cũng là một lần phát hành, nên cần owner theo R2 loại 2.

## 2. AC1: đối chiếu head hiện tại với biên nhận #1080/#1085

### 2.1 Delta thật

| Đường | Thay đổi từ biên nhận tới `36076236` |
|---|---|
| `apps/web/src/features/home/situation/*` (code chip) | Không đổi sau `f25ccde2`; chỉ `situations.test.ts` đổi ở `8a697eb5` (nhãn được `pending` hoặc `approved` đúng câu) |
| `HomePage.tsx` | Không đổi từ `bd0815e6` (`git log bd0815e6..HEAD` chỉ thấy test: `HomePage.test.tsx`, `NoteDetailPage.test.tsx`) |
| `situation-chip-width.spec.ts`, `playwright.config.ts`, `vite.config.ts` | Không đổi từ `bd0815e6` |
| `copy_registry.json` | Có nhiều lô chữ mới và nhiều lần trả về `pending` (`eda7ae47`, `496e9159`…). 30 mục của chip không bị đổi: ở `#1080` là `pending`, từ 2026-12-08 là `approved` bởi Codex, digest ở mục 1 |
| `web/src` tổng | 3 file test đổi, 0 file chạy lúc dùng (`git diff --stat bd0815e6 HEAD -- apps/web/src`) |

Kết luận: code chạy lúc dùng của chip không có delta so với bằng chứng #1080/#1085. Không chạy lại máy kiểm đầy đủ #690 (`scripts/leak-canary.mjs`) ở thời điểm đó: hành trình của nó không đi qua chip vì cờ tắt trong bản build thật. *(Đã đổi 15.12 tối: máy kiểm có bước chip tùy chọn và đã chạy với chip bật, xem mục 8.3.)*

### 2.2 Chỗ hở thật và cách lấp

Bằng chứng #1085 chỉ đo: số request, URL, tiêu đề, localStorage, sessionStorage, cookie, history. Chưa đo (mục "còn thiếu" của bàn giao #1080 và AC1 của #1122): nội dung request/header, Cache API, IndexedDB, service worker, `window.name`, `history.state`, `referrer`, console và lỗi trang, và chưa có ca đối chứng âm cho bộ đo. Chưa có ca 320 px với chữ 200% (US-03 AC30).

Đã thêm hai ca vào `apps/web/tests/e2e/situation-chip-width.spec.ts` (chỉ chip, dùng chung bản build tạm bật cờ của #1085):

1. "no chip value reaches a request, header, log, error, URL, storage, Cache or IndexedDB; a planted mark is caught": chạy trên một origin an toàn giả (`http://localhost:4599`, chỉ phục vụ qua `page.route`, không mở cổng) để Cache API và service worker tồn tại để đọc. Chọn lần lượt 4 chip, bỏ chọn, tải lại. Tìm 16 dấu (4 nhãn, 4 mã, 8 tiêu đề chuyện), mỗi dấu cả có dấu, không dấu, mã hoá URL, chữ thường. Đối chứng âm: ghi một dấu vào sessionStorage thì bộ đo phải báo đúng `sessionStorage`; dấu trong query và trong log cũng phải bị bắt.
2. "at 320px with text at 200%": 5 nút, không cuộn ngang, không bị cắt, không bị che, cao ≥ 44 px (mỗi nút cuộn vào giữa màn trước khi đo, vì thẻ cao hơn màn).

Đỏ→xanh: cấy tạm một ghi vào Cache API trong `SituationChip.tsx` (đã hoàn tác, `git status` chỉ còn file spec) thì ca 1 đỏ ở cả hai project (`surfaces holding a chip value`); gỡ ra thì xanh.

### 2.3 Kết quả

Lệnh (qua `collab-test-guard`, trong `apps/web`): `pnpm exec playwright test tests/e2e/situation-chip-width.spec.ts` → **8 passed (53,4 s)**: 4 ca của #1085 (không đổi) + 2 ca mới, trên cả `desktop-chromium` và `mobile-chromium`. Ảnh 360/390 do ca cũ chụp lại giống từng byte ảnh đã commit (`git status` không đổi PNG), nên không thêm ảnh mới. `tsc -b` và `eslint --max-warnings 0` sạch cho spec.

Giới hạn thật của bằng chứng:

- Config Playwright đặt `serviceWorkers: "block"`, nên "không có service worker" chỉ chứng minh trong bài đo. App hiện không đăng ký service worker nào ở bản web (không kiểm riêng ở gói này; gói không tuyên bố hơn mức đó).
- Bài đo dùng build tạm bật cờ, chưa phải build native Capacitor. Bề mặt native (lưu trữ, sao lưu, ảnh chụp màn hình app switcher) chưa kiểm cho chip; theo MASVS/MASTG phải kiểm riêng trước khi bật trên app native. Chip không ghi gì xuống máy nên rủi ro thấp, nhưng chưa có biên nhận.
- Danh sách dấu trong spec được chép tay từ `situations.ts` (tsconfig của spec không import được `src`). Đổi chữ chip mà không đổi spec sẽ làm bộ đo hụt dấu; test `situations.test.ts` không bắt được. Việc còn lại: một test khớp hai danh sách (không làm ở đây vì cần đổi cấu hình tsconfig).
- Share: chip không có chỗ vào ảnh note, link chia sẻ hay bảng chia sẻ (không có `share` trong module, test quét mã nguồn #1080 chặn), và ca 1 kiểm title, URL, storage. Bộ đo #690 đầy đủ cho ảnh/tên file chưa chạy với chip bật (xem 2.1).

## 3. AC2: nguồn của "Đang đi học" và các hoàn cảnh đã định

Bốn hoàn cảnh đang có trong code, khớp 4 nhóm của kế hoạch 7 tuần (dòng "Nội dung sinh viên": đang tìm việc, tiền eo hẹp, áp lực gia đình, vừa học vừa làm):

| Lựa chọn | Mã | Nguồn nội dung | Bộ chọn lúc chạy | Chuyện |
|---|---|---|---|---|
| Đang tìm việc | `job_search` | #704 | `SITUATION_STORIES.job_search` trong `situations.ts` | `daily.bundle.perfect-before-start.13`, `daily.bundle.defend-old-choice.13` |
| Vừa học vừa làm | `study_and_work` | #704 | `SITUATION_STORIES.study_and_work` | `changed-plan.13`, `decision-fatigue.13` |
| Tiền đang eo hẹp | `money_tight` | #705 | `SITUATION_STORIES.money_tight` | `comparison-loop.13`, `group-pressure.13` |
| Áp lực từ gia đình | `family_pressure` | #705 | `SITUATION_STORIES.family_pressure` | `capacity-before-agreement.13`, `.14` |

Bộ chọn: `storyFor(situation, dayNumberOf(note.note_date))`, thuần, cùng ngày cùng chuyện, không lưu, không gọi API. Danh sách chuyện cố định trong code, câu chữ khớp registry (test).

### 3.1 Bằng chứng: mỗi lựa chọn nhận chữ nào (đã lần theo chip thật)

Test mới `apps/web/src/features/home/situation/situationContent.test.tsx` dựng chip thật (`SituationChip`), bấm từng lựa chọn, đọc ba câu trang hiện ra (tiêu đề, cảnh, việc làm) và so với bảng viết tay trong test (không lấy từ code đang test) và với chữ trong `copy_registry.json`. Kiểm:

- đúng 4 lựa chọn, đúng nhãn, đúng thứ tự;
- mỗi lựa chọn, ở hai ngày liên tiếp, ra đúng hai chuyện của nó, từng câu khớp registry, cùng ngày ra cùng chuyện, hai ngày ra hai chuyện khác nhau;
- không chuyện nào dùng chung cho hai lựa chọn;
- không lựa chọn nào hiện chữ "đi học", không có lựa chọn nào mang mã `in_school`/`student`, registry chưa có `web.chip.situation.in_school`.

Đối chứng âm (đỏ rồi hoàn tác): đổi tiêu đề một chuyện của "Tiền đang eo hẹp" sang chữ chuyện gia đình thì ca của lựa chọn đó đỏ; thêm lựa chọn "Đang đi học" vào danh sách thì hai ca (danh sách nhãn, ca "không có Đang đi học") đỏ.

### 3.2 "Đang đi học": nội dung thiếu thật, đã có bản nháp riêng

Kế hoạch 7 tuần và #704/#705 không có nhóm này (#704 chỉ nói tìm việc và vừa học vừa làm). Cụm "đang đi học" xuất hiện trong dữ liệu người giả (`qa/personas/*`), trong mô tả cha #706, và trong một câu đã duyệt của tính năng khác: `opener.v1.context.student.label` ("Mình đang đi học", Codex duyệt 10.12). Câu đó thuộc tính năng mở lời khi chưa có người để hỏi, không phải kho chuyện của chip, nên không dùng lại. Không có chuyện nào để chip hiện cho nhóm này, nên không có lựa chọn trong code và gói **không thêm** lựa chọn, không suy ra hoàn cảnh người dùng.

Để việc không treo, đã thêm bản nháp **pending** ở `docs/content/2026-12-12-situation-chip-study-draft.md` (+ `.json`): 1 nhãn đề xuất ("Đang đi học", mã `in_school`) và 2 chuyện (bài dồn trước tuần thi; bản nháp bài nhóm gần hạn). Chưa vào `copy_registry.json` (#1145 và #1169 đã gộp; nhập bằng một PR registry riêng, tuần tự, vì kho chữ dùng chung do PR khác giữ từng lượt), chưa nộp vào batch chữ, chưa vào code, không hiện cho ai. Test `apps/api/tests/content/test_situation_chip_study_draft.py` cùng kiểu #1133/#1134: field gate của Daily, không đoán trường/điểm/tiền/gia đình, không câu của privacy/crisis/safety, không trùng chữ hay id trong registry, ghép vào registry vẫn hợp lệ, chưa nối vào tag hay bộ chọn nào, bảng md khớp json. Còn lại: nhập kho (pending) bằng PR registry riêng, Codex duyệt chữ (R15), rồi một PR thêm lựa chọn vào code và chạy lại bằng chứng 360/390 (test mới ở 3.1 phải được đổi cùng PR đó, vì nó đang giữ "4 lựa chọn").

Một điểm nội dung cần người phụ trách nội dung xác nhận (không tự sửa ở đây): #705 AC2 đòi chuyện về nhà có "dòng lối lui"; chip chỉ hiện `scene` và `action` của hai chuyện gia đình, không hiện dòng lối lui nào (chưa kiểm xem kho có sẵn dòng đó cho 2 bundle này). Phần #705 còn lại do #1123 theo dõi.

Ranh giới với US-03: Context Dial và lens (US-03 AC22, AC23) là cơ chế khác, lens đi qua POST riêng và ảnh hưởng ghi chú chính. Chip #706 không đổi ghi chú, không gửi gì, nên AC22 (chart facts bất biến) thoả vì chip không chạm bản đọc; AC23 thoả chặt hơn (không POST, không revision). AC30 (≥44 px, reflow, focus) có bằng chứng ở mục 2.

## 4. AC3: chữ thông báo, privacy và biên nhận owner

| Chữ | Có trong repo? | Biên nhận owner | Ghi chú |
|---|---|---|---|
| 6 nhãn chip + 24 câu chuyện (loại `reading`) | Có, `approved` bởi `codex`, 2026-12-08 | Không cần theo R2 (chữ đọc, không privacy/consent/crisis); Codex duyệt theo luật hiện hành | Giữ R15 (tiếng Việt đời thường) do Codex chấm |
| Câu thông báo cho người dùng ở chỗ chip ("chọn này chỉ ở trên máy, tắt trang là mất…") | **Không có.** Không có mục `privacy.*` nào cho chip; chip không có dòng thông báo trong UI | **Không có biên nhận** | Chờ owner theo R2 loại 3: duyệt, sửa hoặc bỏ. Bản nháp pending ở 4.2, không phải chữ đã duyệt |
| Câu trong trang `/privacy` về chip | **Không có** (chỉ có bản nháp 4.2) | **Không có biên nhận** | Chờ owner theo R2 loại 3 |
| Lệnh bật cờ | Không có | **Không có biên nhận** | Chờ owner theo R2 (phát hành là loại 2) |

Vì thiếu hai biên nhận trên, **cờ tiếp tục `false`**. Gói không thêm endpoint, không thêm thu dữ liệu, không đưa chip lên server.

### 4.2 Bản nháp chờ owner (pending, không phải chữ đã duyệt)

Hai câu dưới đây chỉ là đề xuất để owner sửa, duyệt hoặc bỏ (R2 loại 3). Chưa nằm trong code, registry hay app; không ai được dùng trước khi owner ghi duyệt. Viết theo R15 (đời thường, ngắn, không giải thích kỹ thuật):

- **Thông báo ngay dưới chip (pending):** "Lựa chọn này chỉ nằm trên máy bạn khi trang đang mở. Lá không lưu và không gửi đi đâu."
- **Câu trong trang `/privacy` (pending):** "Mục Mình đang… chỉ để chọn một câu chuyện gần với bạn hơn. Lựa chọn của bạn ở lại trên máy lúc trang đang mở, không được lưu và không gửi tới Lá hay bên nào khác. Đóng hoặc tải lại trang là mất."

Biên nhận còn thiếu, đúng tên: **một bản ghi duyệt của owner (người duyệt `owner`, trạng thái `approved`, ngày, digest đúng từng câu) cho hai câu trên hoặc bản owner sửa, loại `privacy` trong registry; cộng một lệnh bật của owner** (một PR đổi `flag.ts`, phát hành theo R2 loại 2). Nếu owner quyết không cần thông báo cho chip chỉ-trên-máy, cần ghi quyết định đó bằng chữ của owner; gói không tự suy ra.

Có cần câu thông báo không là chuyện của owner. Căn cứ để owner quyết (nghiên cứu, không phải đánh giá pháp lý): hoàn cảnh như tiền và gia đình có thể thuộc nhóm đời sống riêng tư (Nghị định 356/2025/NĐ-CP Điều 4(1)(c), văn bản không nêu rõ các hoàn cảnh này); chip xử lý trên máy, không thu về, nhưng "xử lý" theo Luật 91/2025/QH15 Điều 2(6) gồm cả xử lý chỉ trên máy.

## 5. Thứ tự bật (để owner quyết, không thực hiện ở đây)

1. Owner viết hoặc duyệt câu thông báo (và câu `/privacy` nếu chọn có), ghi vào registry loại `privacy`, `approved`, người duyệt `owner`.
2. Một PR nhỏ: thêm câu vào UI chip và vào trang `/privacy`, đổi test giữ `false` (`situations.test.ts`, `HomePage.situation.test.tsx`) thành điều kiện mới, kèm bằng chứng mục 2 chạy lại ở head đó.
3. Đối soát lại mục 6 ở head đó.
4. Một PR đổi `flag.ts` thành `true`; bản phát hành do owner chốt (R2 loại 2, R12). Không có việc nào trong chuỗi này được làm bằng cách chỉ đổi cờ.
5. Sau phát hành: chạy bằng chứng 360/390 ở bản thật, ghi vào `lich-su-phat-hanh.md`.

## 6. AC4: đối soát privacy, cửa hàng, data map (không trùng #1084)

Kiểm kê dữ liệu của chip *(bản 12–13.12; từ #1205 "lưu" là một mã đóng trên máy, kiểm kê hiện hành ở mục 8.2)*: thu thập 0, suy ra 0, gửi 0, lưu 0 (chỉ state của component, mất khi tải lại), cache 0, log 0, chia sẻ 0, xuất 0, SDK bên thứ ba 0. Giá trị chọn (một trong 4 hoàn cảnh) không bao giờ rời trang. Không dùng dữ liệu sinh, tâm trạng hay mã định danh.

Nguồn đã mở trong lần này (12.12.2026):

- [Apple, App Privacy details](https://developer.apple.com/app-store/app-privacy-details/): "Collect" là chuyển dữ liệu ra khỏi máy; dữ liệu chỉ xử lý trên máy thì không "collected" và không cần khai. Trang này không ghi ngày cập nhật. Nếu sau này chip gửi gì đi thì phải xét lại.
- [Google Play, Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en): dữ liệu chỉ xử lý trên máy và không gửi ra ngoài thì ngoài phạm vi khai; nhật ký thay đổi của trang ghi cập nhật 5.12.2023.
- Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP: **không đọc lại hôm nay**. Dùng kết quả đọc ở `docs/legal/store-privacy-data-map.md`, mục "Official-source check for the reload read (#674 part 2)" (ngày 2026-12-05). Chip không thêm mục đích, thu thập hay người nhận. Điều chưa quyết, giữ nguyên: một số hoàn cảnh có thể là thông tin đời sống riêng tư theo Điều 4(1)(c) của Nghị định; cần owner quyết có thông báo hay không (mục 4).

Đối soát:

| Nguồn | Nói gì về chip | Việc |
|---|---|---|
| `docs/legal/store-privacy-data-map.md` | Đã thêm mục cuối "Situation chip delta — #706/#1122": từng trường (lựa chọn, chuyện hiện ra, ngày ghi chú), nơi tồn tại (RAM của trang), mục đích, lưu giữ, xoá, cái gì không bao giờ rời máy, và test/đo nào chứng minh từng ý; nêu rõ khoảng trống (native, thông báo chưa duyệt) | Đã làm ở PR này. Mục cũ không đổi |
| Apple App Privacy / Google Data Safety | Không thêm dữ liệu khai báo | Không đổi; xét lại nếu chip gửi hay lưu gì |
| Trang `/privacy` trong app | Không nhắc chip | Chờ owner theo R2 (mục 4) |
| Chính sách quyền riêng tư (docs/legal) | Không nhắc chip | Cùng việc trên |
| `docs/operations/leak-canary-runbook.md` | *(12.12: không có hàng cho chip.)* Từ 15.12 tối có đoạn "Chip Mình đang…" và bước chip tùy chọn trong hành trình | Mục 8.3 |
| US-03 | AC22, AC23, AC30 xem mục 3 | Không đổi |

## 7. Việc còn lại và chủ sở hữu

| Việc | Chủ | Ghi chú |
|---|---|---|
| Câu thông báo và câu `/privacy` cho chip | Owner (R2 loại 3) | Chờ owner theo R2 |
| Lệnh bật và phát hành | Owner (R2 loại 2) | Chờ owner theo R2 |
| Có thêm lựa chọn "Đang đi học" hay không | Người thực hiện chuẩn bị (bản nháp, nhập kho pending bằng PR registry riêng); Codex duyệt chữ thường (R15). Không phải việc của owner (R2, decision-checklist Q4); owner chỉ duyệt chữ nhạy cảm (thông báo/privacy) và lệnh bật/phát hành | Bản nháp pending ở mục 3.2; chưa duyệt, chưa vào code |
| Xác nhận "dòng lối lui" cho 2 chuyện gia đình (#705 AC2) | Người phụ trách nội dung / #1123 | Chưa kiểm |
| Test khớp danh sách dấu trong spec với `situations.ts` | Một PR riêng | Cần chỉnh tsconfig |
| Bằng chứng native (MASVS/MASTG) cho chip | Trước khi bật trên app native | Chưa có biên nhận |

AC/DoD chưa hoàn tất của #1122: AC3 (thiếu biên nhận owner cho thông báo/privacy và lệnh bật, đúng thiết kế: cờ OFF; có bản nháp pending ở mục 4.2) và phần duyệt chữ của "Đang đi học" trong AC2 (nội dung nháp đã có, chưa duyệt, chưa vào code; phần "mỗi lựa chọn nhận chữ nào" của AC2 đã có test). AC4 hoàn tất cho gói ghim, đối soát và data map; còn bằng chứng native trước khi bật trên app native. Mục 2.1 trên vẫn đúng ở head này.

*(Dòng trên là trạng thái 13.12. Trạng thái hiện hành, sau #1205, nằm ở mục 8.7.)*

## 8. Cập nhật hiện hành sau #1205 (15.12.2026 tối, line A)

Mục này thay các câu "chip không lưu gì" ở mục 1, 2.1, 6 và ở đoạn "Cách quay lại" của mục 1. Người viết: Claude (subagent, line A). Dữ liệu chỉ là dữ liệu giả. Gói vẫn **không bật gì**.

### 8.1 Ghim code, chữ, cờ (AC4)

| Mục | Giá trị |
|---|---|
| Base | `collab/integration` `9318d0838b9769bc7c25989a440272d56a1aa8ca` ("chip 'Mình đang…' được nhớ trên máy, sau cờ tắt", #1205, hợp nhất 15.12.2026). PR này chỉ thêm `scripts/leak-canary*.mjs`, runbook và gói này; không chạm `apps/` (`git diff 9318d083 -- apps/` rỗng) |
| Code chip | `apps/web/src/features/home/situation/*` và `apps/web/src/shared/storage/situationMemory.ts` ở head trên; commit cuối chạm chúng là `5f06b13c2aa4` |
| Cờ | `SITUATION_CHIP_ON = false` ở `situation/flag.ts`, hằng số lúc build. Bản build ở mục 8.3 bật cờ chỉ cục bộ, không commit; `git diff` của PR không đổi `flag.ts` |
| `copy_registry.json` | 30 mục chip (6 nhãn trừ `in_school`, 24 dòng chuyện) `approved` bởi Codex 2026-12-08. **Chưa duyệt:** `web.chip.situation.in_school` (pending, không có trong code); trong nhóm `daily.bundle.*.14` của bản nháp "Đang đi học": `perfect-before-start.14.headline` và `too-many-open-loops.14.headline` pending, `.scene`/`.action` đã `approved`; `daily.{headline,scene}.too-many-open-loops.14`, `daily.{headline,scene}.perfect-before-start.14`, `daily.action.too-many-open-loops.14` pending (đọc từ registry ở head trên; không dòng nào được nối vào lựa chọn hay code, vì code chỉ có 4 lựa chọn). Không có mục `privacy.*` cho chip: hai câu thông báo/privacy chỉ là bản nháp pending trong `docs/content/2026-12-15-situation-chip-device-memory-privacy-draft.md`, người duyệt chưa có |
| API / DB | Không đổi |

### 8.2 Delta của #1205 so với gói 12–13.12 (kiểm kê hiện hành)

Chip thu thập và lưu **một mã đóng** trên máy (bốn mã `job_search`, `study_and_work`, `money_tight`, `family_pressure`), chỉ khi cờ bật, người dùng tự chọn, không suy diễn. Bảng đầy đủ: mục "Situation chip delta" của `docs/legal/store-privacy-data-map.md`; quyết định: `docs/decisions/2026-12-15-chip-hoan-canh-nho-tren-may.md`.

- Trí nhớ trên máy: khóa `localStorage` `la-lanh-situation-chip-v1` = `{ v: 1, scope, situation }` (`scope` là mã phiên hiện tại; không nhãn, giờ, id tài khoản); khóa đếm `la-lanh-situation-chip-clears-v1` chỉ là một số, ngăn tab mở trước lúc xóa ghi lại. Cờ tắt thì không đọc, không ghi.
- Đường xóa: "Bỏ chọn" hoặc bấm lại lựa chọn đang chọn; `clearPersonalDataOnDevice` (xóa hồ sơ, đăng xuất, đổi phiên; chạy cả khi cờ tắt); xóa lịch sử ở Hồ sơ (báo lỗi nếu máy từ chối). Bản ghi của phiên khác bị bỏ qua; giá trị lạ bị bỏ và xóa.
- Cross-tab: tab đang mở theo dõi sự kiện `storage` của hai khóa, nên xóa ở tab khác làm trống tab này; rào đếm xóa và Web Lock chặn tab cũ ghi lại sau khi xóa.
- Gửi đi: không. Không request, header, log, báo lỗi, URL, tiêu đề, chia sẻ, ảnh, export. Không SDK. Apple App Privacy / Google Data Safety: không đổi trên cách đọc "dữ liệu chỉ xử lý trên máy" (mục 6; nguồn mở 12.12 và 15.12 theo PR #1205).

### 8.3 Biên nhận máy kiểm không lộ (#690) với chip bật (AC1 của #1122, AC3 của #707)

Việc thêm vào máy kiểm (đổi công cụ, không đổi runtime): `scripts/leak-canary.mjs` có một bước chip **tùy chọn**. Bản build không có chip (cờ tắt) bỏ qua bước, in một dòng "chưa kiểm chip", kết quả và mã thoát giữ như cũ. Bản có chip: chọn lựa chọn thứ ba ở Home (`money_tight`), đọc khóa duy nhất (phải đúng dạng `{v, scope, situation}`, mã trong bốn mã), tải lại (lựa chọn còn), giữ nguyên suốt hành trình (ghi chú, Tarot, lớp an toàn, Radar, ảnh note và Lá Khai Sinh tải và chia sẻ, file dữ liệu), cuối hành trình mở lại Home (vẫn còn), "Bỏ chọn" (khóa biến mất), tải lại (không còn lựa chọn). Mã đã chọn và các chữ chip hiện ra là một dấu thêm, tìm ở cả 12 chỗ tìm của máy kiểm; chỗ duy nhất được phép giữ mã là giá trị trong khóa nói trên (mã trong khóa được che trước khi tìm, phần còn lại của khóa, như mã phiên, vẫn được tìm). Với chip, thân request, header, cookie, `window.name` và `history.state` cũng được tìm. Chi tiết: `docs/operations/leak-canary-runbook.md`.

Ngày chạy: 15.12.2026, trên `collab/integration` `9318d083` cộng thay đổi máy kiểm của PR này, bản build bật cờ cục bộ (`SITUATION_CHIP_ON = true` sửa tạm trong cây làm việc, hoàn tác bằng `git checkout`, không commit). Dữ liệu giả của máy kiểm. Lệnh (qua `collab-test-guard`): `pnpm qa:build`, rồi `node scripts/leak-canary.mjs`.

| Lượt | Kết quả |
|---|---|
| Chip bật, code #1205 nguyên vẹn | **Mã thoát 0, "Kết quả: đạt".** 12 chỗ tìm đều "đạt": nhật ký máy chủ 9 mục, URL 490, Referer 0, request ra ngoài 0, báo lỗi 7, câu trả lời lỗi 7, lịch sử 34, URL hiện tại 17, bộ nhớ trình duyệt 138, tên file 6, ảnh chia sẻ 8, PNG 2. Dòng chip: đạt (chọn, một khóa đúng dạng, tải lại còn, bỏ chọn xóa hẳn). Mã đã chọn không xuất hiện ở đâu ngoài khóa nói trên |
| Đối chứng âm N1: tạm thêm vào `SituationChip` một lần ghi mã vào `sessionStorage` | **Mã thoát 1, ĐỎ**: "bộ nhớ trình duyệt ... thấy dấu: situation-chip" |
| Đối chứng âm N2: tạm thêm một request cùng origin có mã trong query | **Mã thoát 1, ĐỎ**: "đường mạng ... thấy dấu: situation-chip" và dòng chip "chip-in-request-header-cookie-or-page-state" |
| Hoàn tác N1, N2 (`git checkout` hai file), build lại cờ tắt, chạy lại (mặc định) | Mã thoát 0, "Kết quả: đạt"; 12 chỗ tìm đạt; có dòng "chưa kiểm chip (bản build này không có chip: cờ tắt)" |

Test thuần của máy kiểm (`node --test scripts/leak-canary-lib.test.mjs`): 77 passed, gồm 8 ca mới cho chip (danh sách mã chip khớp code web; không chip thì dấu và báo cáo là bản mặc định; khóa đúng dạng được phép giữ mã; mã ở khóa khác, ở Cache, ở tiêu đề là phát hiện; khóa sai dạng, thiếu, còn lại sau khi xóa là lỗi chỉ ghi tên; mã phiên trong khóa vẫn được tìm; báo cáo không in giá trị).

Giới hạn thật của biên nhận: một trình duyệt (Chromium, 390 px, `serviceWorkers: "block"`, nên bộ nhớ của service worker và IndexedDB không đọc; IndexedDB và `window.name`/`history.state` của chip có ở e2e `situation-chip-width.spec.ts` của #1205, 8 passed); nhật ký ở mức mặc định trên máy cục bộ; máy kiểm không đọc chữ vẽ trong điểm ảnh; một lựa chọn trong bốn (`money_tight`), ba lựa chọn còn lại chỉ có test đơn vị và e2e của #1205.

### 8.4 Còn chưa kiểm

- Native Capacitor: MASVS-STORAGE (sao lưu app, vị trí lưu của WebView, ảnh app-switcher) cho khóa `localStorage` của chip. **Chưa làm**; chặn việc bật trên app native.
- Safari (WebKit) và Firefox: chưa chạy máy kiểm, e2e hay Web Locks ở đó (chỉ Chromium).
- QC thủ công 360/390 px: kịch bản có ở PR #1205, **chưa có người chạy tay**.
- Chữ thông báo dưới chip và câu `/privacy` về trí nhớ trên máy: **pending, chờ owner** (R2 loại 3). Chữ chưa duyệt chặn phát hành, không chặn merge.
- Lệnh bật cờ và thứ tự bật (mục 5): **chờ owner** (R2 loại 2 và 4). Gói này không tạo biên nhận nào của owner.
- Luật Việt Nam: dùng kết quả đọc 05.12.2026 trong data map; không đọc lại ở lượt này.
- Nợ tài liệu #1084 (việc mở, về #1080): giữ ở #1084, gói này không lặp lại.
- Dọn chủ động bản ghi còn lại trên máy khi tắt cờ sau khi đã bật: chưa kiểm có cần (mục 8.5).

### 8.5 Cách quay lại (hiện hành)

- Hôm nay (cờ tắt): không ghi gì, không có gì để hoàn tác.
- Sau khi owner cho bật rồi cần tắt: PR đảo `SITUATION_CHIP_ON` về `false` rồi phát hành lại (R2 loại 2), hoặc đưa lại bản phát hành trước trong `docs/operations/lich-su-phat-hanh.md`. Khi cờ tắt chip không đọc, không ghi, nên không hiện lựa chọn cũ; đường xóa chung vẫn chạy cả khi cờ tắt, nên xóa lịch sử, xóa hồ sơ, đăng xuất, đổi phiên vẫn dọn khóa. Bản ghi của người chưa chạm đường xóa nào còn trên máy tới lần xóa đầu tiên của họ (một mã đóng, không gửi đi). Chưa kiểm có cần bước dọn chủ động khi tắt.
- Gỡ hẳn tính năng: revert #1205; khóa còn lại vô hại.

### 8.6 Cách chạy lại biên nhận

Trong một worktree sạch ở head cần kiểm: sửa tạm `SITUATION_CHIP_ON = true` trong `apps/web/src/features/home/situation/flag.ts`, `node scripts/collab-test-guard.mjs -- pnpm qa:build`, `node scripts/collab-test-guard.mjs -- node scripts/leak-canary.mjs`, rồi `git checkout -- apps/web/src/features/home/situation/flag.ts`. Phải thấy dòng `đạt  chip "Mình đang…"`; thấy "chưa kiểm chip" nghĩa là build chưa bật cờ và lượt chạy **không** chứng minh gì cho chip. Chạy lại sau mỗi thay đổi `home/situation/*`, `situationMemory.ts` hoặc đường xóa chung, và trước khi owner bật cờ.

### 8.7 Trạng thái AC/DoD hiện hành

| Yêu cầu | Trạng thái |
|---|---|
| #1122 AC1 (chip không rời máy với cờ bật cục bộ; leak canary) | **Xong cho web Chromium** ở head `9318d083` (mục 8.3). Chưa: native, Safari/Firefox, QC tay |
| #1122 AC2 (nguồn "Đang đi học") | Như mục 0 và 3.2; registry còn pending (mục 8.1) |
| #1122 AC3 (thông báo/privacy, lệnh bật) | **Chờ owner**; cờ `false` |
| #1122 AC4 (ghim, data map, quay lại) | **Xong** ở head `9318d083` (mục 8.1, 8.5; data map đã có mục delta từ #1205) |
| #707 AC3 (máy kiểm không lộ xanh) | **Xong** (mục 8.3), gồm máy kiểm đầy đủ chạy với chip bật và đối chứng âm |
| DoD #1122 | Chứng cứ hiện hành và phần chờ owner đã tách (8.3, 8.4); không đóng bằng đổi cờ |

### 8.8 Kiểm lại 26.12.2026 (#706 AC1, AC4)

- **Máy kiểm #690 với chip bật**, head `b1d2295f08cc` (đã có #1231 đổi máy kiểm và #1347 thêm chỗ đọc chip ở trang ghi chú), build cục bộ bật cờ rồi hoàn tác, không commit: mã thoát 0, "Kết quả: đạt", 12 chỗ tìm đạt (bộ nhớ trình duyệt 338 mục, URL 490), dòng chip đạt. Giới hạn: như mục 8.3; lượt chạy không chứng minh ghi chú của hồ sơ thử đã nhận gói biến thể theo hoàn cảnh của #1347.
- **Luật Việt Nam và chính sách cửa hàng** đã đọc lại, thay dòng "không đọc lại" ở mục 6 và 8.4: xem đoạn "Re-check for #706 AC4" trong `docs/legal/store-privacy-data-map.md`. Điểm mới: Nghị định 330/2026/NĐ-CP (xử phạt, hiệu lực 19.08.2026). Câu thông báo đang chờ chủ dự án cần cân cả việc có phải nói đây là dữ liệu nhạy cảm (Nghị định 356 Điều 6 khoản 4).
- Cờ vẫn `false`.

### 8.9 Nối hai câu privacy vào app (29.12.2026, #707 AC2)

Thay các dòng ở mục 4, 5 và 8.1 nói registry không có mục `privacy.*` cho chip hay app chưa có dòng thông báo.

- Registry có `privacy.situation-chip-notice` và `privacy.situation-chip-device-memory`, cùng `pending` (nhập ở #1318).
- Web đã nối cả hai sau `SITUATION_CHIP_ON` (vẫn `false`): câu ngắn nằm dưới bốn lựa chọn; câu dài nằm ở khối "Lịch sử có thời hạn riêng" của `/privacy`. Cờ tắt thì không câu nào hiện.
- `situationChipNotes.test.ts` giữ hai câu khớp registry từng chữ, và đỏ nếu cờ bật khi một câu chưa do owner duyệt.
- e2e `situation-chip-width.spec.ts` chạy ở 360/390 px: bản build thật không có câu nào; bản build thử bật cờ có cả hai.
- Thay bước 2 ở mục 5: phần thêm câu vào UI đã xong. Còn: owner duyệt, sửa hoặc bỏ từng câu (gồm việc có phải nói đây là dữ liệu nhạy cảm, mục 8.8), rồi PR đổi `flag.ts` theo lệnh owner. Bỏ câu dưới chip thì xoá dòng đó và mục của nó trong test.
