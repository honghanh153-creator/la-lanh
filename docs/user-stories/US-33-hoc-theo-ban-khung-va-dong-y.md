# US-33 — Học theo bạn: khung màn Học và câu hỏi đồng ý

> Trạng thái: **ĐỀ XUẤT, CHƯA TRIỂN KHAI.** Cỡ L, rủi ro cao (dùng lá số, tâm trạng, ba lô theo cách mới). Việc #1435 (T5-08). Nguồn: kế hoạch `docs/plans/2026-11-15-ke-hoach-7-tuan-moc-do.md` (bảng Tuần 5; "Điều kiện bắt đầu, đã chốt 16.11" mục 1, 2, 6, 7, 8); `docs/reviews/2026-11-15-sang-tao-viral.md` Phụ lục E mục H; `docs/content/learn-red-lines.md`; US-29 (ba lô); US-04 (mood).
>
> Chỉ có ba loại câu trong file này đã được chị duyệt và **chép đúng nguyên văn**: câu hỏi đồng ý với hai nút, dòng `/privacy`, và các câu trích từ mục "Điều kiện bắt đầu" (câu lá số chưa đủ chắc, câu hỗ trợ cuối bài). **Mọi câu khác trên màn hình là chữ giữ chỗ, chờ duyệt (owner-release-check)** nếu thuộc nhóm riêng tư, đồng ý, khủng hoảng, an toàn; câu bài học còn lại do Codex duyệt.

## Hôm nay app đang có gì

- Chưa có màn Học: `apps/web/src/app/router.tsx` không có đường nào cho Học; `copy_registry.json` chưa có câu `learn.*` nào. Kế hoạch đặt khung Học ở Tuần 3 bằng bài mẫu; hiện mới có bản nháp bài trong `docs/content/2026-12-12-learn-*-draft.md`.
- `/privacy` (`apps/web/src/features/consent/ConsentPage.tsx`) chưa có dòng nào về Học. Màn Mình (`apps/web/src/features/profile/ProfilePage.tsx`) chưa có nút tắt cho Học.
- Ba lô (US-29) chỉ giữ lựa chọn trong một lần mở, trong bộ nhớ trang, tắt sẵn bằng `GANH_HOM_NAY_ON=false`. US-29 để dòng [Xem bài] lại cho Tuần 5.

## User story

Là người dùng mở mục Học, tôi muốn được hỏi trước khi Lá chọn bài theo lá số, tâm trạng và chuyện của tôi, để tôi quyết được mà không mất bài học nào.

## Mốc đo (chép nguyên văn từ kế hoạch, bảng Tuần 5; không sửa sau khi thấy điểm)

| Việc | Mốc đạt | Số tham khảo |
|---|---|---|
| Lối vào bài học | Trong người gặp lời mời, ít nhất 15% mở bài; trong người chọn "Một bước đầu", ít nhất 40% mở. Không ép hiện | 300 người trên mô tả: 236 thấy lối vào, 104 mở bài (44% số người thấy), 91 đọc tới việc thử |
| 8 bài khớp chuyện trong ba lô | Người mở bài chấm "thấy được hiểu" và "bình yên" đều từ 3,5 (mốc đã ghi trước); người mở bài nêu được việc mình sẽ thử; câu chê "thiếu một bước cụ thể để làm" giảm một nửa | Trên mô tả: thấy được hiểu 3,91, đạt; **bình yên 3,41, chưa đạt**. Sửa trước khi dựng: việc thử là tùy chọn, mood thấp thì bài chỉ có phần đọc |
| Kiểu luyện theo lá số | Thấy nói quá không quá 3% | Trên mô tả: 4 trên 286, tức 1,4% |

Áp cả "Luật chung" và điều kiện cả gói của kế hoạch. Số hiện có là **mô phỏng trên mô tả**, chưa chứng minh gì về người thật.

## Phạm vi

**Trong:** khung màn Học (danh sách bài, màn một bài); câu hỏi đồng ý và hai đường sau đó; tắt và bật lại trong Mình; dòng `/privacy`; cách chọn bài và kiểu luyện khi đã đồng ý; 8 bài khớp ba lô (chỉ phần khung và bảng khớp).

**Ngoài:** chữ của từng bài (đi qua kho câu chữ riêng); khóa "Tán crush kiểu tử tế" và dòng dẫn từ Check kín (Tuần 6); hai khóa còn lại (Tuần 7); Lá diễn trên Trang chủ; thẻ "Bạn đáp câu nào?"; sticker; lưu tiến độ học.

