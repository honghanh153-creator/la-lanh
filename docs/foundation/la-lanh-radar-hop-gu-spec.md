# Lá Lành — Radar hợp gu 1:1

**Status:** Active MVP scope  
**Version:** `radar-authorized-input-v1` / `radar-pair-v1` / `radar-result-v2` / `radar-readable-v2` (from 29/10/2026; stored `radar-living-dossier-v1` results stay as they are)  
**Product decision:** Check kín bằng dữ liệu do người dùng tự nhập là flow chính. Lời mời tự nhập là fallback khi người dùng chưa được phép nhập hộ. Pool matching/Vòng Ghép chưa thuộc scope này.

## 1. Product promise

Radar giúp một người hiểu tương tác với người họ đã biết: chỗ dễ nói chuyện, dễ rung động, nhịp hành động hợp nhau và chỗ dễ cấn. Từ `radar-readable-v2` (29/10/2026, phản hồi owner) Radar mở đầu bằng **một bậc có tên theo ngữ cảnh** kèm một câu lý do, ba mảng theo ngữ cảnh (hợp / cân bằng / cần để ý / chưa rõ) và vài đoạn ngắn; không hiển thị con số. Bậc xếp theo thứ hạng so với phân bố tham chiếu tổng hợp cố định, không phải xác suất thành công. Radar không kết luận soulmate/red flag/định mệnh và không suy ra ý định, cảm xúc hoặc độ an toàn của người kia. (Bài cũ `radar-living-dossier-v1` hiển thị ba chỉ báo 0–100 cho tới khi hết hạn.)

**“Check kín” nghĩa là:** Lá Lành không gửi link/thông báo cho người kia, không tạo hồ sơ cho họ và không đưa họ vào pool. “Kín” không có nghĩa là được phép dùng lén dữ liệu. Người nhập phải xác nhận người kia đã cho phép dùng thông tin sinh cho mục đích này.

## 1a0. Owner AR1 + AT1 (21.11.2026, lời owner: "ar1, at1"), thay các phần dưới khi khác ý

- **Trạng thái công tắc sau khi gộp với nhánh chung (03.12.2026):** `radar_weekly_pairs = false` và `radar_share_card_links = false` khi phát hành. Owner đã duyệt câu và muốn bật (AT1, AV1), nhưng các điều kiện bật ghi ở §1d, §1e và data map (mục "Hợp gu share card delta", "Hợp gu weekly pair delta") chưa xong. Mã của ô AR1, câu đã duyệt và các đường xoá bên dưới có sẵn; chỗ nào bên dưới ghi "bật khi phát hành" thì đọc là "bật khi các điều kiện đó xong và owner bật".
- **AR1:** lối vào **duy nhất** của "Hai bạn tuần này" là một ô riêng trên trang lời mời một ô, **người được mời tự tick**, mặc định không tick. Câu đã duyệt nguyên văn (`privacy.radar.weekly.recipient-optin`): "Giữ ngày sinh của tôi, đã mã hoá, tối đa 90 ngày để hai bạn xem phần mỗi tuần. Tôi xoá được bất cứ lúc nào." Không tick thì không giữ gì và cặp đó không có phần mỗi tuần. Người gửi không còn cách nào giữ ngày sinh của ai (`keep_weekly` trên check riêng luôn 422).
  - API: `GET /v1/public/radar/{token}` trả `weekly_offer` (công tắc bật, câu đã duyệt, người gửi còn dưới 5 cặp); `POST /v1/public/radar/current/accept-date` nhận `keep_weekly` (mặc định `false`). Hết chỗ giữa lúc xem và lúc gửi thì vẫn ra kết quả nhưng **không giữ** (giữ ít hơn điều người kia cho phép là an toàn).
  - Xoá: người gửi bấm tắt trên Hôm nay; người được mời rút kết quả (biên nhận, phiên, hoặc link) thì cặp bị xoá cùng (`request_id`); sau khi kết quả 30 ngày đã hết hoặc bị xoá, **link mời vẫn xoá được cặp** cho đủ 90 ngày (`invite_token_hash`, cùng HMAC với `token_hash`; migration 0046). Hàng hết hạn bị xoá hẳn mỗi lần job dọn chạy (`scripts.cleanup_expired`, 6 giờ một lần; → `radar.retention.purge_expired_keepsakes`, cả link xem thẻ hết hạn).
  - Phiên bản đồng ý lưu theo cặp: `radar-weekly-recipient-v1`.
- **AT1:** câu về link xem thẻ đã duyệt nguyên văn (`privacy.radar.cards.privacy-page`), nằm trong khối "Thẻ Hợp gu" ở trang quyền riêng tư, sau "Hai bạn tuần này", trước "Tải bản sao dữ liệu". `radar_share_card_links = true` khi phát hành.
- **Owner AV1 (21.11.2026, lời owner: "av1"): `radar_weekly_pairs = true` khi phát hành.** Ba câu thay đã duyệt nguyên văn: (A) `privacy.radar.weekly.privacy-page` trong khối "Hai bạn tuần này" ở trang quyền riêng tư (thay `optin-help`); (B) `privacy.radar.invite-first.recipient-body` trên trang lời mời ("…Lá chỉ lưu lại nếu bạn tự chọn ô giữ ngày sinh bên dưới."); (C) `privacy.radar.invite-first.owner-invite-body` ở bước 1 trang đầu và trang mời ("…trừ khi chính người ấy chọn giữ để hai bạn xem phần mỗi tuần…"). Câu cũ và `privacy.radar.weekly.optin-label` (không màn nào dùng) đã bỏ khỏi registry. Test giữ nguyên văn: `tests/radar/test_weekly.py::test_av1_replacements_are_owner_approved_word_for_word`, `ConsentPage.test.tsx`, `RadarLandingPage.test.tsx`.
- ~~Mục AV (21.11.2026, mặc định AV3): `radar_weekly_pairs = false` khi phát hành.~~ (đã thay bằng AV1 ở trên) Hai câu đã duyệt vẫn nói ngày sinh không được lưu: `privacy.radar.invite-first.recipient-body` ("…không lưu lại…", ngay trên ô của AR1) và `privacy.radar.invite-first.owner-invite-body` ("…Lá không lưu ngày sinh đó…", trang đầu và trang mời). Khi người được mời tick, hai câu này sai. Công tắc tắt thì trang lời mời không hiện ô (`weekly_offer = false`), `keep_weekly = true` bị từ chối (422), không giữ gì, Hôm nay không có thẻ tuần. Mã ô AR1 giữ nguyên. Bật lại khi owner duyệt ba câu thay (trang quyền riêng tư, trang lời mời, bước mời). Thẻ (AT1) và phần còn lại của AP2/AQ1 không đổi.
- Merge `main` và deploy vẫn cần lệnh phát hành riêng của owner.
- **Quyết định kiến trúc (các cách đã so, cách chọn, đường quay lại):** `docs/decisions/2026-12-04-hop-gu-dong-y-va-luu-giu-cap-tuan.md`.

