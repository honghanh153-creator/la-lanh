# Bài học quá hạn: L89 và L102–L111 (20.12.2026)

Việc: phiếu thanh tra Anti 12:57 ngày 20.12 nêu L89 và L102–L111 quá hạn. Line L11 "Nợ quy trình" kiểm từng bài. Claude không tự đóng bài học: bài nào đã có kiểm bằng máy thì điền `status: done` và `closedBy.pr` (PR đã sửa lỗi). Phần điền này chỉ có hiệu lực khi Codex APPROVE chính PR này; nếu Codex không đồng ý bài nào thì bỏ phần done/closedBy của bài đó, giữ phần bằng chứng. Tick tự kiểm trên GitHub rằng PR đó đã merge vào `collab/integration` với Codex APPROVE ở đúng head, và chỉ khi đó mới tính là đã chạy thật. PR này cũng qua Codex review như mọi PR.

## Con số

- `node scripts/collab-lessons.mjs` chạy không có GitHub nên tính mọi bài "done" là chưa xác minh: báo 88 quá hạn. Đó là số ngoại tuyến, không phải số thật.
- Có xác minh trên GitHub (cùng hàm `verify` mà tick dùng, đọc biên nhận thật): trước PR này chỉ có **11 bài quá hạn**, đúng L89 và L102–L111. Nếu PR này merge: 86/95 đã chạy thật; còn L89 và L105 mở, vì còn thiếu kiểm (mục L89 và L105).

## Bảng từng bài

Mọi test của L102–L111 (trừ L105, xem dòng của nó) dưới đây đã chạy hôm nay trên đầu nhánh: bốn file `collab-agents`, `collab-controller-contract`, `collab-codex-control`, `collab-loop` đạt 229/229, và từng test theo tên đạt 1 (L111 có 2), 0 bị bỏ qua. Mọi PR sửa đều đã merge vào `collab/integration`, Codex APPROVE ở đúng head đã merge (hàm `confirmClosed`).

| Bài | Hạn | Việc | Test (file: tên) | Chỗ gọi | PR sửa | Kết quả hôm nay |
|---|---|---|---|---|---|---|
| L89 | 29.11 | Kiểm tra hỏng lặp lại mở đúng một sự cố ở lần thứ 3, đóng khi đạt lại; ops-watch ghi kết quả mỗi lần chạy | Phần sự cố đã có: `collab-check-streak.test.mjs` (7 test, trong `collab:test`). Phần ghi mỗi lần chạy: chưa có test | Chưa có trong repo (lời nhắc ngoài repo) | #954 (phần mở/đóng sự cố) | **Còn thiếu một kiểm, để làm sau, bài vẫn mở.** Xem mục L89 |
| L102 | 02.12 | Máy đổi tên giữa lượt tick không làm kẹt lease | `collab-agents.test.mjs`: "lease 01.12: a host rename mid-round…" | `releaseLease` trong `collab-agents.mjs` | #1007 | Đủ test và chỗ gọi, xanh. Ghi `closedBy` |
| L103 | 05.12 | R8-1: trần Codex đếm trong khóa máy; thử lại cùng khóa đếm một lần | `collab-controller-contract.test.mjs`: "R8-1: at the ordinary cap with no grant the run is refused and the count stays" | `countCodexRun({ key: runKey` trong `codex-review.mjs` | #1015 | Test đăng ký đổi sang ca từ chối ở trần (theo Codex review: test cũ chỉ kiểm thử lại và hoàn trả nên vẫn xanh khi bỏ kiểm trần). Thử đỏ→xanh: bỏ điều kiện `runs >= cap && !words` trong `countCodexRun` thì test đỏ, đặt lại thì xanh. Ghi `closedBy` |
| L104 | 05.12 | STATE-1: một người ghi file trạng thái ngày mỗi lúc | `collab-controller-contract.test.mjs`: "STATE-1: a writer holding the host lock…" | `codex-review.mjs` (như L103) | #1015 | Đủ, xanh. Ghi `closedBy` |
| L105 | 05.12 | LEASE-1: không chuyển việc khi chưa có bằng chứng người giữ đã dừng | `collab-controller-contract.test.mjs`: "LEASE-1: missing generations, out-of-range PIDs and probe errors are no proof" (kiểm `handOverDecision`, hàm không có chỗ gọi trong vòng chạy) | **Không có**: tick đi qua `decideLease`/`stopProof` (`collab-agents.mjs`), không qua `handOverDecision` | #1015 | **Bài vẫn mở, không ghi `closedBy`.** Thử hôm nay trên đường vòng chạy: PID ngoài khoảng được coi là đã dừng (`pid-gone`). Mục L105 dưới |
| L106 | 05.12 | NIGHT-1: lệnh qua đêm của owner hết hạn tối đa 24 giờ, có lời owner | `collab-controller-contract.test.mjs`: "NIGHT-1: the author check budget follows the order at 00:05…" | `orderActive(order, nowMs())` trong `collab-check.mjs` | #1015 | Đủ, xanh. Ghi `closedBy` |
| L107 | 12.12 | NIGHT-1 nối dây: lệnh qua đêm tới cả cổng plan và tick | `collab-loop.test.mjs`: "NIGHT-1 caller: a scheduled tick at 00:05 under the order works yesterday…" | `tickLate(...)` trong `collab-turn.mjs` | #1053 (sửa tiếp #1055) | Test có thật nhưng tên ghi trong sổ không khớp vì dấu `'` trong mã nguồn (`yesterday\'s`): rút tên về phần đứng trước dấu. Xanh. Ghi `closedBy` |
| L108 | 12.12 | PR tạm dừng không chiếm suất làn; hạn nhận việc theo người nhận thật; bộ đếm thử lại không reset | `collab-loop.test.mjs`: "RETRY-1 caller…". Hai phần còn lại có test riêng: "PAUSE-1…" (2 test, `collab-buffer.test.mjs`) và "ACK-1 caller…" (`collab-loop.test.mjs`) | `countedWork` trong `collab-buffer.mjs` | #1066 | Đủ, xanh. Ô tiến độ cũ ghi "chưa merge" là cũ: #1066 đã merge 05.12. Bằng chứng thật hôm nay: `collab-turn.mjs --report` báo làn 7 tuần "đang làm 0/1" trong khi #975 nằm ở `hold`. Ghi `closedBy` |
| L109 | 12.12 | private-guard quét tên và email tác giả, người commit | `collab-loop.test.mjs`: "GUARD-ID: commit author/committer name and email are scanned like the patch…" | `'commit author/committer'` trong `collab-check.mjs` | #1067 | Đủ, xanh. Ghi `closedBy` |
| L110 | 13.12 | Lần gọi Codex điều phối lỗi không chặn việc mới, không gọi lặp, hết chặn khi Codex trả lời | `collab-codex-control.test.mjs`: "CTRL-1 outage (L110)…" | `control({ clockWarnings…` trong `collab-turn.mjs` | #1073 | Đủ, xanh. Ô tiến độ cũ "chưa merge" là cũ. Ghi `closedBy` |
| L111 | 13.12 | Hết lượt nhà cung cấp giữa đợt lỗi không mở lại lần gọi điều phối | `collab-codex-control.test.mjs`: "CTRL-1 episode (#1081, L111)…" (2 test) | `collab-turn.mjs` (như L110) | #1083 | Đủ, xanh. Ô tiến độ cũ "chưa merge" là cũ. Ghi `closedBy` |

