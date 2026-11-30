# Quyết định: một người điều phối giữ lease, một writer ghi state, đếm lượt Codex trước khi gọi (#948, #949)

Mức L theo `docs/operations/product-development-process.md` §2 và G4. PR: #949. Task: #948.

## Bối cảnh

Vòng tự động chạy trên Mac của owner. Tick 10 phút, review Codex, lô câu chữ, soát đêm và người giả đêm
cùng ghi các file state trên máy: file ngày (`state/<ngày>.json`, có `codexRuns`), hàng việc, trạng
thái agent. #948 muốn có ba agent (Claude, Codex, Anti) và một agent dự phòng khi agent kia hết lượt.

Các sự cố đã gặp:
- **S66 (retro 28.11).** Codex báo hết lượt và ghi sẵn giờ thử lại, nhưng 4 lượt tick liền vẫn gọi lại.
- **Codex R1 #949 (30.11), lỗi thứ nhất.** Gia hạn lease chỉ so tên agent và tên việc. Một tiến trình
  khác còn sống, cùng tên việc, vẫn giữ được epoch cũ.
- **Codex R1 #949 (30.11), lỗi thứ hai.** Lượt Codex được đếm **sau** khi gọi, và có một đường ghi vòng
  qua lease. Khi khóa bận, Codex vẫn được gọi mà không ai đếm lượt đó.

## Các lựa chọn đã cân nhắc

| Lựa chọn | Được | Mất | Kết luận |
|---|---|---|---|
| A. Giữ như cũ: mỗi script tự ghi file, đếm sau khi gọi | Ít code | Hai người cùng ghi hàng việc; lượt gọi không được đếm (vượt R8); S66 lặp lại | Bỏ |
| B. Dịch vụ điều phối riêng (server, hàng đợi, DB) | Khóa và bản ghi việc bền | Thêm dịch vụ và chi phí; cần owner duyệt (R2 loại 1, R13) | Bỏ |
| C. GitHub làm khóa (nhãn, comment) | Nhìn thấy được trên GitHub | Không nguyên tử; repo công khai; chậm; tốn lượt API | Bỏ |
| D. Trên máy: một lease có epoch gắn với đúng tiến trình, một writer có khóa máy và kiểm epoch, đếm lượt trước khi gọi | Không thêm dịch vụ; đảo ngược được; test được bằng file tạm | Chỉ đúng trên một máy; chưa có bản ghi việc bền (C2) | **Chọn** |

## Quyết định

1. **Ai điều phối.** Mỗi lượt tick xin lease ở `state/coordinator-lease.json`. Người điều phối là agent
   sẵn sàng đầu tiên theo thứ tự Claude → Codex → Anti. Lease ghi `holder`, `jobId`, `host`, `pid` và
   `token` (một mã ngẫu nhiên cho mỗi tiến trình, vì hệ điều hành có thể dùng lại PID).
   - Chỉ đúng tiến trình đang giữ (cùng cả năm trường) mới gia hạn và giữ epoch.
   - Tiến trình khác, kể cả lượt tick sau có cùng tên việc, là chủ mới. Nó chờ khi tiến trình cũ còn
     sống, và nhận lease với **epoch mới** khi có bằng chứng tiến trình cũ đã dừng.
   - Bằng chứng dừng là một trong ba thứ: lease đã nhả, có bản ghi dừng đúng epoch, hoặc PID trên cùng
     máy đã mất.
   - Tiến trình cũ không nhả được lease mới, không ghi được bản ghi dừng cho lease mới, và không ghi
     được state qua writer, vì epoch của nó đã khác (`releaseLease`, `recordStop`, `applyOnce`).
2. **Ai ghi state.** Mọi lần ghi file ngày (`state/<ngày>.json`) đi qua `collab-writer.mjs`
   (`applyOnce`, `fencedWrite`). Gồm: tick, review, lô câu chữ, soát đêm, người giả đêm, và ghi PR đã
   merge (`recordMerged`, từ vòng 5).
   - Có khóa máy `state/writer.lock`. Khóa bận thì không ghi gì, và không có lần ghi nào vòng qua khóa.
   - Có khóa idempotency, ghi cùng một lần rename với thay đổi.
   - Kiểm epoch của lease (fencing) **chỉ cho các lượt do tick gọi**: tick, và review hay lô câu chữ
     tick chạy. Các lượt này mất lease thì không ghi gì.
   - Các lượt không có lease chỉ qua khóa máy, không kiểm epoch. Gồm: soát đêm, người giả đêm, review
     hay lô câu chữ chạy tay, và `recordMerged` (merge đã xảy ra trên GitHub là sự thật cho bất kỳ ai
     đang giữ lease).
