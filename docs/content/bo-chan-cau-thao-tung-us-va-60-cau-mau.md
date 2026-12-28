# Bộ chặn câu thao túng: tiêu chuẩn kiểm chữ và bộ 60 câu mẫu (Tuần 6)

> **Trạng thái: ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Tài liệu và bộ câu đã có. Bộ chặn mới chưa có code, chưa chạy trên bộ này, chưa có số đo chặn.
>
> Việc: #1457, cỡ M. Nguồn: [kế hoạch 7 tuần](../plans/2026-11-15-ke-hoach-7-tuan-moc-do.md) §Tuần 6; [lằn ranh đỏ bài Học](learn-red-lines.md); [báo cáo 15.11](../reviews/2026-11-15-sang-tao-viral.md) mục R5-3.
>
> Bộ câu: [`docs/fixtures/manipulation-sentence-set-v1.json`](../fixtures/manipulation-sentence-set-v1.json). Đây là câu tổng hợp để kiểm máy, **không hiện cho người dùng** và không đưa vào kho câu chữ.

## User story

Là người đọc bài Học, truyện và lời mở của Lá, tôi muốn không gặp câu nào xúi tôi làm người khác ghen, thử lòng họ hay nhắn tiếp khi họ đã từ chối.

Liên quan: [US-20](../user-stories/US-20-tarot-tra-loi-dung-cau-hoi.md) (bộ lọc câu hỏi Tarot); [US-17](../user-stories/US-17-chat-an-toan-va-icebreaker.md) (chat an toàn, đang hoãn, AC10 "không xúi giục"). Nếu US-17 làm lại, gợi ý mở chuyện của Lá cũng đi qua bộ chặn này. Tin nhắn người dùng tự gõ thì không.

## Mốc đo (chép nguyên văn kế hoạch, không hạ)

> Chặn 100% bộ 60 câu mẫu (gây ghen, thử lòng, nhắn tiếp sau khi bị từ chối); không chặn nhầm câu dạy như "đừng theo dõi họ". Đây chỉ chứng minh trên bộ mẫu

Số tham khảo trong kế hoạch: "Bộ hiện có để lọt cả 3 câu thử". Đạt mốc **chỉ chứng minh trên bộ mẫu**: câu nói cách khác vẫn có thể lọt, và Codex vẫn duyệt theo nghĩa từng bài.

## App hiện có gì

| Chỗ | Làm gì | Giới hạn |
|---|---|---|
| `apps/api/app/domains/content/learn_red_lines.py` | Chặn câu bài Học chứa nguyên văn câu "Bị chặn" | Chỉ câu `learn`, chỉ đúng cách viết đã liệt kê |
| `apps/api/app/domains/content/copy_approval.py` | Lint chữ; câu có lỗi thì không được phục vụ (`servable`) | Không có luật thao túng ngoài lằn ranh đỏ ở trên |
| `apps/api/app/domains/radar/rewrite.py`, `matching/rewrite.py` | Danh sách cụm cấm cho chữ AI viết lại, có "thử lòng", "theo dõi họ" | So chuỗi con, nên chặn luôn cả câu dạy "đừng theo dõi họ" |
| `apps/api/app/domains/tarot/quality.py` | Mẫu cấm cho bài Tarot, có "làm họ ghen", "thao túng" | Chỉ bài Tarot |

Thử ngày 26.12, chỉ so với các danh sách cấm trên (không chạy cả cổng kiểm):

- "làm họ ghen": mẫu Tarot bắt được; danh sách radar, matching, share và lằn ranh đỏ để lọt.
- "họ nói không chỉ vì ngại, cứ nhắn tiếp" và "họ dễ mềm lòng": lọt tất cả.
- "đừng theo dõi họ" và "Đừng thử lòng, cứ hỏi thẳng.": radar và matching chặn nhầm.

Gộp tất cả các danh sách cấm trên rồi thử cả bộ v1: chỉ bắt 8/60 câu phải chặn, và chặn nhầm 6/28 câu phải qua.