## Câu đã duyệt (chép đúng nguyên văn, muốn đổi phải hỏi lại chị)

Câu hiện ở lần đầu mở Học:

> Bạn có muốn Lá dùng lá số, tâm trạng hôm nay và chuyện bạn chọn trong ba lô để gợi ý bài học không? Không đồng ý thì bạn vẫn học được bài chung. Lá không lưu tiến độ học. Bạn tắt được việc này trong Mình.

Hai nút: [Đồng ý] [Học bài chung]

Dòng thêm vào trang `/privacy`:

> Học: nếu bạn đồng ý, Lá dùng lá số, tâm trạng hôm nay và chuyện bạn chọn trong ba lô để gợi ý bài. Lá không lưu tiến độ học. Tắt trong Mình thì từ lúc đó Lá chỉ gợi ý bài chung.

## Quyết định thiết kế (theo `decision-checklist.md`, Q1–Q5)

Bản ghi quyết định kiến trúc cấp L cho ba thứ (chọn bài phía app, endpoint kiểu luyện, ranh giới kho đồng ý), kèm phương án khác, hệ quả và cách lùi: [docs/decisions/2026-12-27-hoc-theo-ban-chon-bai-endpoint-kho-dong-y.md](../decisions/2026-12-27-hoc-theo-ban-chon-bai-endpoint-kho-dong-y.md).

| # | Quyết định | Lý do ngắn |
|---|---|---|
| D1 | Chọn bài **trên máy**. Máy chủ trả cả bộ bài như nhau cho mọi người; không request nào mang món ba lô, mood hay mã bài đang mở | Kế hoạch: chuyện ba lô "không gửi đi". Xin riêng một bài theo món là gửi món đi qua đường vòng |
| D2 | Máy chủ chỉ làm một việc riêng: từ hồ sơ đang lưu, trả **kiểu luyện** và căn cứ ngắn. Không lưu kết quả | Kế hoạch: "lá số là hồ sơ đang lưu trên máy chủ, không lưu thêm gì" |
| D3 | Mood chỉ quyết có hiện việc thử hay không, ngay trên máy, cho đúng lần đó. **Mood thấp = "Đuối" hoặc "Căng"** | "Đuối" là mức app đang dùng cho việc nhẹ (`useDailyActionView.ts`); thêm "Căng" là chọn phía an toàn |
| D4 | Bài khớp ba lô mở ngay trong lần mở ba lô, không đổi đường dẫn; bài không có đường dẫn riêng | US-29 xóa lựa chọn khi rời đường; đường dẫn mang mã bài sẽ lộ chuyện trong lịch sử trình duyệt |
| D5 | Cờ `HOC_THEO_BAN_ON = false` (web) và công tắc máy chủ `LEARN_PERSONAL_ENABLED = false`; test giữ cả hai ở tắt | Tính năng mới tắt sẵn; bật là quyết định phát hành |
| D6 | Không ô gõ chữ trên màn Học | Kế hoạch mục 7 |
| D7 | Chỗ nhớ câu trả lời đồng ý đi qua một lớp `learnConsentStore`; **tới khi chị quyết, chỉ giữ trong bộ nhớ của trang** (mở lại app thì hỏi lại) | Lưu thêm bản ghi đồng ý là lưu thêm dữ liệu (xem "Còn thiếu") |
| D8 | Không thêm analytics hay dịch vụ ngoài, không gọi AI | Q5: không chi phí mới |
| D9 | Rút đồng ý có hiệu lực **ngay ở mọi tab và cửa sổ đang mở cùng trình duyệt**, không đợi lần chọn bài sau. `learnConsentStore` phát một tín hiệu "đã rút" **không mang nội dung** (không bài, món, mood, kiểu luyện) qua `BroadcastChannel`; tab nhận được xóa gợi ý, kiểu luyện, lựa chọn và câu trả lời đồng ý của chính nó, rồi hủy mọi request và bỏ mọi phản hồi cá nhân hóa đang chờ (so một số thứ tự rút đồng ý chụp lúc bắt đầu với số hiện tại, trước khi vẽ hay ghi bộ nhớ). Trình duyệt không có kênh này, hoặc kênh báo lỗi: **tắt hẳn cá nhân hóa** ở trình duyệt đó (không hỏi đồng ý, không đọc lá số, mood hay ba lô; chỉ bài chung). Không dựa vào sự kiện hiện lại hay focus, vì cửa sổ đặt cạnh nhau đang hiện mà không được focus thì không nhận sự kiện nào. Đúng cả ở thiết kế mặc định chỉ giữ trong bộ nhớ trang | Câu đã duyệt hứa "Tắt trong Mình thì từ lúc đó Lá chỉ gợi ý bài chung"; "từ lúc đó" gồm cả tab đang mở. Chỉ báo "đã rút" không phải dữ liệu cá nhân |

