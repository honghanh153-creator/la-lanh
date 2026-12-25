# Hợp gu: khi chưa rõ lời đồng ý đã được ghi hay chưa

- Ngày ghi: 30.11.2026. PR: #800 (web, nhánh `agent/claude/hop-gu-date-only-web`).
- Phạm vi: hai trang người được mời bấm đồng ý — trang link mời một ô ngày sinh (`PublicRadarPage`) và trang `/radar/continue` (`RadarContinuePage`).
- Trạng thái: **đã làm trong code** (commit `8d17903a`). Chưa có Codex duyệt trên head hiện tại.

## Ghi chú trung thực về bản ghi này

Bản ghi này viết **sau khi code đã sửa**. Lúc sửa không có bản ghi lựa chọn nào; trước hôm nay chỉ có spec §1b và `docs/legal/store-privacy-data-map.md`. Các lựa chọn bên dưới là đánh giá tại thời điểm ghi, không phải biên bản của một buổi quyết định đã diễn ra, và không ai duyệt trước. Đây không phải lời duyệt của owner hay của Codex.

## Vấn đề

Bấm đồng ý là một lệnh ghi: máy chủ ghi lời đồng ý rồi tính kết quả. Có những lần trình duyệt không nhận được câu trả lời rõ: mất mạng, quá giờ, máy chủ báo lỗi 5xx, hoặc phiên trong trình duyệt đổi sau khi câu trả lời đã đọc xong. Khi đó lời đồng ý **có thể đã được ghi**.

Trước khi sửa, mỗi trang chỉ nhìn lỗi của lần bấm gần nhất. Nếu người dùng bấm lại và lần này máy chủ từ chối rõ ràng (4xx), trang hiện "lời đồng ý chưa được ghi lại" và mất lối đi kiểm tra, rút lại — trong khi lần bấm trước có thể đã ghi thật. Đây là rủi ro về quyền riêng tư: người dùng tin là chưa đồng ý và không biết mình có thể rút.

## Các lựa chọn

| | Lựa chọn | Được | Mất |
|---|---|---|---|
| A | Giữ như cũ: mỗi trang xét lỗi của lần bấm gần nhất | Không đổi gì | Lỗi ở trên còn nguyên |
| B | Một hook chung nhớ "chưa rõ" theo từng mã lời mời; một lời từ chối đến sau không xoá được trạng thái đó | Chỉ đổi web, không đổi API, không thêm dữ liệu; hai trang dùng chung một luật | Trạng thái "chưa rõ" có thể còn hiện dù thực tế chưa ghi gì (an toàn nhưng hơi thừa); vẫn dựa vào việc 4xx luôn do chính máy chủ trả |
| C | Đổi phía máy chủ: khoá chống gửi trùng, hoặc mã riêng cho "đã ghi rồi, đang gửi lại", hoặc một lệnh hỏi trạng thái | Trình duyệt biết chắc, không phải đoán | Đổi hợp đồng API, cần migration/test phía API, vượt phạm vi PR web này |
| D | Sau lỗi không rõ, trang tự kiểm tra lại lời mời | Người dùng không phải bấm thêm | Thêm một lệnh gọi tự động ngay sau lỗi mạng (dễ lỗi tiếp); chưa làm |

## Chọn B

- `isAcknowledgedRefusal` (`apps/web/src/shared/api/client.ts`): chỉ coi là "máy chủ đã từ chối, chưa ghi gì" khi lỗi là 4xx có mã, và mã đó không phải `SESSION_CHANGED` (lỗi này do trình duyệt tự phát hiện sau khi đã đọc câu trả lời).
- `useRadarAcceptOutcome(requestId)` (`apps/web/src/features/radar/radarAcceptOutcome.ts`): mọi lần bấm thất bại mà không phải từ chối rõ ràng thì đánh dấu "chưa rõ" cho đúng mã lời mời đó. Dấu này ở lại tới khi trang rời lời mời đó.
- Hai trang: khi "chưa rõ" thì không hiện câu "chưa được ghi lại"; trang link mời giữ nút "Kiểm tra lại", trang `/radar/continue` giữ lối sang "Kết quả bạn đã nhận" — nơi rút lại được.
- Không đổi câu chữ: các câu đang hiện đều là câu đã có sẵn. Không thu thêm dữ liệu, không thêm lệnh gọi mạng, không ghi log mới.

Lý do: B chặn được lỗi ngay trong PR này với thay đổi nhỏ nhất, và nghiêng về phía an toàn (thà báo "chưa rõ" thừa còn hơn báo "chưa ghi" sai). C chắc hơn nhưng là việc API riêng; D có thể làm sau.

## Quay lại

- Sửa này chỉ ở web, không có migration, không có dữ liệu mới. Quay lại = revert commit `8d17903a`. Khi đó lỗi ở mục "Vấn đề" trở lại, nên chỉ revert khi sửa này gây lỗi nặng hơn.
- Trang một ô ngày sinh chỉ hiện khi máy chủ trả `invite_first` bật kèm đủ bốn câu đã duyệt. Tắt công tắc đó là cách gỡ trang này mà không cần phát hành web. Bản ghi này không kiểm giá trị công tắc trên máy chủ thật.

## Bằng chứng và phần còn mở

- Test: `radarAcceptOutcome.test.tsx`, 15 test (8 trang link mời, 6 trang continue, 1 hook), chạy client thật, chỉ giả `fetch`.
- Tác giả báo: đem hai file trang về bản trước khi sửa thì 4 test đỏ, 11 xanh. Người phản biện độc lập **không kiểm lại được** con số này.
- Ảnh 390px: thêm ba màn vào bộ ảnh CI `ui-screens` (`apps/web/tests/screens/key-screens.spec.ts`, màn 14–16): thẻ "Đây là một lời mời khác", trạng thái chưa rõ ở `/radar/continue`, trạng thái chưa rõ ở trang một ô. Dữ liệu giả; bốn câu của trang một ô là chữ thử, ghi rõ "(Chữ thử)". Ảnh chỉ có khi job CI chạy xong trên head mới; kết quả ghi ở comment bàn giao trên PR, không ghi ở đây.
- Phản biện độc lập trên `8d17903a`: không có P1/P2, ba ghi chú P3, đều **chưa xử lý** trong PR này:
  1. Hook chỉ có một ô nhớ. Ở mức hook, lỗi đến muộn của lời mời A có thể ghi đè sau khi lời mời B bắt đầu. Hai trang hiện không đi tới được tình huống này (trang link mời dựng lại theo mã lời mời; trang continue chặn bằng thẻ "lời mời khác" trước khi có nút đồng ý).
  2. **Chưa kiểm chứng**: nếu một lớp trung gian (proxy, cổng) trả 4xx sau khi máy chủ đã ghi, web sẽ hiểu là từ chối rõ ràng. Muốn hết rủi ro này cần lựa chọn C.
  3. Giao diện: sau khi "chưa rõ", một lần gửi lại bị 422 không hiện câu báo sai ngày; bấm "Kiểm tra lại" mà lời mời vẫn còn chờ thì trạng thái "chưa rõ" vẫn hiện.
- Chưa làm: kiểm trên trình duyệt thật ngoài CI; kiểm với máy chủ thật.

## Nguồn

- `docs/foundation/la-lanh-radar-hop-gu-spec.md` §1b.
- `docs/legal/store-privacy-data-map.md`.
- Code và test nêu ở trên, tại commit `8d17903a` và head `fc7f7b4b`.