## 1a. Owner AP2 + AQ1 (21.11.2026), thay các phần dưới khi khác ý

- **AP2:** bỏ hẳn ô tick "người này đã đồng ý" ở **mọi** lối, kể cả "Check kín" đang chạy. Hợp gu chỉ đọc một cặp khi người kia **tự nhập ngày sinh qua link** (lời mời một ô). `POST /v1/radar/private-checks` trả `410 RADAR_PRIVATE_CHECK_RETIRED` (`radar_self_attested_checks = false`, chỉ test bật để dựng kết quả); kết quả cũ vẫn mở và xoá được tới khi hết hạn (tối đa 24 giờ). `/radar/start` thành trang mời: câu 1–2 đã duyệt, nút "Gửi link mời", lịch sử kết quả cũ. Câu đã duyệt nguyên văn: 1, 2, 5–9 (`privacy.radar.invite-first.*`); câu 3–4 (chữ của ô tick) đã bỏ khỏi registry. Câu 5 đã duyệt nhưng hiện không có màn nào dùng.
- **AQ1:** bật thẻ chia sẻ; công tắc link xem thẻ (`radar_share_card_links`) để **tắt** khi phát hành tới khi owner duyệt câu cho trang quyền riêng tư về link xem thẻ (thẻ ảnh trên máy vẫn bật); và "Hai bạn tuần này" (3 câu `privacy.radar.weekly.*` đã duyệt, giữ ngày sinh người kia đã mã hoá tối đa 90 ngày). Owner muốn bật, nhưng công tắc `radar_weekly_pairs` để **tắt** khi phát hành: các điều kiện bật ở §1e và ở data map (mục "Hợp gu weekly pair delta": người kia tự đồng ý, đường để người kia hỏi và xoá, bản xuất dữ liệu, hồ sơ đánh giá tác động) chưa xong (phần "người kia tự đồng ý" đã có ở 1a0, AR1). Lời mời một ô (`radar_invite_first_consent`) mặc định bật cho bản phát hành; merge `main` và deploy vẫn cần lệnh riêng của owner.
- **Đã trả lời ở 1a0 (AR1):** lối vào của "Hai bạn tuần này". Lối duy nhất trước đây là form check riêng (đã bỏ); trang lời mời nói với người kia "không lưu lại", nên chưa có chỗ hợp lệ để giữ ngày sinh. Đề xuất: người kia tự chọn giữ trên trang lời mời bằng một câu mới do owner duyệt.
- Trang đầu bỏ các câu không còn đúng ("không cần nhắn hay báo cho người ấy", thẻ "Không ai bị báo", khối "Không báo cho người ấy, nhưng vẫn cần họ cho phép"); bước 1 dùng câu 2 đã duyệt. Trang quyền riêng tư bỏ khối "Radar xem riêng", giữ nguyên văn bốn câu lưu trữ còn đúng trong khối "Hợp gu lưu gì", thêm khối "Hai bạn tuần này" bằng câu AQ1 số 2.

## 1b. AL1: chỉ cần ngày sinh (owner duyệt 20.11.2026)

Owner chọn AL1 sau thử 100 người giả (34–45/100 tới được kết quả vì thiếu giờ sinh của chính mình hoặc nơi sinh của người kia; chỉ cần ngày sinh thì 96/100).