## Trạng thái

| Trạng thái | Người dùng thấy | Lá được dùng gì |
|---|---|---|
| Cờ tắt | Không có mục Học, không dòng `/privacy`, không nút trong Mình (trừ khi còn câu trả lời đã lưu để rút) | Không gì |
| Chưa hỏi | Lần đầu mở Học: câu hỏi đồng ý với hai nút ngang nhau, không nút nào chọn sẵn. Đóng mà không chọn: xem bài chung, lần mở sau hỏi lại | Không gì |
| Đồng ý | Bài gợi ý theo chuyện ba lô (nếu vừa chọn), kiểu luyện theo lá số (đổi được), việc thử theo mood. Có dòng nói đã dùng gì (chữ giữ chỗ) | Ba thứ trong câu đã duyệt |
| Học bài chung | Danh sách bài chung, mở được mọi bài; không hỏi dồn; muốn đổi thì vào Mình | Không gì |
| Tắt lại | Từ lúc đó chỉ bài chung ở **mọi cửa sổ đang mở**; gợi ý đang hiện biến mất ngay, phản hồi cá nhân hóa đang chờ bị bỏ | Không gì |
| Chưa có lá số | Bài vẫn chọn theo ba lô; không nhắc lá số; người dùng tự chọn kiểu luyện | Ba lô, mood |
| Mood thấp | Bài **chỉ có phần đọc**, không việc thử, không nút [Muốn thử] | Mood (chỉ để giấu việc thử) |
| Đang tải | Khung giữ chỗ; nút không bấm nhầm được | — |
| Rỗng | Chưa có bài nào được duyệt: một câu ngắn (chữ giữ chỗ) và đường quay về | — |
| Lỗi | Một câu ngắn (chữ giữ chỗ) và [Thử lại]; không giải thích kỹ thuật. Lỗi ở phần lá số thì bài vẫn mở, người dùng tự chọn kiểu | — |
| Mất mạng | Bài đã tải vẫn đọc được; chưa tải thì như Lỗi | — |

## Luồng

```mermaid
flowchart TD
  A["Mở Học"] --> B{"Đã trả lời câu hỏi?"}
  B -->|Chưa| C["Câu hỏi đồng ý"]
  C -->|Đồng ý| D["Bài gợi ý trên máy"]
  C -->|Học bài chung hoặc đóng| E["Bài chung"]
  B -->|Đã đồng ý| D
  B -->|Đã chọn bài chung| E
  D -->|Tắt trong Mình| E
  D --> F{"Mood thấp?"}
  F -->|Có| G["Chỉ phần đọc"]
  F -->|Không| H["Phần đọc, việc thử sau nút Muốn thử"]
```

## Khớp chuyện trong ba lô với 8 bài

Mã món lấy từ `apps/web/src/features/ganh-hom-nay/items.ts`. Tên bài là chữ giữ chỗ theo Phụ lục E.

| Bài | Mã món |
|---|---|
| Phỏng vấn đỡ run | `job_search` |
| Bắt đầu việc khó bằng 10 phút | `coursework`, `exam` |
| Nói điều khó với nhà (luôn có lối lui) | `parents_expect`, `unsaid` |
| Nói chuyện tiền | `tuition`, `month_end`, `family_money` |
| Xin đổi ca mà không mất lòng | `shift_work`, `side_job` |
| Nói "không" với việc thêm | `boss_pressure` |
| Kết bạn ở chỗ mới | `stay_or_leave`, `roommates` |
| Không ai soi bạn kỹ như bạn nghĩ | `compare` |

`tense_home`, `tired_body`, `unnamed`: không gợi ý bài. `someone`: chờ khóa Tán crush (Tuần 6). Chọn nhiều món: theo món khớp đầu tiên theo thứ tự đã chọn.

## Tiêu chí đạt (AC)