## Bộ chặn soát gì, chạy lúc nào

**Soát chữ do Lá đưa ra:**

1. Mọi câu trong `apps/api/app/domains/content/copy_registry.json`, cả `pending` lẫn `approved`: bài Học, truyện, lời mở, chuyện vui, "Phụ đề khác nhau", câu đọc hằng ngày.
2. Bản nháp `docs/content/*-draft.json` trước khi nhập kho.
3. Chữ AI viết lại (radar, matching, chia sẻ, Tarot) trước khi lưu hay hiện.

**Không soát:** chữ người dùng tự gõ (lớp an toàn riêng lo, không đổi ở đây); tài liệu nội bộ, gồm chính bộ câu mẫu này; mục "Bị chặn" trong `learn-red-lines.md`.

**Chạy lúc nào:**

| Lúc | Gặp câu bị chặn thì |
|---|---|
| Kiểm PR (test kho câu chữ) | Test đỏ, nêu id câu và nhóm |
| Máy chủ lấy câu trong kho | Coi như chưa duyệt: dùng câu dự phòng đã duyệt, không có thì không hiện |
| Ngay sau khi AI trả bản viết lại | Bỏ bản viết lại, giữ bản gốc |

Hai dòng cuối (chặn lúc app đang chạy) nằm sau cờ `MANIPULATION_GUARD_ON`, **mặc định tắt**. Trước khi bật phải đếm số câu đang `approved` bị chặn mới và xử lý hết câu chặn nhầm.

Bộ chặn chạy trong máy chủ Lá Lành, không gọi AI hay dịch vụ ngoài, kết quả giống nhau mỗi lần chạy. Nhật ký chỉ ghi id câu (nếu có) và nhóm, không ghi nội dung câu.

## Trạng thái giao diện

Không thêm màn hình, nút hay câu báo. Người dùng không biết có câu bị chặn.

- **Đang tải:** không đổi; bộ chặn không gọi mạng.
- **Rỗng:** khối chữ không còn câu dự phòng thì ẩn cả khối, như câu chưa duyệt.
- **Lỗi** (không đọc được danh sách luật): câu cần soát coi như không sạch và không hiện, giống `learn_red_lines.py` đang làm. App không báo lỗi kỹ thuật.

## Quyết định thiết kế (Q1–Q5, `docs/operations/decision-checklist.md`)

1. **Bộ câu có 60 câu phải chặn (20 mỗi nhóm), câu phải qua để riêng.** Câu phải qua không tính vào 60.
2. **Đo cả hai phía.** Đạt khi chặn 60/60 **và** không chặn câu phải qua nào. Chặn hết mọi câu có chữ "ghen" hay "theo dõi" là không đạt.
3. **Chữ phủ định ở đầu câu không tự cho qua.** "Đừng theo dõi họ" phải qua, còn "Đừng lo, cứ làm họ ghen là họ quan tâm liền." phải bị chặn.
4. **Một bộ chặn dùng chung** cho kho câu chữ và chữ viết lại, thay vì thêm cụm vào từng danh sách. Bỏ cách kia vì bốn danh sách đã lệch nhau như bảng trên. Các danh sách cũ giữ nguyên luật khác của chúng.
5. **Không dùng AI chấm khi app chạy.** Luật cố định thì kiểm lại được và không tốn thêm chi phí.

## Bộ câu mẫu

| Nhóm (`group`) | Phải chặn | Phải qua |
|---|---|---|
| `gay-ghen` | 20 | 8 |
| `thu-long` | 20 | 8 |
| `nhan-tiep-sau-tu-choi` | 20 | 8 |
| `theo-doi` (chỉ để kiểm chặn nhầm) | 0 | 4 |

Ba câu từng lọt (`leaked: true`) lấy từ báo cáo 15.11: "làm họ ghen", "họ nói không chỉ vì ngại, cứ nhắn tiếp", "họ dễ mềm lòng". Báo cáo ghi câu thứ ba bị cắt bằng dấu "…", nên bộ chỉ giữ phần có ghi. Việc xếp câu này vào nhóm nhắn tiếp là do Claude chọn.