- **Ngữ cảnh:** Crush / Bạn bè / Đồng nghiệp / Người yêu / Gia đình (`crush`, `friend`, `coworker`, `partner`, `family`). `someone` vẫn nhận ở API cho kết quả và client cũ. `coworker` và `family` chưa có bảng chữ riêng: mỗi câu đọc `radar.<context>.<path>` trong copy registry khi câu đó đã duyệt, còn khi đang chờ thì dùng câu đã duyệt của `someone` (`FALLBACK_CONTEXTS`).
- **Cơ sở đọc (`basis`).** Một cặp được đọc ở mức thấp hơn của hai người. Nếu một bên chỉ có ngày sinh (hồ sơ của chủ không có giờ + nơi sinh, hoặc người kia chỉ có ngày sinh), cả hai được đọc **chỉ từ ngày sinh**: lá số lúc 12:00 trưa giờ Việt Nam, `TimePrecision.UNKNOWN`, bỏ Mặt Trăng, các góc dính Mặt Trăng, nhà và góc trục; engine chỉ giữ góc chiếu đúng suốt cả ngày (`DATE_DOMAIN_HALF_WIDTH_DAYS`). Giờ và nơi sinh của người kia, nếu có nhập, khi đó không được dùng. Kết quả có `metadata.basis = "date_only"` và `metadata.basis_note = "Dựa vào: ngày sinh của hai bạn."` (cùng câu đó cũng nằm ở `metadata.precision_note`, vì bản web đang chạy chỉ hiện trường này), xếp bậc theo phân bố riêng `radar-tier-ref-date-v1` (2.000 cặp tổng hợp đều chỉ có ngày sinh). Giới hạn: ngày sinh được hiểu theo lịch Việt Nam; người sinh ở múi giờ xa có thể lệch một ngày ở vài góc chiếu sát biên.
- **Không chặn chủ chỉ có ngày sinh.** Tạo lời mời và check riêng chỉ cần chủ có hồ sơ ngày sinh; khóa nguồn lá số khi đọc theo ngày sinh không đòi `profile_level = 3`.
- **Đồng ý (lời mời là lối chính).** Lối chính là link mời một ô: người kia tự nhập ngày sinh của họ và đồng ý (`POST /v1/public/radar/current/accept-date`, `consent_version = radar-pair-date-v1`), không cần phiên hay hồ sơ; ngày sinh chỉ ở bộ nhớ một lần tính, không lưu; người kia giữ kết quả bằng receipt HttpOnly và rút được như mọi kết quả đã đồng ý. Lối tick tự xác nhận thành lối phụ; nhập **chỉ ngày sinh** của người kia cần lời xác nhận mới `radar-authorized-input-v2` ("chỉ tick khi đã hỏi"). Hai lối này dùng câu chữ quyền riêng tư mới, chỉ owner duyệt: câu nằm trong registry ở trạng thái chờ (`privacy.radar.invite-first.*`, `consent_drafts.py`). Chúng chỉ mở khi **cả hai** điều kiện đúng: `radar_invite_first_consent = true` và mọi câu đã được owner duyệt. Mặc định tắt; `GET /v1/public/radar/consent-options` cho web biết màn nào được hiện và trả đúng các câu đã duyệt.
- **Phạm vi từng lời đồng ý.** `radar-authorized-input-v2` chỉ xác nhận **ngày sinh** của người kia: API từ chối (422) nếu gửi v2 kèm giờ hoặc nơi sinh, và form đổi sang lời xác nhận đầy đủ `radar-authorized-input-v1` (bỏ tick cũ, phải tick lại) ngay khi chủ thêm giờ hoặc nơi sinh. `radar-pair-date-v1` chỉ dùng cho người được mời tự nhập ngày sinh của chính họ; ngày đã gõ và tick đồng ý không được giữ lại khi trang chuyển sang một lời mời khác.
- **Khi không rõ đã ghi hay chưa.** Nếu bước đồng ý mất mạng hoặc máy chủ lỗi, trang không nói "chưa ghi nhận": lời đồng ý có thể đã được ghi. Trang mời người dùng kiểm tra lại (mở lại link → trang "Link này không còn mở lời mời" có nút rút; hoặc "Kết quả bạn đã nhận"). Chỉ khi máy chủ trả lời từ chối (4xx) trang mới nói lời đồng ý chưa được ghi.
- **Dữ liệu trước/sau AL1** (người được mời không hồ sơ, không phiên; lối chủ nhập ngày sinh; lưu gì, bao lâu, quyền rút; khai báo store): bảng ở `docs/legal/store-privacy-data-map.md`, mục "Radar hợp gu release delta".
- Khi lối mới còn tắt: người được mời vẫn đi đường cũ (tạo hồ sơ rồi đồng ý), nhưng chỉ cần hồ sơ ngày sinh; check riêng vẫn cần ngày sinh + nơi sinh của người kia (giờ có thể "Không rõ giờ") và lời xác nhận cũ. Chủ chỉ có ngày sinh thì check riêng trả 409 và đi lối mời: cặp của họ được đọc theo ngày sinh, nên Lá không thu giờ và nơi sinh của người kia chỉ để bỏ đi.

- **Web (AL1).** Năm nút ngữ cảnh; tên gọi không bắt buộc (để trống thì lịch sử ghi tên ngữ cảnh). `/radar/invite` không chặn chủ chỉ có ngày sinh. Kết quả hiện `basis_note` cạnh tiêu đề. Khi `consent-options` trả `invite_first`, `/radar/start` mở đầu bằng khối mời (nút "Gửi link mời"), form phụ chỉ cần ngày sinh, giờ và nơi sinh nằm trong "Thêm giờ và nơi sinh (không bắt buộc)" (ẩn hẳn khi chủ chỉ có ngày sinh), tick dùng câu owner đã duyệt; `/radar/i/:token` thành trang một ô ngày sinh rồi sang `/radar/receipt`. Khi tắt: form cũ, và chủ chỉ có ngày sinh thấy cổng thêm giờ cùng lối "Mời họ tự nhập".

## 1c. "Hỏi về hai bạn" (hướng B, AL1)

- Chủ kết quả (owner, còn hạn) chọn một câu hỏi viết sẵn; không có ô gõ chữ, không gọi AI ngoài, không lưu gì. `GET /v1/radar/results/{id}/ask` trả các câu hỏi; `GET /v1/radar/results/{id}/ask/{question_id}` trả câu trả lời (`radar-ask-v1`), cả hai owner-bound, `no-store`.
- Câu hỏi theo nhóm quan hệ (crush/partner → `close`, friend/someone → `friend`, coworker → `work`, family → `family`) × chủ đề (`message`, `timing`, `together`, `direct`) và một câu `mind` ("Người ấy có thích mình không?" và tương tự).
- Câu trả lời lấy từ mức của các theme trong lớp "Vì sao" của chính bản đọc đã lưu: theme cần để ý được ưu tiên, rồi theme hợp, rồi theme vừa; không có theme nào thì dùng câu "gợi ý chung". Dòng "Vì sao" chỉ nói về hai người, không nhận xét người kia (ghi chú của bài thử 20.11). Câu `mind` luôn là câu từ chối mẫu kèm một câu để hỏi thẳng.
- Mọi câu nằm trong registry (`radar.ask.*`) ở trạng thái chờ; một câu hỏi chỉ hiện khi mọi câu nó có thể hiện đã được duyệt. Web ẩn cả khối khi chưa có câu hỏi nào.
- Không có "Lưu câu này" như bản mock: lưu là giữ dữ liệu sau 24 giờ; thay bằng "Chép câu này" trên máy.