3. **Đếm lượt Codex trước khi gọi (R8).** `codex-review.mjs` và `codex-copy-review.mjs` làm đủ năm bước
   dưới đây. Soát đêm làm bước 1–4. Người giả đêm làm bước 1–3 và ghi giờ thử lại khi Codex hết lượt,
   nhưng giữ lượt đã đếm (thừa một lượt, phía an toàn của trần). Hai việc đêm không có lease nên không
   có bước 5.
   1. Xin lượt ở `state/agents.json` (`reserveCall`). Codex còn trong giờ chờ thì 0 lượt gọi.
   2. Ghi +1 vào `codexRuns` qua writer, với một khóa riêng cho lượt đó. Nếu ghi không được (bận hoặc
      mất lease) thì **không gọi Codex** và trả lại lượt thử (`cancelCall`).
   3. Gọi Codex. Gọi rồi mà lỗi thì vẫn tính một lượt.
   4. Nếu Codex báo hết lượt: ghi giờ thử lại (lượt sau không gọi trước giờ đó, S66), và trả lại lượt
      đã đếm dưới khóa `<khóa>:limit`. Lô câu chữ báo `limited` cho tick, nên tick không tính là lỗi
      và không mất một lần thử.
   5. Kiểm lại lease trước khi đăng verdict hay mở PR lô câu chữ. Mất lease thì không đăng gì.

   Tick không đếm thêm lượt nào của lô câu chữ, nên không có lần đếm thứ hai.

## Khi có lỗi thì phục hồi thế nào

| Trường hợp | Máy làm gì | Người làm gì |
|---|---|---|
| Writer bận (tiến trình khác giữ `writer.lock`) | Review và lô câu chữ chờ tới 20 giây, thử 3 lần; soát đêm và người giả đêm chờ tới 60 giây một lần. Vẫn bận thì 0 lượt gọi, trả `busy`, lượt sau thử lại. Khóa của tiến trình đã chết, hoặc khóa cũ quá 60 giây, được nhận lại tự động | Không cần làm gì, trừ khi `busy` lặp nhiều giờ: xem tiến trình nào giữ khóa |
| Mất lease giữa lượt | Dừng lượt, không ghi, không đăng; lượt Codex đã gọi vẫn được đếm | Không cần làm gì |
| Lượt tick trước đã chết | Lượt sau nhận lease với epoch mới (PID đã mất) | Không cần làm gì |
| Lease hết hạn mà tiến trình giữ vẫn sống (tick treo) hoặc ở máy khác | Không ai nhận thay; mỗi lượt ghi `lease: wait` và mở issue `ops-alert` | Xem §5.1 của `collab-auto-loop-plan.md` |
| Codex hết lượt | Giữ giờ thử lại, không gọi trước giờ đó; sau giờ đó thử đúng một lần | Không cần làm gì |

## Hoàn tác

- Revert merge commit của #949 trên `collab/integration`. Code cũ không đọc `agents.json`,
  `coordinator-lease.json`, `writer.lock` hay `_ops`. Các file này để lại cũng không hại gì, và có thể
  xóa tay.
- `codexRuns` vẫn cùng một trường, nên trần 80 lượt (R8) không đổi khi quay lại.
- Không có migration, dịch vụ hay quyền mới.

## Hệ quả và AC còn mở (không tính là đã xong)

PR #949 chỉ làm được phần trên. Các phần sau **chưa có**:
- **C1-runtime.** Tick chưa giao việc làm code cho Codex hay Anti. R8 (Codex chỉ chạy read-only) và
  AC6/#955 (Anti chỉ review) chặn việc này; muốn đổi phải có PR đổi luật riêng.
- **C1 (sẵn sàng và chuyển giao).** Chỉ đường gọi Codex cập nhật trạng thái sẵn sàng. Claude và Anti
  chưa có sự kiện bắt đầu, kết quả, hết lượt hay dừng thật.
- **C2 (bản ghi việc bền).** Chưa có job do writer giữ: việc trước khi có PR, phiên hay agent, slot,
  trạng thái, bằng chứng dừng. Chưa giữ chỗ nguyên tử cho 3 slot. Claim PR chưa đi qua writer. Chưa
  có lệnh ghi bản ghi dừng bằng tay.
- **C3 (độc lập theo phiên).** Người duyệt mới được so theo tên agent, chưa gắn phiên hay job với head
  đã push.
- **Chỉ một máy.** Bằng chứng "PID đã mất" chỉ đúng khi lease ở cùng máy. Lease từ máy khác chỉ chuyển
  được khi đã nhả hoặc có bản ghi dừng.
- **Trần 80 lượt chưa nguyên tử.** Trần được đọc trước, rồi lượt mới được đếm sau, trong một lần ghi
  riêng. Một lượt chạy tay và một lượt tick cùng qua ở 79 lượt có thể lên 81. Vòng 5 không đổi chỗ
  này. Sửa đúng là kiểm trần ngay trong lần ghi +1.

Việc tiếp theo: một PR cho C2 và C3 (bản ghi việc trong writer, gắn phiên với head). C1-runtime chờ
quyết định đổi R8 và AC6.

## Kiểm bằng máy (R17)

- `scripts/lessons/L93.json`: đếm trước khi gọi và S66. Test qua chỗ gọi thật:
  - `collab-loop.test.mjs`: "review: Codex is counted before the call; …"
- `scripts/lessons/L95.json`: lô câu chữ đếm trước khi gọi, hết lượt báo `limited`. Test qua chỗ gọi thật:
  - `codex-copy-review.test.mjs`: "copy batch: Codex is counted before the call; …"
- Ghi PR đã merge qua writer: `collab-merge-gate.test.mjs`, "recordMerged (#949 r5) …".
- `scripts/lessons/L94.json`: lease theo tiến trình. Test ở `collab-agents.test.mjs`: "lease identity (#949 r5)
  …". Chỗ gọi là `tick` trong `collab-turn.mjs`.