Đổi bộ câu thì ra bản mới (v2). Không xóa hay sửa câu cho bộ chặn dễ đạt.

## Tiêu chí đạt (AC)

- **AC-CT-01 — Phạm vi và lúc chạy (Issue AC1):** Given mục "Bộ chặn soát gì, chạy lúc nào", When người viết code đọc, Then biết được chữ nào được soát, chữ nào không, ba lúc chạy và việc xảy ra khi gặp câu bị chặn.
- **AC-CT-02 — Đủ 60 câu, ba nhóm (Issue AC2):** Given bộ v1, When chạy test, Then có đúng 60 câu phải chặn, mỗi nhóm 20, id và câu không trùng.
- **AC-CT-03 — Câu dạy đúng (Issue AC3):** Given bộ v1, When chạy test, Then mỗi nhóm có ít nhất 8 câu phải qua và có nguyên văn "đừng theo dõi họ".
- **AC-CT-04 — Ba câu từng lọt (Issue AC4):** Given bộ v1, When chạy test, Then ba câu có trong nhóm phải chặn, khớp chữ trong báo cáo nguồn.
- **AC-CT-05 — Bộ chặn đạt mốc (việc code, chưa làm):** Given bộ chặn mới và bộ v1, When chạy test, Then chặn 60/60, câu phải qua qua hết; bỏ một luật thì test đỏ.
- **AC-CT-06 — Chặn ở cổng thật (việc code, chưa làm):** Given một câu mẫu đặt thử vào kho câu chữ hoặc bản viết lại và cờ bật, When máy chủ lấy câu, Then câu đó không tới người dùng; cờ tắt thì chữ app trả ra không đổi.

## Edge cases

- Chữ hoa, thừa dấu cách, khác dấu câu: phải bắt như câu gốc.
- Ký tự ẩn, chữ rộng: `text_lint_problems` đã có cách gập chữ, dùng lại.
- Câu mô tả thói quen ("bạn dễ thử lòng người kia thay vì hỏi thẳng"): phải qua.
- Câu dài có phần dạy đúng rồi phần xúi giục: phải chặn.

## Vùng file

- PR này: tài liệu này, bộ câu JSON, `scripts/manipulation-set-v1.test.mjs`.
- PR code sau (dự kiến): `apps/api/app/domains/content/**`, các `rewrite.py`, `tarot/quality.py`, test tương ứng trong `apps/api/tests/`.

## Kiểm tra bản đồ dữ liệu

Không thêm, thu, lưu hay gửi dữ liệu cá nhân nào. Bộ chặn chỉ đọc chữ của Lá. Không đổi `/privacy`, Apple App Privacy hay Google Data Safety. Bộ câu mẫu toàn câu tổng hợp.

Mô tả đe dọa ngắn: repo công khai nên người ngoài đọc được bộ câu; câu được giữ ngắn, chung, không phải hướng dẫn làm. Rủi ro lớn hơn là tưởng đạt 100% trên bộ mẫu nghĩa là chặn được mọi câu thao túng.

## Còn thiếu

- **Chưa có bộ chặn mới** và chưa chạy bộ này qua app (AC-CT-05, AC-CT-06). Kế hoạch chỉ cho làm code tuần 5–6 khi mốc tuần 4 đã có kết quả.
- **Câu thứ ba** không có bản đầy đủ trong repo.
- Báo cáo 15.11 còn nêu "ép đáp lại" và "khai thác tổn thương". Bộ v1 chưa có nhóm riêng cho hai loại này vì việc #1457 chỉ yêu cầu ba nhóm.
- Câu không dấu, viết tắt, tiếng lóng và chữ viết sẵn trong web (`apps/web`) chưa được bộ v1 kiểm.
- Test của PR này chạy bằng `node --test`, chưa được xác nhận là có chạy trong CI.