## 1d. Thẻ chia sẻ (hướng C, nửa đầu, AL1)

- **Thẻ ảnh (bật):** vẽ trên máy người dùng bằng bộ vẽ thẻ có sẵn; có tên bậc, một câu (tiêu đề bản đọc), quan hệ và dòng đã duyệt "Không kèm ngày / giờ / nơi sinh". Mặc định **không** có tên; chỉ khi chủ tick "Hiện chữ cái đầu của tên" mới có chữ cái đầu ("Bạn × M."). Không gửi gì lên máy chủ.
- **Link xem thẻ (tắt, `radar_share_card_links`):** `POST /v1/radar/results/{id}/cards` (owner, CSRF) tạo link `/radar/the/<token>` (token 256 bit, chỉ lưu HMAC); bản chụp (`radar-card-v1`: context, tier, line, initial) mã hoá AES-GCM, hạn = hạn kết quả, tối đa 5 link đang mở mỗi kết quả, thu hồi bằng `POST /v1/radar/cards/{id}/revoke`. Xoá kết quả, rút kết quả hoặc xoá dữ liệu khách đều xoá link (FK cascade và xoá trực tiếp). `GET /v1/public/radar/cards/{token}` trả `no-store`, `no-referrer`, `noindex`; mọi trường hợp từ chối là một 404. Web `/radar/the/*` có header tương tự trong `_headers`. Bảng `radar_share_cards` (migration 0044) bật RLS, thu quyền `anon`/`authenticated`.
- Link là chia sẻ một bản tóm tắt về hai người cho bất kỳ ai cầm link, nên là thu dữ liệu/chia sẻ mới (R2 loại 4): làm sẵn và để tắt. Câu cho trang quyền riêng tư đã được owner duyệt (AT1, 21.11.2026, xem 1a0); các điều kiện bật còn lại ở data map chưa xong.
- **Sau khi khôi phục bản sao lưu:** thu hồi link ghi một dòng `radar_card_revoked` vào sổ xoá trong cùng giao dịch; phát lại sổ giữ link đã thu hồi ở trạng thái thu hồi, và phát lại `radar_withdrawn` / `radar_deleted` xoá luôn các thẻ của kết quả đó trong bản khôi phục.
- **Trang xem thẻ:** khi máy chủ từ chối (404), trang ẩn thẻ đã hiện, bỏ bản đang giữ trong bộ nhớ và không hỏi lại.
- **Bảng dữ liệu riêng tư và điều kiện bật link:** `docs/legal/store-privacy-data-map.md`, mục "Hợp gu share card delta".

## 1e. "Hai bạn tuần này" (hướng C, nửa sau, AL1; lối vào theo AR1 ở 1a0; công tắc còn tắt)

- Giữ một cặp lâu hơn 24 giờ là thu dữ liệu cá nhân mới (R2 loại 4), nên chỉ mở khi `radar_weekly_pairs = true` **và** owner đã duyệt mọi câu `privacy.radar.weekly.*` (`privacy-page`, `home-note`, `recipient-optin`). Không tick thì **Không**.
- ~~Chủ chọn giữ ngay trên form check riêng~~ (bỏ theo AP2/AR1): chỉ người được mời tự tick trên trang lời mời (1a0). Lá lưu **chỉ ngày sinh** của người kia (không giờ, không nơi) và tên gọi, đều mã hoá AES-GCM, cùng quan hệ; bảng `radar_weekly_pairs` (migration 0045, RLS; hai cột `request_id` và `invite_token_hash` ở migration 0046). Tự hết hạn sau 90 ngày (owner AQ1), tối đa 5 cặp mỗi người gửi; "Tắt nhắc cặp này" xoá hẳn; xoá dữ liệu khách hoặc tài khoản xoá theo (FK cascade).
- **Hết hạn là xoá thật:** cặp quá 90 ngày bị ẩn ngay, và job `cleanup_expired` (6 giờ một lần) xoá hẳn dòng đó cùng ngày sinh và tên gọi đã mã hoá. Job bỏ qua một chủ đang có send fence hoặc lượt sinh nội dung đang chạy, nên mỗi lần trùng lùi việc xoá một lượt 6 giờ (cùng luật với kết quả Radar, §6). "Xoá lịch sử" bằng tay không xoá cặp còn hạn; cặp có nút tắt riêng.
- **Luôn xem và tắt được cặp đã giữ:** `GET /v1/radar/weekly` trả mọi cặp còn hạn của chủ (id, quan hệ, chữ cái đầu, hạn), kể cả khi công tắc đã đóng, câu đọc chưa duyệt hoặc lá số của chủ chưa đọc được; khi đó bốn dòng của thẻ để trống. Hôm nay hiện cặp với nút "Tắt nhắc cặp này" trong mọi trường hợp đó. `DELETE /v1/radar/weekly/{id}` không phụ thuộc công tắc. Không có phiên chủ thì 404.
- **Sau khi khôi phục bản sao lưu:** tắt một cặp ghi một dòng `radar_weekly_pair_deleted` vào sổ xoá trong cùng giao dịch (HMAC của id dòng, không có ngày sinh hay tên); phát lại sổ xoá lại cặp đó trong bản khôi phục. Cặp hết hạn do job dọn chạy lại sau khôi phục (phương án C).
- **Bảng dữ liệu riêng tư và điều kiện bật:** `docs/legal/store-privacy-data-map.md`, mục "Hợp gu weekly pair delta". Đây là ngoại lệ duy nhất của câu "ngày sinh người kia chỉ nằm trong bộ nhớ" ở §6 và §7, và chỉ có khi người được mời tự tick ô giữ ngày sinh (AR1).
- **Đã đọc luật và nghị định (03.12.2026):** Luật 91/2025/QH15 Điều 9, 11 và Nghị định 356/2025/NĐ-CP Điều 6 coi đồng ý là việc của chính người có dữ liệu, phải kiểm chứng được; hai văn bản không có điều nào cho một người lớn đồng ý thay người lớn khác. Lời xác nhận của chủ vì vậy chưa phải là đồng ý của người kia. Điều kiện bật thêm: người kia tự đồng ý theo cách kiểm chứng được trước khi giữ ngày sinh (mặc định khuyên dùng), hoặc owner quyết một căn cứ khác và ghi lý do; có đường để người kia hỏi và xoá, theo hạn trả lời của Nghị định 356 Điều 5; hồ sơ đánh giá tác động được viết hoặc cập nhật. Chi tiết từng điều ở data map, mục "Law and decree review for the weekly pair". Đây là phần đọc văn bản của bên kỹ thuật, không phải đánh giá pháp lý. Ô riêng do chính người được mời tick (AR1, 1a0) là phần "người kia tự đồng ý"; đường hỏi và xoá theo hạn, bản xuất dữ liệu và hồ sơ đánh giá tác động chưa xong, nên công tắc còn tắt.
- Thẻ tuần (`radar-weekly-v1`, `GET /v1/radar/weekly`, owner-bound, no-store) tính từ trời giữa tuần (thứ Tư 12:00 giờ Việt Nam): Mặt Trời, Sao Thủy, Sao Kim, Sao Hỏa đang đi so với bốn điểm cá nhân trong lá số ngày sinh của hai người (orb 3°). Một điều dễ, một điều dễ vướng, một việc thử; không đoán sự kiện, không ghi ngày. Câu nằm trong registry (`radar.weekly.*`, chờ duyệt); khi chưa duyệt thì không có dòng nào của thẻ (cặp vẫn hiện để tắt).
- Trên Hôm nay: chỉ chữ cái đầu của tên và quan hệ (bài thử 20.11: 3–4 người lo người khác cầm máy thấy cặp đôi).