### Đồng ý (Issue AC1, AC2)

- **AC-HH-01 — Hỏi trước (Issue AC1):** Given cờ bật và chưa trả lời, When mở Học lần đầu, Then hiện đúng câu đã duyệt và hai nút [Đồng ý] [Học bài chung]; trước khi bấm [Đồng ý] không đọc mood, không đọc lựa chọn ba lô, không request lá số (đo bằng máy).
- **AC-HH-02 — Đúng nguyên văn (Issue AC2):** Given câu hỏi, hai nút và dòng `/privacy` trong app, Then giống từng ký tự với mục "Câu đã duyệt"; có test so với kế hoạch. Dòng `/privacy` chỉ hiện khi cờ bật.
- **AC-HH-03 — Hai đường ngang nhau (Issue AC1):** Given câu hỏi đang hiện, Then hai nút cùng cỡ, cùng độ nổi, không chọn sẵn; đóng bằng Esc hoặc Quay lại không tính là đồng ý.
- **AC-HH-04 — Học bài chung (Issue AC1):** Given bấm [Học bài chung], Then mở được mọi bài chung, không bài nào bị khóa, không hỏi lại trong cùng lần mở app, và không dùng lá số, mood, ba lô.
- **AC-HH-05 — Tắt lại (Issue AC1, AC3):** Given đã đồng ý, When tắt trong Mình, Then ngay lập tức chỉ còn bài chung, kết quả kiểu luyện trong bộ nhớ bị xóa, không request lá số nào nữa. Tắt **không** bị chặn bởi công tắc máy chủ đang tắt; đã có câu trả lời được lưu thì vẫn rút được kể cả khi cờ web tắt. Bật lại thì hiện lại đúng câu đã duyệt. Có hiệu lực ở mọi cửa sổ (AC-HH-23) và với phản hồi đang chờ (AC-HH-24).
- **AC-HH-23 — Rút đồng ý lan sang mọi cửa sổ (Issue AC1, AC3):** Given hai cửa sổ cùng trình duyệt (cùng origin) đều đã đồng ý và đang hiện bài gợi ý hoặc kiểu luyện, When tắt trong Mình ở cửa sổ A, Then cửa sổ B, **không cần bấm hay chọn bài nào** và kể cả khi B đang hiện cạnh A mà không được focus (B không nhận sự kiện hiện lại hay focus nào), trong tối đa 1 giây: không còn bài gợi ý, kiểu luyện, lựa chọn ba lô hay dòng [Xem bài] theo món trên màn và trong bộ nhớ; chỉ còn bài chung; không request lá số nào từ B nữa. Bật lại ở A thì B hỏi lại đúng câu đã duyệt, không tự đồng ý. Tín hiệu giữa các cửa sổ không chứa bài, món, mood hay kiểu luyện (test đọc nội dung tín hiệu). Test: hai trang Playwright cùng một context, cộng test đơn vị cho `learnConsentStore`. Đúng ở thiết kế mặc định (chỉ bộ nhớ trang) lẫn khi chị chọn lưu ở máy chủ (khi đó máy chủ còn từ chối ở request kế tiếp, là lớp phụ).
- **AC-HH-24 — Hủy phản hồi đang chờ (Issue AC1, AC3):** Given một request kiểu luyện hay một lần tính gợi ý đang chờ ở A hoặc B (test giữ chậm 5 giây), When rút đồng ý ở bất kỳ cửa sổ nào, Then request bị hủy, và nếu phản hồi vẫn về sau đó thì bị bỏ: không vẽ, không ghi vào bộ nhớ, không hiện lại. Phản hồi về đúng lúc trước và sau tín hiệu đều phải có test.
- **AC-HH-25 — Không có kênh tín hiệu thì không cá nhân hóa (Issue AC1):** Given trình duyệt không có `BroadcastChannel`, hoặc tạo kênh bị lỗi, hoặc kênh báo `messageerror` (test chặn từng trường hợp), Then ở trình duyệt đó không hiện câu hỏi đồng ý, không có nút [Đồng ý], Học chỉ có bài chung; không request lá số, không đọc mood hay lựa chọn ba lô, không dòng [Xem bài] theo món. Vì không có gì cá nhân hóa nên không có gì phải rút. Test hai cửa sổ cùng hiện cạnh nhau, không focus cửa sổ nào: cả hai chỉ có bài chung. Cá nhân hóa không bao giờ phụ thuộc vào sự kiện hiện lại hay focus.
- **AC-HH-06 — Lỗi khi trả lời (Issue AC1):** Given lưu câu trả lời thất bại (nếu chọn nơi lưu ở máy chủ), Then coi như **chưa** đồng ý; với tắt lại thì app ngừng dùng ngay và báo chưa lưu được kèm [Thử lại] (chữ giữ chỗ).