Đã thử đỏ→xanh hôm nay: chỉ phần mới của L89 (xem dưới). Với L102–L111, các PR gốc ghi đỏ→xanh của chúng; hôm nay chỉ chạy lại cho thấy xanh, không xóa lại bản sửa để thấy đỏ.

## L89: phần thiếu, để làm sau

- Phần 1 (một kiểm tra hỏng lặp lại mở đúng một sự cố ở lần thứ 3, đóng khi đạt lại): đã có từ #954 trong `collab-check-streak.mjs`, 7 test trong `collab:test`, gồm đúng ca 26.11 (sáu lần bị chặn liền).
- Phần 2 (ops-watch phải ghi kết quả mỗi lần chạy): chỗ gọi nằm trong lời nhắc của tác vụ hẹn giờ (ngoài repo). Lời nhắc hiện đã có lệnh `collab-check-streak.mjs --record server-inside` và file trạng thái trên máy cho thấy 10 lần ghi gần nhất, lần cuối "ok" lúc 10:28 ngày 20.12. Nhưng không có kiểm bằng máy nào giữ cho lệnh đó ở lại: ai sửa lời nhắc thì lỗi 26.11 quay lại im lặng.
- Việc để làm sau (code, nhỏ): thêm một điều kiện vào `verifySkillRules` (`scripts/collab-ops-wrapper.mjs`) báo `la-lanh-ops-watch: thiếu lệnh ghi kết quả mỗi lần chạy` khi lời nhắc mất lệnh, kèm một test. Bản vá đã viết và thử đỏ→xanh, chưa đưa vào PR vì hàng chờ đang quá tải. L89 vẫn **mở**, ô tiến độ ghi rõ phần còn thiếu; đóng khi bản vá merge.

## L105: còn mở, việc code nhỏ để làm sau

- Codex review (21.12) đúng: `handOverDecision` chỉ có test và một nhánh dòng lệnh độc lập, không bài gọi nó trong vòng chạy. Vòng tick dùng `decideLease` và `stopProof` (`collab-agents.mjs`).
- Thử trực tiếp đường đó: `stopProof` với PID 2147483648 trả `pid-gone`, vì `pidAlive` (`collab-lock.mjs`) trả `false` cho mọi lỗi trừ EPERM, kể cả PID ngoài khoảng. Tức là việc có thể bị chuyển khi chưa có bằng chứng người giữ đã dừng: đúng lỗi LEASE-1.
- Việc để làm sau (code, nhỏ, đường vòng chạy): cho `stopProof` dùng `probePid` (ba trạng thái) và chỉ trả `pid-gone` khi chắc chắn đã chết (ESRCH); thêm test trên `decideLease`/`stopProof` với PID ngoài khoảng và lỗi kiểm PID, đỏ trước khi sửa. Chưa làm trong PR này vì PR này chỉ có tài liệu và sổ bài học. Bài L105 mở, đã bỏ `closedBy` và chỗ gọi sai.

## Chưa làm, còn lại

- Không có bài nào trong 11 bài cần việc lớn. Không có bài nào bị đóng bằng tay. L89 và L105 còn mở, mỗi bài một việc code nhỏ (hai mục trên).
- L108, L110 và L111 mới có bằng chứng bằng test, chưa có sự cố thật nào quay lại để nhìn máy tự xử lý (L108 có thêm dòng báo cáo làn nói trên). Đây là giới hạn thường của bài học kiểu này, ghi để Codex cân khi xác nhận.
- Số "88 quá hạn" trong `node scripts/collab-lessons.mjs` chạy tay gây hiểu nhầm vì không đọc GitHub. Đổi cách in là việc riêng (chưa làm).