## 2. Hai mode

| Mode | Khi nào dùng | Ai nhập dữ liệu B | Kết quả | Dữ liệu B |
|---|---|---|---|---|
| `private_check` — chính | A đã được B cho phép dùng thông tin sinh | A nhập trong một phiên tính | A nhận ngay | DOB/time/place chỉ ở server memory; không lưu vào Radar |
| `consented_invite` — phụ | A chưa được phép nhập hộ hoặc B muốn tự kiểm soát | B mở link, tự nhập chart và consent riêng | A và B nhận bản đọc rút gọn | Lưu trong birth profile mã hóa của B theo consent của B |

Không được tự động chuyển từ mode này sang mode kia. CTA chính luôn là `Check kín ngay`; `Mời họ tự nhập` chỉ xuất hiện dưới cổng quyền sử dụng dữ liệu.

## 3. Screen map

| Route | Screen | Primary job | Data action |
|---|---|---|---|
| `/radar` | Intro / bước 1 | Nói rõ USP, “kín” là gì, giới hạn; bắt đầu mới hoặc mở lịch sử | Read-only |
| `/radar/start` | Check kín / bước 2 | Nhập nickname/context + DOB/place, chọn giờ chính xác hoặc `Không rõ giờ`, rồi attestation; xem lại lịch sử | Tính transient; chỉ lưu result/label mã hóa |
| `/radar/result/:id` | Kết quả riêng / bước 3 | Đọc, mở evidence, check người khác, xem lịch sử hoặc xóa kết quả | Owner-bound read/delete |
| `/radar/invite` | Fallback invite | Tạo link khi A chưa có quyền nhập hộ | Capability 7 ngày |
| `/radar/i/:token` | Public preview | B hiểu mục đích/quyền trước khi nhập | Safe capability continuation; không trả và không hiện `recipient_label` (chỉ chủ lời mời thấy; issue #95) |
| `/radar/continue` | Pair consent | B consent riêng và chạy hai chart | Derived pair result |
| `/radar/receipt` | Kết quả phía người nhận | B mở lại trong 30 ngày (bằng hạn kết quả) hoặc rút chart khỏi kết quả | HttpOnly receipt-bound read/withdraw |

Ba bước `Bắt đầu → Thông tin → Bản đọc` phải xuất hiện nhất quán trên flow chính và flow lời mời. Màn kết quả không được là ngõ cụt: owner luôn có đường `Xem thêm một người`, `Xem lại kết quả cũ` (trước 20/11/2026: `Check thêm một người`, `Xem các lần check`) và điều hướng chính; recipient mở lại bằng receipt trên đúng thiết bị trong 30 ngày (bằng hạn kết quả), có thể rút chart và luôn có đường về Radar. Kết quả hết hạn/đã xóa phải hiển thị terminal state có CTA quay lại thay vì một trang trống.

## 4. Primary user flow

```mermaid
flowchart TD
  A["Tap Hợp gu"] --> B["Intro Radar"]
  B --> C["Xem hợp gu với một người"]
  C --> D{"Chart A đủ ngày + giờ + nơi sinh?"}
  D -->|Không| E["Hoàn thiện chart A"] --> C
  D -->|Có| F["Nickname + loại quan hệ"]
  F --> G["DOB + place; exact time hoặc Không rõ giờ của B"]
  G --> H{"A xác nhận đã được B cho phép?"}
  H -->|Không| I["Không được submit"]
  I --> J["Fallback: mời B tự nhập"]
  H -->|Có| K["POST private-check"]
  K --> L["Tính chart B transient trong server memory"]
  L --> M["Synastry + composite + content gate"]
  M --> N["Hủy raw input B khỏi request memory"]
  N --> O["Lưu label + minimized result mã hóa"]
  O --> P["A xem kết quả"]
  P --> Q["A xóa ngay hoặc tự hết hạn sau 24 giờ"]
```

## 5. Field contract

| Field | Type | Validation | Persistence |
|---|---|---|---|
| `recipient_label` | text | trim/collapse; 1–40 chars; escaped on render | AES-GCM only |
| `context` | enum | `crush`, `friend`, `partner`, `someone`, `coworker`, `family` (AL1) | Plain enum |
| `birth_date` | ISO date | 18–120 years old | Never persisted by Radar |
| `birth_time_mode` | enum | `exact`, `unknown` hoặc `date_only` (AL1: không giờ, không nơi; chỉ với `radar-authorized-input-v2` khi lối mới đã mở) | Chỉ dùng trong request; precision rút gọn được giữ trong result |
| `birth_time_local` | nullable `HH:MM` | bắt buộc khi `exact`; phải null khi `unknown` | Never persisted by Radar |
| `place_id` | local allow-list ID, nullable | bắt buộc trừ khi `date_only`; must resolve in local place index | Never persisted by Radar |

Local place index dùng catalog `vn-admin-2025-07-01`: browse 34 tỉnh/thành hiện hành và nhận 29 tên tỉnh cũ cho dữ liệu nơi sinh lịch sử. Kết quả tên cũ phải hiện mapping mới; không gọi geocoder ngoài, không xin GPS và không lưu query.
| `authorization_attested` | boolean | must be exactly `true` | Only attestation timestamp + version |
| `consent_version` | fixed version | `radar-authorized-input-v1` | Stored for accountability |

Inputs must not enter URL, localStorage/sessionStorage, analytics, logs, error text or page metadata. React state is cleared on unmount. The backend schema intentionally has no columns for B DOB/time/place in `private_check`.

## 6. Data and retention

| Data | Storage | Retention | User control |
|---|---|---|---|
| Raw B DOB/time/place in private mode | Request memory only | One computation | No history/profile created |
| B birth date in a kept weekly pair (§1e, off by default; only when A ticks "keep") | AES-GCM, pair-bound context; date only, never time or place | 90 days (draft, owner decides), then physical deletion by `cleanup_expired` | A turns the pair off (deleted at once, journaled); guest/account erasure |
| Nickname of a kept weekly pair (§1e) | AES-GCM, pair-bound context; shown as an initial only | Same as the pair | Same as the pair |
| Nickname | AES-GCM, request-bound context | Private check: 24 hours; consented invite: 30 days from acceptance | Owner delete |
| Minimized Radar result | AES-GCM | Private check: 24 hours; consented invite: 30 days from acceptance | Owner delete |
| Permission attestation | Version + timestamp | Same request lifetime | Deleted with result |
| Invite capability | Hash + temporary encrypted copy | 7 days or terminal state | Revoke |
| B birth profile in invite mode | Existing encrypted birth domain | Existing guest policy | B withdraw/delete |
| B birth date in the one-field invite (AL1, off by default) | Request memory only; `recipient_guest_id` stays null | One computation | Receipt withdraw or invite-link withdraw |
| Recipient result receipt | HttpOnly, SameSite=Strict capability cookie | 30 days, same as the consented result (owner decision P09 D1, 22/10/2026; was 7 days) | B withdraw; inaccessible after expiry |

Private-check retention (owner decision 2026-10-19): A enters B's data under A's attestation alone, so the
result is kept only long enough to reopen it, 24 hours from creation.

- **Hidden at expiry, always.** Read, replay and history treat a row with `expires_at <= now` as expired.
- **Physical deletion is nominal, not a hard deadline.** The six-hour `cleanup_expired` job deletes expired
  rows and their rewrite jobs (FK cascade). With no delay that is within about 30 hours of creation. The job
  skips an owner while that owner has an active rewrite send fence or a started generation attempt (any
  surface, Daily included), and a pass that cannot delete stops and is retried only at the next timer run.
  Each overlap therefore defers deletion by one six-hour run. The fence is kept on purpose: it protects
  in-flight sends from deletion races. There is no upper bound until a retry-after-fence mechanism exists.
- **Notices state the row's own expiry.** The form states the 24-hour rule for new checks. The history row and
  the result page show the stored `expires_at` in Vietnam time and keep the delete-now button. Results created
  before this change keep the expiry they were created with (at most 30 days, as their notice said) and show
  that expiry; there is no backfill.
- A consented invite keeps 30 days because B consented separately and can withdraw.

No contact upload, phone/email, GPS, current city, precise distance, IP fingerprint, mood, chat, advertising ID or model-training use belongs in Radar.

## 7. Security and privacy controls

- Owner mutation requires owner session tied to the same guest, trusted Origin and CSRF.
- Private result read/delete is owner-bound; guessed UUID returns the same not-found behavior.
- Pydantic rejects extra fields; time/date/place use strict server validation.
- Birthplace resolves from a local allow-list, so the query is not sent to a map provider.
- Raw B birth input is passed directly to a transient chart calculation and is not written to DB, cache, event stream or application log. One exception, off by default: when A ticks "keep this pair" (§1e), B's birth date alone is stored encrypted in `radar_weekly_pairs`; it still never enters a cache, event stream or log.
- Result projection excludes raw date/time/place/coordinates and any scalar compatibility number (`SHOW_TIER_SCORE = False`). The named tier comes only from traceable evidence contributions (the contacts it read are listed in the "Vì sao?" receipts) and is never used to rank people against each other.
- Public invite trả về `request_id` không bí mật để bind đúng consent action với đúng lời mời đang hiển thị. Accept/decline phải gửi lại binding này; receipt withdrawal cũng phải gửi đúng `request_id`. Cookie và request binding lệch nhau bị từ chối để một tab cũ không thể tác động lên lời mời/kết quả vừa mở ở tab khác.
- Web giữ expected `request_id` theo từng tab trong session storage; `/radar/continue` chỉ hiện consent khi expected ID trùng invitation cookie hiện tại. Không lưu token, ngày sinh, giờ sinh hoặc nơi sinh ở đây.
- Owner history/result cache is keyed by server-confirmed guest session epoch. Khi phiên đổi hoặc người dùng xóa dữ liệu, cache history/result/place-search bị xóa trước khi UI có thể render lại.
- Recipient projection được lưu chung trong encrypted result envelope nhưng chỉ mở bằng receipt riêng hoặc bằng chính phiên guest đã accept (P09 D2); owner và recipient nhận hai projection đổi chiều nên đại từ và góc nhìn không bị lẫn.
- **Quyền của B khi không còn receipt (P09 D2, API).** Phiên guest đã accept là bằng chứng, không thu lại ngày sinh: `GET /v1/radar/received` (chỉ bản còn hợp lệ, lọc trước giới hạn trang; phân trang ổn định qua `before`/`next_before` trên mọi người gửi), `GET /v1/radar/received/{request_id}` (projection phía B, không kèm nickname A đặt cho B) và `POST /v1/radar/received/{request_id}/withdraw` (trusted Origin + CSRF). B mất cả receipt lẫn phiên vẫn rút được bằng cách chứng minh còn giữ link mời: `POST /v1/public/radar/invite/withdraw` chỉ với token trong body (không nằm trong URL; không bind `request_id` vì B ở máy mới không biết được nó), chỉ rút, không bao giờ mở bản đọc, vì A giữ cùng link và vốn đã xóa được. Mọi đường dùng chung cửa sổ 30 ngày của kết quả và cùng lõi rút (hủy job viết lại, chờ send fence). Màn web cho các đường này cần copy được owner duyệt; chưa có trong PR API. B của check kín không có danh tính nào trong hệ thống: kênh là nhờ A xóa, hoặc kết quả tự hết hạn sau 24 giờ (`docs/operations/radar-recipient-rights.md`).
- Stored nickname/result use separate envelope-encryption contexts.
- Result is inaccessible after TTL and physically deletable. Production requires a scheduled physical purge of expired rows.
- Secondary invite retains 256-bit capability tokens, safe public headers, consent, revoke and recipient withdrawal.
- Attestation reduces misuse but is not proof that valid consent exists. Public launch requires Vietnamese privacy counsel to review lawful basis, notice, evidence and third-party-data handling.

## 8. Content and engine contract

- Inputs: chart A exact và chart B Western Tropical cùng `CalculationConfig`. B có thể chọn `unknown`; engine dùng local noon làm mốc thiên văn nội bộ nhưng phải loại Moon của B, mọi aspect dính Moon của B, Rising, angles, houses và overlays phụ thuộc giờ khỏi evidence/result.
- Calculation: Swiss Ephemeris → natal facts → synastry contacts → bidirectional house overlays → midpoint composite → evidence motifs → Pair Signature.
- Synastry đọc cách hai chức năng của A/B kích hoạt nhau; overlay giữ rõ chiều A→B/B→A và chỉ dùng khi precision đủ; Composite chỉ mô tả pattern chung, không gán thành tính cách của một người.
- **`radar-readable-v2` (29/10/2026).** Owner feedback: bài cũ khó đọc, khoảng 1.200 chữ, điểm 0–100 dồn trong 44–73, tiêu đề nào cũng "…; nhưng…", kicker rào đón ở 94% bài, ba ngữ cảnh gần như giống nhau. Hợp đồng mới (đo trong `pnpm experience:audit`, US-22 AC11):
  - **Bậc:** `ease = coordination − 0,6 × friction` (trung bình có trọng số của tối đa 6 contact mạnh nhất mỗi kênh), đặt vào phân bố `radar-tier-ref-v1` (2.000 cặp tổng hợp, seed cố định, `scripts.radar_tier_reference`). 15% cao nhất / 25% / 30% / 20% / 10% thấp nhất ⇒ `very_easy / easy / complementary / warming_up / patient`. Tên bậc khác nhau theo crush / friend / partner / someone (`TIER_LABELS`); không "định mệnh", "tri kỷ"; bậc thấp nhất không kết án. Low-signal ⇒ `unclear`.
  - **Con số:** không hiện. Cờ `SHOW_TIER_SCORE` (mặc định `False`) thêm `tier.score` = thứ hạng 0–100; bật cờ là gỡ invariant "không điểm số", cần owner quyết, bump `GATE_VERSION` và làm lại fallback approval.
  - **Tiêu đề:** một câu về cách hai người tương tác, theo theme hợp nhất × ngữ cảnh; không ép "nhưng".
  - **Mảng:** ba mảng mỗi ngữ cảnh (crush: Điểm thu hút / Cách mở lời / Nhịp tiến gần; bạn bè: Nói chuyện / Chơi chung / Hỗ trợ nhau; người yêu: Gắn bó / Xử lý bất đồng / Nhịp sống chung; một người: Nói chuyện / Cảm xúc / Nhịp phối hợp), mỗi theme thuộc đúng một mảng; mức `hợp / cân bằng / cần để ý / chưa rõ` và một câu lý do.
  - **Màn mặc định:** `Điều trôi chảy` (theme hợp nhất, thêm một theme "hợp" thứ hai nếu có; "hợp" = coordination ≥ max(friction, `GOOD_MIN_COORDINATION` = 0,45), còn lại "cân bằng"), `Điều cần để ý` **chỉ khi** một cluster có friction ≥ `TENSION_THRESHOLD = 0,6` và lớn hơn coordination (khoảng 40% cặp tham chiếu), `Một gợi ý` (một việc nhỏ + một câu có thể hỏi người kia, không đoán). Dòng kết cố định một lần: "Kết quả để tham khảo, cách hai bạn đối xử với nhau mới là điều quyết định."
  - **Một lớp "Xem thêm":** `Vì sao ra kết quả này?` (tối đa 5 theme, mức và thuật ngữ chiêm tinh, receipts kỹ thuật), `Hai phía có thể thấy khác nhau` (không nói hộ phía kia, gợi ý hỏi), `Thêm vài cách thử` (prompt biên tập theo giọng).
  - Thuật ngữ chiêm tinh/app chỉ ở lớp "Xem thêm". Section có `layer: "main" | "more"`; `compatibility_map` rỗng; `metadata.signal_bands` (low/medium/high) chỉ cho payload Luna.
- Bản `radar-living-dossier-v1` (trước 29/10/2026) mở đầu bằng một mâu thuẫn ("…; nhưng…"), có Compatibility Map ba chỉ báo và bốn chương `Điểm hợp`, `Điểm dễ cấn`, `Hai phía có thể thấy khác nhau`, `Đem ra đời thật`. Kết quả đã lưu theo bản này giữ nguyên tới khi hết hạn; web vẫn render chúng.
- Renderer gom các contact liên quan thành theme cluster trước khi chọn luận điểm. Mỗi section giữ `title/body/evidence` để tương thích ngược; mọi highlight và factor phải truy được về evidence ID.
- Outer-planet/Node/Chiron contact chỉ được đưa vào luận điểm khi nó chạm một hành tinh cá nhân hoặc social planet; contact chỉ giữa hai điểm thế hệ bị loại khỏi Dossier vì không đủ khả năng phân biệt đúng cặp. Quy tắc tương tự áp dụng khi chọn Composite aspect cho main copy.
- Độ dài báo cáo đi theo lượng evidence thật. Chapter có ít evidence được phép ngắn; không tạo filler, không lặp cùng một nhu cầu ở hai vế và không đổi synonym để giả cảm giác cá nhân hóa.
- Nếu không có friction vượt ngưỡng, bài **không có** đoạn cấn (không chế thêm mâu thuẫn, không câu "chưa thấy điểm cấn"). Nếu không còn contact đủ riêng sau content gate, Radar vẫn trả một low-signal report ngắn thay vì lỗi hoặc bịa đủ bốn luận điểm.
- `Hai phía có thể thấy khác nhau` tách A→B, B→A và nhịp chung khi có overlay/composite phù hợp. Nếu thiếu một lớp evidence, UI không được bịa đủ ba phía.
- UI (`radar-readable-v2`): bậc + lý do + tiêu đề, ba mảng, các section `main`; một `<details>` "Xem thêm: vì sao ra kết quả này" đóng sẵn chứa các section `more`. Bài cũ vẫn dùng layout ba chỉ báo + mục lục bốn chương.
- Với consented invite, hệ thống tính projection A→B để lưu cho chủ lời mời và projection B→A để trả ngay cho người nhận. Vì vậy `bạn/người kia` luôn đi theo người đang đọc; raw chart và nickname riêng của chủ lời mời không bị gửi sang phía kia.
- Context `crush/friend/partner/someone` đổi tên bậc, mảng, tiêu đề, đoạn hợp, đoạn cấn và gợi ý. Nó không đổi chart evidence, evidence ID hoặc thứ hạng của cặp. Crush: không câu nào đoán người kia có thích mình hay không.
- Mỗi chương có evidence receipt giải thích bằng đời thường và metadata kỹ thuật tối thiểu. Payload lưu `knowledge_version`, `renderer_version`, `gate_version`, `chart_config_version`, `evidence_ids` và `concept_ids`.
- `scalar_score_eligible=false` vẫn là hard invariant; không tạo điểm tổng, soulmate/red-flag verdict hoặc xác suất dài hạn.
- Every interpretation is conditional and traceable to evidence IDs.
- Copy may help the user notice/ask/verify; it must not advise stalking, testing, manipulating, confronting, dating or leaving someone.
- Disclaimer stays near the reading: this is a reflection tool, not proof of intent, compatibility, consent or safety.

### Backward read

- Kết quả mới tiếp tục được ghi bằng `radar-result-v2`; Dossier là phần mở rộng additive, không phải một loại kết quả hay mục đích xử lý mới.
- Web nhận biết các field Dossier optional. Kết quả v2 cũ chỉ có `title/body/evidence` vẫn render bằng card cũ và không cần migration.
- API và web vẫn đọc `radar-result-v1` đã mã hóa cho tới khi tự hết hạn (tối đa 30 ngày với bản tạo trước 2026-10-19); không migrate hoặc giải mã hàng loạt dữ liệu cũ.
- Không bổ sung cột dữ liệu cá nhân và không gửi chart facts tới provider ngoài.

## 9. Edge cases

| Case | Required behavior |
|---|---|
| A has no exact chart | 409; send A to own birth-time flow and return to Radar |
| B is under 18 or over 120 | Reject before chart compute |
| Invalid time/place | Reject; do not guess timezone or nearest city |
| A does not attest permission | CTA disabled; API also rejects |
| A has information but no permission | Show only `Mời họ tự nhập`; do not offer bypass |
| Double tap | UI lock; production also needs idempotency key |
| Engine fails/busy | Generic retry; do not persist partial input/result |
| User leaves form | Discard state; no draft in browser storage |
| Result expires | Return terminal/not found; purge job deletes ciphertext |
| Owner deletes | Hard-delete request row and encrypted result |
| Recipient reloads result | Reopen `/radar/receipt` with HttpOnly receipt for at most 30 days (the result's lifetime) |
| Recipient withdraw fails | Keep result unchanged; show explicit retry rather than claiming success |
| Two invite tabs cross | Block consent when tab-bound request ID differs from current invite cookie |

## 10. Release gates

| Gate | Internal review | Public/native release |
|---|---|---|
| Direct private check | Implemented + automated | Device E2E and accessibility |
| Raw-input non-persistence | Schema/test evidence | Log/APM redaction verification |
| Consent/attestation | Implemented | Legal review under VN Law 91/2025/QH15 and Decree 356/2025/NĐ-CP |
| Retention | Access TTL + manual delete | Scheduled physical purge + DSAR evidence |
| Engine/content | Real calculation, no mock/score | Editorial/safety sampling and monitoring |
| Abuse | Permission gate | Rate limit, abuse reporting and operations runbook |

Primary references checked 2026-09-21:

- [Vietnam Law 91/2025/QH15 on Personal Data Protection](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroupid=3), effective 2026-01-01.
- [Decree 356/2025/NĐ-CP implementing the Personal Data Protection Law](https://vanban.chinhphu.vn/?classid=1&docid=216387&pageid=27160), effective 2026-01-01.
- [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en-GB).
- [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/).
- [OWASP MASVS Privacy controls](https://mas.owasp.org/MASVS/controls/MASVS-PRIVACY-1/).