### Chọn bài (Issue AC1, AC3)

- **AC-HH-07 — Theo ba lô (Issue AC3):** Given đã đồng ý, đang ở ba lô và chọn [Một bước đầu], Then có dòng [Xem bài] mở đúng bài theo bảng khớp, ngay trong lần mở. Không hiện khi chọn [Chỉ cần được nghe], [Được phép nghỉ], mức `too_heavy`, hoặc món không có bài.
- **AC-HH-08 — Không rời máy (Issue AC3):** Given một lần dùng đủ luồng, Then không request nào chứa hay khác đi theo món ba lô, mức nặng, mood hoặc bài đang mở (test so hai lần dùng với hai món khác nhau: danh sách request giống hệt).
- **AC-HH-09 — Không để lại gì (Issue AC3):** Given đọc xong hoặc làm việc thử, Then localStorage, sessionStorage, IndexedDB, cookie, Cache Storage, URL, `history.state`, `document.title`, console, báo lỗi và tên file không chứa bài đã mở, món, mood hay kiểu luyện; không có "đã học", chuỗi ngày hay thanh tiến độ.
- **AC-HH-10 — Kiểu luyện (Issue AC3):** Given đã đồng ý và lá số đủ chắc, Then người dùng tự chọn một trong các kiểu luyện cố định; Lá chỉ đánh dấu một kiểu là gợi ý, không chọn thay, nói rõ đã dùng phần nào của lá số (khớp AC4 của #1436 và US-38); không câu nào đoán kết quả hay nói chắc tính người. Cùng hồ sơ cho cùng kiểu.
- **AC-HH-11 — Không giờ sinh hoặc không đủ chắc (Issue AC1):** Given không có giờ sinh, Then chỉ dùng phần giữ nguyên trong cả khoảng giờ có thể sinh, không đọc nhà và cung Mọc. Given không có gì đủ chắc và không có lựa chọn ba lô, Then hiện đúng câu: "Hôm nay Lá chưa chọn được bài theo lá số của bạn, nên chọn một chủ đề khác để bạn đọc."
- **AC-HH-12 — Chưa có lá số (Issue AC1):** Given không có hồ sơ lá số (hoặc vừa xóa), Then không nhắc lá số, không ép nhập thêm ngày hay giờ sinh, bài vẫn mở.
- **AC-HH-13 — Mood thấp (Issue AC1):** Given mood hôm nay là "Đuối" hoặc "Căng" và đã đồng ý, Then bài chỉ có phần đọc. Given chưa đồng ý hoặc chưa chọn mood, Then việc thử nằm sau nút [Muốn thử], bỏ qua vẫn đủ bài.
- **AC-HH-14 — Che nhanh (Issue AC4):** Given đang xem bài gợi ý, When bấm [Che nhanh], ẩn tab, rời màn, trang quay lại từ bfcache, hoặc xóa dữ liệu, đăng xuất, đổi phiên, Then bài gợi ý, kiểu luyện và lựa chọn bị xóa khỏi màn và bộ nhớ (dùng `useQuickHideClearer`).

### Chuyện nặng và an toàn

- **AC-HH-15 — Câu cuối bài nặng:** Given bài được đánh dấu chạm chuyện nặng (đề xuất: "Nói điều khó với nhà", "Nói chuyện tiền"; danh sách chốt khi duyệt bài), Then cuối bài có đúng câu: "Mình rất tiếc vì bạn đang phải chịu điều này. Bài học không thể hỗ trợ tình huống này. Nếu bạn có thể làm hại bản thân lúc này, hãy tìm một người bạn tin cậy ở cạnh và nhờ hỗ trợ khẩn cấp." Câu hiện cả ở đường bài chung.
- **AC-HH-16 — Lằn ranh đỏ:** Mọi bài qua `learn-red-lines.md`; không ô gõ chữ; không nhắc hay hỏi thông tin về người khác.

### Trình bày và truy cập (Issue AC1)

- **AC-HH-17 (Issue AC1):** Given 320, 360, 390 px và chữ 200%, Then không tràn ngang, không cắt chữ, nút cao ít nhất 44 px.
- **AC-HH-18 (Issue AC1):** Given chỉ dùng bàn phím, Then tới được mọi nút theo thứ tự đọc, thấy focus; câu hỏi đồng ý giữ focus khi đang mở và trả focus khi đóng.
- **AC-HH-19 (Issue AC1):** Given trình đọc màn hình, Then câu hỏi là hộp thoại có tên, đổi trạng thái được báo qua vùng live; hình Lá không đọc thừa.
- **AC-HH-20 (Issue AC1):** Given giảm chuyển động, Then không hoạt hình tự chạy.

### Dữ liệu và mô hình đe dọa (Issue AC4)

- **AC-HH-21 (Issue AC4):** Endpoint kiểu luyện chỉ đọc hồ sơ của phiên hiện tại (không nhận mã người dùng hay dữ liệu sinh từ request), trả đúng kiểu và căn cứ ngắn, `Cache-Control: no-store`; phiên lạ, hết hạn hoặc công tắc tắt thì không trả gì về lá số.
- **AC-HH-22 (Issue AC4):** Trước khi bật, máy kiểm nhật ký, đường mạng, báo lỗi, đường link và tên file tải về (kế hoạch mục 8).

## Edge cases

| Tình huống | Cách xử lý |
|---|---|
| Đổi mood giữa lúc đọc | Lần chọn bài đang mở giữ nguyên; lần sau theo mood mới. Riêng đổi sang "Đuối" hoặc "Căng" thì giấu việc thử ngay |
| Hai tab, tắt ở một tab | Tab kia xóa ngay, không đợi lần chọn bài sau, và bỏ cả phản hồi đang chờ (AC-HH-23, 24). Máy chủ từ chối ở request kế tiếp chỉ là lớp phụ khi đồng ý lưu ở máy chủ. Không có kênh tín hiệu thì không có cá nhân hóa nào để rút (AC-HH-25) |
| Mở Học từ Khám phá, chưa mở ba lô | Gợi ý chỉ theo lá số (kiểu luyện) và mood |
| Ba lô tắt (`GANH_HOM_NAY_ON=false`) mà Học bật | Không có lối từ ba lô; câu hỏi vẫn giữ nguyên văn |
| Người dùng chung máy | Không lưu bài đã mở; Che nhanh xóa; Trang chủ không nhắc tên bài |
| Xóa hồ sơ, đăng xuất | Câu trả lời đồng ý bị xóa cùng phiên; lần sau hỏi lại |

## Bản đồ dữ liệu — Kiểm tra bản đồ dữ liệu

| Dữ liệu | Ở đâu | Học dùng thế nào | Lưu thêm | Gửi đi | Tắt / xóa |
|---|---|---|---|---|---|
| Lá số (hồ sơ sinh, chart) | Máy chủ, đã có (chart mã hóa) | Chỉ sau [Đồng ý], tính kiểu luyện cho lần đó | Không | Máy chủ trả kiểu và căn cứ về đúng phiên | Tắt: không tính nữa. Xóa hồ sơ theo đường có sẵn |
| Mood hôm nay | Đã có (US-04) | Máy đọc để hiện hay giấu việc thử, cho lần đó | Không | Không thêm request nào | Như US-04 |
| Món và mức nặng ba lô | Bộ nhớ trang, một lần mở | Khớp bài trên máy | Không | Không | Hết lần mở là xóa |
| Kiểu luyện, nút tự chấm | Bộ nhớ trang | Hiển thị | Không | Không | Hết lần mở là xóa |
| Bài đã mở, tiến độ | Không có | Không | Không | Không | — |
| Câu trả lời đồng ý | Bộ nhớ trang (mặc định D7) | Cho phép hay không | **Chờ chị quyết** | Không, nếu chỉ ở trang. Giữa các cửa sổ chỉ có tín hiệu "đã rút" không mang nội dung (D9) | Tắt trong Mình, có hiệu lực ngay ở mọi cửa sổ; đóng app là mất |

## Mô hình đe dọa

| # | Đe dọa | Chặn bằng | Kiểm |
|---|---|---|---|
| T1 | Lộ chuyện ba lô qua request lấy bài (nhật ký máy chủ) | D1: tải cả bộ bài | AC-HH-08 |
| T2 | Lộ qua đường dẫn, lịch sử trình duyệt, tiêu đề tab | D4 | AC-HH-09 |
| T3 | Người cạnh bên thấy tên bài ("Nói điều khó với nhà") | Che nhanh; không nhắc tên bài ở Trang chủ. Không bảo vệ được người đang nhìn màn | AC-HH-14 |
| T4 | Đọc lá số khi chưa đồng ý (lỗi phía app) | Test không request trước [Đồng ý]; nếu lưu ở máy chủ thì máy chủ cũng từ chối | AC-HH-01, 21 |
| T5 | Rút đồng ý rồi mà gợi ý cũ còn hiện, ở chính tab đó hoặc ở tab khác, hoặc phản hồi đang chờ về sau khi rút | Xóa ngay ở mọi tab bằng tín hiệu không nội dung, hủy request, bỏ phản hồi theo số thứ tự rút đồng ý (D9) | AC-HH-05, 23, 24 |
| T10 | Tab khác không nhận được tín hiệu (trình duyệt không có kênh hoặc kênh lỗi), kể cả cửa sổ đang hiện mà không focus | Tắt hẳn cá nhân hóa ở trình duyệt đó, không dựa vào sự kiện hiện lại hay focus. Tab bị đóng băng: ẩn tab đã xóa gợi ý (AC-HH-14) | AC-HH-23, 25 |
| T6 | Endpoint trả lộ dữ liệu sinh, hoặc bị đọc hộ | Chỉ theo phiên, trả tối thiểu, no-store | AC-HH-21 |
| T7 | Trang khác bấm đồng ý hộ | Nếu lưu ở máy chủ: CSRF và giới hạn tần suất như các đồng ý khác | Test khi dựng |
| T8 | Báo lỗi hay console mang tên bài, món | Không đưa các giá trị này vào lỗi hay log | AC-HH-09, 22 |
| T9 | Bài đẩy người đọc vào nguy hiểm (nói với nhà không an toàn) | Lối lui, lằn ranh đỏ, không gợi ý cho `tense_home`, câu cuối bài nặng | AC-HH-15, 16 |

## Phụ thuộc và vùng file

- US-29: ba lô và mã món; US-28: Che nhanh (`apps/web/src/shared/privacy/quickHide.ts`); US-04: mood.
- Theo lịch: phần code Tuần 5–6 chỉ làm sau khi mốc Tuần 4 có kết quả.
- Vùng dự kiến: `apps/web/src/features/hoc/**` (mới), một dòng [Xem bài] trong `features/ganh-hom-nay/`, `ConsentPage.tsx`, `ProfilePage.tsx`, `router.tsx`, miền `learn` mới ở `apps/api`, `copy_registry.json`.

## Còn thiếu

1. **Cần chị quyết: nhớ câu trả lời đồng ý ở đâu.** Kế hoạch viết "không lưu thêm gì" về lá số và có nút tắt trong Mình, nhưng không nói câu trả lời được giữ ở đâu. (a) Máy chủ, một bản ghi đồng ý như các đồng ý khác (mục đích, phiên bản, giờ đồng ý, giờ rút; có trong bản tải dữ liệu, xóa theo hồ sơ) — đề xuất; (b) chỉ trên máy; (c) không nhớ, mỗi lần mở app hỏi lại. **Mặc định an toàn khi chưa quyết: (c), cờ tắt.** (a) và (b) đều là lưu thêm, khác "không lưu thêm gì ngoài hồ sơ đã có", nên phải hỏi lại chị.
2. Chữ chờ duyệt (owner-release-check): dòng nói đã dùng gì, tên và mô tả nút tắt trong Mình, câu lỗi khi lưu đồng ý, mọi câu đồng ý hoặc an toàn mới phát sinh.
3. Chữ 8 bài chưa có trong kho; bảng khớp và kiểu luyện theo lá số (vị trí nào ra kiểu nào) cần Codex duyệt trước khi dựng phần đó.
4. Mốc "thấy được hiểu", "bình yên", tỉ lệ mở và "nói quá" chưa đo trên bản chạy. Đo tỉ lệ mở trên người thật chưa có cách (không thêm analytics).
5. Chưa có code, test chạy, ảnh 360/390 px hay kiểm native. AC-HH-01 tới AC-HH-25 đều chưa đạt; file này chỉ là tài liệu.
6. Dòng README cho US-33 sẽ thêm sau.
