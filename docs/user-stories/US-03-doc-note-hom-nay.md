# US-03 — Đọc Note hôm nay

## 1. User story

Là người dùng đã mở Lá Khai Sinh cơ bản, tôi muốn vào app và thấy ngay một Note hôm nay có cảm giác như lời nhắc nhỏ không thể bỏ qua, để có lý do quay lại Lá Lành mỗi ngày mà chưa cần đăng nhập.

## 2. Mục tiêu và ranh giới

### Cập nhật content đã chốt 2026-10-07

Giọng direct là mặc định cho Daily Home. Title mô tả một việc cụ thể; scene minh họa việc đó, không phải sự kiện app biết đã xảy ra; advice riêng là một hành động hợp cảnh và hợp thời điểm. Xem `docs/foundation/daily-psychology-scene-advice-engine.md` cho contract runtime.

Home có ngân sách title 3–11 từ, scene 8–40 từ, advice 4–24 từ, tổng tối đa 70 từ; scene không quá 28 từ mỗi câu. Không áp ngân sách này cho toàn bộ Note Detail. Các định mức Home cũ dưới đây không được dùng để kéo dài bản direct.

Matrix đang có 10 tình huống và 480 bộ câu general, không có 480 kết luận tâm lý độc lập. Cùng lens/ngày/chart replay ổn định; chart/context chọn biến thể biên tập chứ không chứng minh chuyện đó xảy ra vì một hành tinh. Không buộc mọi field đổi khi chuyển lens nếu vẫn là cùng một hành động phù hợp.

### Chuyển động Home — 2026-10-08

- Giữ nguyên Ultraviolet Paper, thứ tự nội dung, cỡ chữ và vùng bấm. Chỉ hình minh họa chuyển động lặp: hành tinh đi vòng nhỏ, sao đổi độ sáng nhẹ, bộ bài nghiêng chậm.
- Note xuất hiện bằng fade 360ms một lần. Chữ, thanh điều hướng và vùng bấm đứng yên; không dùng chuyển động để báo tính cách, độ hợp hay dữ liệu mới.
- Nút tạm dừng/bật cạnh hồ sơ điều khiển toàn bộ vòng lặp Home. Trạng thái chỉ ở bộ nhớ màn hình, không lưu dữ liệu hoặc gửi sự kiện ra ngoài.
- `prefers-reduced-motion: reduce` tắt hiệu ứng và ẩn nút chuyển động. Note vẫn đọc được ngay; không chờ animation mới cho thao tác.
- AC: vòng lặp tiếp tục qua chu kỳ đầu; tạm dừng giữ đúng vị trí; bật lại tiếp tục; headline không xê dịch; đổi góc/mood/đọc thêm vẫn dùng được; không tràn ngang trên mobile.
- Tham chiếu: [WCAG 2.2 — Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html), [MDN — prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion).

### Mục tiêu nội dung

- Biến Home thành màn daily value chính, không phải dashboard khô.
- Hiển thị Daily Note nhanh, scan được trong 3–5 giây đầu.
- Nội dung cá nhân hóa tối thiểu theo Sun sign và ngày hiện tại; nâng cấp theo Moon/Venus/Mars/House khi user đã bổ sung dữ liệu ở US-06/US-07.
- Minh bạch nguồn dữ liệu: note dựa trên snapshot birth chart và transit/content version, không khẳng định định mệnh hoặc chẩn đoán.
- Cho guest đọc được trọn Note/Home mà chưa gặp login wall.
- Làm nền cho US-04 Mood, US-05 Lưu/Chia sẻ, US-06 mở lớp cá nhân sâu hơn.

### USP mà US-03 phải chứng minh

**Mỗi ngày, người dùng đọc được một tình huống đời thường dễ hiểu và một việc nhỏ có thể thử. Bản đọc chiêm tinh và nguồn chart được giải thích riêng; không dùng câu tâm lý như bằng chứng rằng hành tinh gây ra hành vi.**

Sản phẩm không bán một câu “vũ trụ nhắn bạn”. Giá trị phải truy ngược được theo chuỗi `chart fact → tổ hợp diễn giải → biểu hiện đời thường → micro-action → căn cứ trong lá số`.

### Trong phạm vi

Home Daily Note; note compact; note expanded/detail; trạng thái đã đọc/chưa đọc; cache theo ngày; offline/stale cache; fallback content đã duyệt; refresh qua ngày mới; deep link/tap notification vào Note; source/provenance disclosure; skeleton/loading/error.

### Ngoài phạm vi

- Mood check-in và cá nhân hóa theo mood: US-04.
- Lưu/chia sẻ Note: US-05.
- Thu giờ/nơi sinh để mở Moon/Rising/House: US-06.
- Insight sâu theo Moon/Venus/Mars/House: US-07.
- Login/claim để sync dài hạn: US-19.
- Push notification setup: story notification riêng khi roadmap mở.

## 3. Actor, điều kiện và dữ liệu đầu ra

- **Actor:** guest hoặc account user đã hoàn tất US-02 và có `BirthSnapshot` basic hợp lệ.
- **Tiền điều kiện:** app có thể xác định active profile/snapshot; nếu chưa có snapshot thì route về US-02, không hiển thị note giả.
- **Thành công:** có `DailyNoteView` cho ngày hiện tại; note được render ở Home; `viewed_at` được ghi nhận idempotent.
- **Dữ liệu tạo/cập nhật:** `daily_note_id`, `profile_snapshot_id`, `note_date`, `content_version`, `transit_version`, `viewed_at`, `source_level`, `fallback_used`.
- **Routing:** sau US-03 user có thể ở lại Home, làm mood US-04, lưu/chia sẻ US-05, mở thêm lớp cá nhân US-06, hoặc vào tab khác.

## 4. User flow đầy đủ

```mermaid
flowchart TD
  A["Mở app / quay lại app / tap deep link"] --> B{"Có active BirthSnapshot?"}
  B -->|Không| C["Route US-02: khai ngày sinh"]
  B -->|Có| D["S13: Home loading/cache lookup"]
  D --> E{"Có Note hôm nay trong cache?"}
  E -->|Có, còn đúng ngày| F["S14: Home Note compact"]
  E -->|Có nhưng stale| G["S14: Hiện stale note + nhãn ngày cũ"] --> H["Retry nền"]
  E -->|Không| I{"Online?"}
  I -->|Có| J["Fetch/generate Daily Note"] --> K{"Thành công?"}
  K -->|Có| F
  K -->|Lỗi| L["S14F: Fallback đã duyệt + retry nền"] --> F
  I -->|Không| M["S14O: Offline empty/cache state"]
  F --> N["Ghi viewed_at idempotent"]
  F -->|Tap note| O["S15: Note detail"]
  F -->|Chọn cảm xúc| P["US-04"]
  F -->|Lưu/chia sẻ| Q["US-05"]
  F -->|Mở lớp cá nhân| R["US-06"]
  O --> P
  O --> Q
  H -->|Có note mới| F
```

## 5. Đặc tả UI/UX theo màn hình

### S13 — Home loading/cache lookup

| Thành phần | Loại | Nội dung/hành vi |
|---|---|---|
| App shell | Native-app frame/PWA shell | Không mở như web landing page; full-height mobile, safe area, bottom nav app. |
| Header | Brand + profile icon | Brand nhỏ, không chiếm hierarchy của Note. |
| Skeleton | Paper-note skeleton | Dùng shape giống note giấy, không spinner generic. |
| Loading copy | Text | “Đang tìm note hôm nay…”; tối đa 1 dòng. |
| Timeout | State | Sau 4 giây chuyển fallback/offline state; không loading vô hạn. |
| Reduce Motion | Accessibility | Không orbit animation; dùng fade/skeleton tĩnh. |

### S14 — Home Note compact

#### Hierarchy

1. Date label: hôm nay theo timezone sản phẩm/user.
2. Greeting: “Này bạn,” hoặc display name nếu đã có, không hỏi tên trong story này.
3. Persona pill: Sun-only dùng `Vibe · <3–5 chữ>`; NatalChart sâu dùng `Aura · <3–5 chữ>`; placement/transit thật chỉ nằm trong provenance/detail.
4. Paper note: headline/lời nhắc chính.
5. Body: 1–2 câu giải thích ngắn, không quá 110 ký tự/câu.
6. Next actions: mood (US-04), share/save (US-05), unlock deeper layer (US-06).

#### Field/content trên màn hình

| Thành phần | Loại | Validation/hành vi |
|---|---|---|
| `note_date` | System date label | Format tiếng Việt; nếu note stale phải hiện ngày cũ rõ ràng. |
| Greeting | Text | Không dùng tên thật nếu chưa có `display_name`; fallback “Này bạn,”. |
| Persona pill | Non-interactive pill + link provenance | Chỉ `Vibe · <3–5 chữ>` hoặc `Aura · <3–5 chữ>`; không dùng placement làm nhãn compact và không dùng “Vibe” cho mood. |
| Note title | H2 trong paper | 24–72 ký tự; là lời nhắc chính, không phải mô tả tính năng. |
| Note body | Body text | 80–220 ký tự; dễ scan; tránh thuật ngữ astrology nặng. |
| Detail affordance | Tap toàn note hoặc text link | Tap mở S15; vùng tap tối thiểu 44px. |
| Fallback label | Small badge | Chỉ hiện khi dùng fallback hoặc cache cũ; không làm user hoang mang. |

#### UX rules

- Note là nội dung đầu tiên user nhìn thấy sau header, không bị mood/feed/card che trước.
- CTA không lớn hơn note; actions nằm sau khi user đã đọc được lời nhắc.
- Chỉ dùng Be Vietnam Pro; tối đa năm type token bằng weight/size/spacing.
- Note phải có cảm giác “nhắc nhỏ nhưng khó bỏ qua”: ít chữ, tương phản rõ, paper card đủ breathing room.
- Không dùng copy kiểu “bạn chắc chắn sẽ…”; dùng “có thể”, “thử”, “hôm nay hợp với”.

### S14F — Fallback note

| Thành phần | Loại | Nội dung/hành vi |
|---|---|---|
| Badge | Small label | “Note tạm thời” hoặc “Bản an toàn”. |
| Note | Fallback content | Theo Sun sign/season đã duyệt, không random vô nghĩa. |
| Retry | Background job | Tự retry khi online; không bắt user bấm nếu Home vẫn có value. |
| Error detail | Optional | Chỉ hiện nếu user tap “Có gì lạ?”; không đẩy lỗi kỹ thuật lên Home. |

### S14O — Offline/stale cache state

| Case | UI |
|---|---|
| Có cache hôm nay | Hiển thị như bình thường, nhãn “Đã lưu trên máy”. |
| Có cache ngày cũ | Hiển thị cache với ngày cũ và dòng “Chưa cập nhật được note mới.” |
| Không có cache | Empty paper: “Note hôm nay chưa tải được”; CTA “Thử lại”; không route login. |

### S15 — Note detail

| Thành phần | Loại | Nội dung/hành vi |
|---|---|---|
| Back | Icon button/swipe | Về Home giữ scroll/state. |
| Title | H1/H2 | Cùng lời nhắc chính ở S14. |
| Full note | Text | 80–140 từ; chia đoạn ngắn; không tường chữ. |
| Vì sao note này | Disclosure accordion | Nêu Sun sign/placements/transit, chart depth, precision và content version bằng ngôn ngữ dễ hiểu. |
| Data source | Small text | “Dựa trên Lá Khai Sinh basic; chưa dùng giờ/nơi sinh.” |
| Mood entry | Inline module | Dẫn US-04, không bắt buộc. |
| Save/share | Actions | Dẫn US-05. |
| Content structure | Progressive disclosure | `Điều đáng chú ý → Cơ chế bên dưới → Nó thường lộ ra → Thử hôm nay → Căn cứ`. Không mở đầu bằng thuật ngữ chart. |
| Full update | Gift-style inline card | Nếu đã có giờ/nơi sinh và revision sâu hơn, nói rõ “Bản đủ lớp đã sẵn sàng”; user chủ động mở, không hot-swap lúc đang đọc. |

## 6. Business rules và data contract

| Rule | Quyết định implementation |
|---|---|
| Note identity | Một active profile có tối đa một primary Daily Note mỗi ngày theo `note_date`. |
| Date boundary | `note_date` tính theo timezone user/app; refresh khi qua ngày, không refresh mỗi lần mở app trong cùng ngày. |
| Guest access | Guest đọc được Daily Note trọn vẹn; login chỉ xuất hiện khi sync/giữ dài hạn/xã hội hóa. |
| Personalization level | Level 1 dùng Sun sign + ngày; Level 2/3 có thể thêm Moon/Venus/Mars/House nhưng phải versioned. |
| Content source | Content phải có `content_version`, `template_id`, `astrology_source_version`; không hardcode không truy vết. |
| Knowledge source | Mọi plan giữ `knowledge_version`; renderer chỉ ghép atom có version từ ma trận hành tinh × cung × nhà × góc × độ × transit. |
| Daily freshness | `editorial_seed` theo local date điều khiển lịch biên tập ít nhất 365 ngày: hero/lens/mode/action/reflection với full chart, hook/practice/mode/closing/reflection với date-only. Cùng ngày deterministic; 365 ngày liên tiếp không trùng toàn bộ prose. Date-only chỉ dùng dữ kiện Sun hợp lệ và nói rõ một lớp, không giả transit. |
| Full reading | Khi có giờ/nơi sinh chính xác, note ưu tiên một góc natal nổi bật, hai placement nền, nhà liên quan và tối đa một transit đủ salience. |
| Degree/orb | Độ chỉ là sắc thái đầu/giữa/cuối cung; orb điều chỉnh trọng số. Không suy diễn “độ định mệnh” hoặc Sabian symbol khi chưa có corpus riêng. |
| Similarity | Hai ngày liên tiếp không trùng quá 70% theo rule nội bộ, trừ fallback khẩn cấp có badge. |
| Caching | Cache local note đã xem; không cache raw birth date. |
| View tracking | `viewed_at` upsert idempotent; reload không tạo view trùng. |
| Fallback | Fallback content phải qua content/safety review và gắn `fallback_used=true`. |
| Safety | Không có chẩn đoán sức khỏe tinh thần, y tế, tài chính, định mệnh tuyệt đối hoặc thao túng cảm xúc. |

## 7. Validation và content constraints

| Trường/đầu vào | Validation |
|---|---|
| `profile_snapshot_id` | Bắt buộc; phải thuộc guest/account hiện tại; hết hạn thì route xử lý guest/session, không leak note. |
| `note_date` | ISO date-only; không lấy milliseconds local để quyết định server truth. |
| `sun_sign` | Lấy từ BirthSnapshot đã tính bởi engine; client không tự mapping. |
| `note_title` | 24–72 ký tự; không all-caps; không overflow ở 320px. |
| `note_body_compact` | 80–220 ký tự; tối đa 2 câu; đọc được trong một viewport mobile. |
| `note_body_full` | 80–140 từ; đoạn ≤45 từ; không thuật ngữ astrology chưa giải thích. |
| `persona_mode` / `persona_label` | `vibe` cho Sun-only, `aura` cho NatalChart sâu; label 3–5 chữ, server-owned và versioned. |
| Provenance | Giữ factual Sun/placements/transit, chart depth, precision và source version; không suy ngược từ persona label. |
| Analytics props | Không chứa birth date, guest token, raw prompt, free text mood hoặc PII. |

## 8. Detailed requirement checklist

- **AC01 — App entry:** Given user đã có Basic BirthSnapshot, when mở app, then Home hiển thị Daily Note là nội dung chính đầu tiên trong app shell, không phải landing web hoặc login wall.
- **AC02 — No auth wall:** Guest có thể đọc Note compact và Note detail mà không cần phone/email/OTP.
- **AC03 — Correct routing:** Given user chưa có BirthSnapshot, then route về US-02; không hiển thị note cá nhân hóa giả.
- **AC04 — Today note:** Trong cùng một ngày, mở app nhiều lần trả cùng primary Daily Note snapshot; qua ngày mới app refresh note mới. Golden suite phải chứng minh 365 ngày liên tiếp có 365 tổ hợp prose khác nhau cho full chart, date-only chắc chắn và date-only sát ranh cung.
- **AC05 — Provenance:** Note lưu/transmit kèm `content_version`, `source_level`, `transit_version` hoặc fallback marker.
- **AC06 — Scanability:** Note compact ở mobile 390px đọc được phần lời nhắc chính + body + mood entry mà không phải đoán CTA.
- **AC07 — Detail:** Tap note mở S15 với full note và disclosure “vì sao note này” bằng ngôn ngữ dễ hiểu.
  - *Cập nhật B1b, 13.10.2026 (Issue #5):* Chỉ gọi là “Vì sao hôm nay?” khi một transit thật sự giải thích tình huống. Transit được hiện khi pair rule đã duyệt của chính nó tạo ra tình huống, hoặc ra cùng `issue_key` trên placement mà tình huống dựa vào. Khi đó panel có đúng một câu lời thường, theo mẫu đóng, không có orb, độ, pha hay nhà. Ngày khác panel tên “Note này dựa vào đâu?” và ghi “Note này dựa trên lá số gốc của bạn.” Riêng bản đọc chỉ từ ngày sinh (`vibe_fallback`) không có lá số nên panel không ghi câu này (#1117 AC3, 31.12). Chi tiết kỹ thuật (claim canonical, framework disclosure) gập trong “Chi tiết lá số”. Home chỉ hiện link “Vì sao hôm nay?” khi có lý do đó.
- **AC08 — Offline cache:** Given offline và có cache hôm nay, then hiển thị cache; given cache cũ, then hiện nhãn ngày cũ; given không cache, then có empty/retry.
- **AC09 — Fallback:** Nếu generation/fetch lỗi, Home không trống; fallback đã duyệt hiển thị và được gắn `fallback_used=true`.
- **AC10 — Idempotent view:** Reload/back/foreground trong cùng ngày không tạo nhiều `DailyNoteView` chính.
- **AC11 — Content safety:** Note không dùng ngôn ngữ chẩn đoán, định mệnh tuyệt đối, thao túng hoặc lời khuyên high-stakes.
- **AC12 — Privacy:** Note/card/cache không chứa raw birth date, guest token, email/phone hoặc nơi sinh.
- **AC13 — Accessibility:** Note/detail đọc được bằng screen reader, focus order đúng, touch target ≥44px, text scale 200%, Reduce Motion được tôn trọng.
- **AC14 — Performance:** Home hiển thị cached/skeleton trong ≤500ms; note online tải mục tiêu <2s; timeout/fallback rõ sau 4s.
- **AC15 — Downstream:** Sau khi đọc Note, user có thể bắt đầu US-04/US-05/US-06 mà không mất Home state.
- **AC16 — Specificity:** Với full chart, nội dung chính phải dùng ít nhất hai placement và một quan hệ bậc cao hoặc hai factor độc lập; nếu có nhà đủ điều kiện thì biểu hiện gắn với arena của nhà.
- **AC17 — Freshness:** Cùng profile/config/ngày trả cùng plan và copy; đổi ngày tạo scope mới. Hai ngày liên tiếp đổi hook và ít nhất một micro-action hoặc hero focus. Phần micro-action chỉ áp cho ngày có việc nhỏ hiện: ngày chỉ đọc (§26) không có việc nên không tính là lặp, hai ngày không bị so việc nhỏ khi một trong hai là ngày chỉ đọc.
- **AC18 — Anti-generic:** Content gate chặn “tín hiệu vũ trụ”, phán quyết tuyệt đối, dự báo sự kiện, thuật ngữ không có evidence và các section lặp ý.
- **AC19 — Traceability:** Mỗi claim chiêm tinh có `factor_ref`; revision truy ngược `rules_version`, `knowledge_version`, `renderer_version`, `content_version` và gate policy.
- **AC20 — Explicit upgrade:** Nếu revision full khả dụng trong khi note một lớp vẫn active, Home và Note detail đều có affordance mở bản đủ lớp; chỉ đổi sau tap có chủ ý.

## 9. Edge cases và solution

| Edge case | Rủi ro | Solution |
|---|---|---|
| User mở app lúc 23:59 rồi qua 00:00 | Note đổi đột ngột khi đang đọc | Không thay note đang mở; show banner nhẹ “Note mới đã tới” khi user quay Home/refresh. |
| Timezone thiết bị sai | Note date lệch | Server/app timezone policy là nguồn chuẩn; client chỉ preview. |
| Server có note mới nhưng local cache cũ | User đọc sai ngày | Revalidate nền; nếu mới hơn thì đổi sau khi user không đang ở detail hoặc hỏi “Cập nhật note mới”. |
| Không có mạng lần đầu sau US-02 | Home trống | Dùng fallback local theo Sun sign nếu snapshot đã có; badge rõ là note tạm. |
| Guest session hết hạn | Lộ note cũ hoặc crash | Local cache chỉ hiển thị nếu không chứa dữ liệu nhạy; mutation cần session mới; hướng dẫn bắt đầu lại/claim theo US-19. |
| Transit/content service lỗi | Mất daily habit | Fallback theo Sun sign + ngày mùa; retry nền; analytics failure category. |
| Content quá dài tiếng Việt | Paper note vỡ layout | Enforce schema length; visual QA 320/390/430px; không dùng ellipsis cho lời nhắc chính. |
| Hai note liên tiếp quá giống | Boring/giảm retention | Lịch mixed-radix đảm bảo khác cấp ý trong cửa sổ 365 ngày; không dùng synonym swap. Golden suite fail release nếu prose collision. |
| Chống lặp làm phát sinh kho lịch sử riêng tư | Tăng dữ liệu cần bảo vệ mà không tăng value | Tính semantic signature stateless từ local date + content version; không lưu raw prose, birth input hay lịch sử hành vi mới. |
| Đã nhập giờ/nơi nhưng vẫn thấy note cũ | User không nhận ra giá trị nâng cấp | Hiện gift card ở Home và Note detail, nêu lớp mới đã dùng; activation có pending/success/error và refresh projection. |
| Có đủ chart nhưng không có transit đủ mạnh | Renderer bịa “hôm nay” | Đọc natal evergreen bằng ngữ cảnh đời thường; không thêm nhịp trời giả. |
| Transit quá rộng | Nội dung nghe chung chung | Salience threshold loại transit yếu; orb rộng chỉ được làm nền, không làm hero. |
| Western/Jyotish bị trộn | Sai phương pháp | Plan validator fail closed; corpus và renderer version tách theo tradition trước khi mở generated Jyotish. |
| User Level 1 chưa có Moon | Copy hứa quá sâu | Source line nói “chưa dùng giờ/nơi sinh”; deep insight CTA dẫn US-06. |
| User bấm notification nhưng note chưa sẵn | Blank deep link | Mở Home skeleton/cache; khi note sẵn scroll/focus vào note. |
| App background trong lúc fetch | State race | Request abort/retry theo foreground; không ghi viewed_at nếu note chưa render. |
| Screen reader đọc decor | Rối trải nghiệm | Celestial/paper texture `aria-hidden`; note content có heading/region label rõ. |
| Fallback bị hiểu là cá nhân hóa thật | Mất niềm tin | Badge và provenance nói rõ fallback/cached; không lừa user. |

## 10. Test matrix tối thiểu

### Routing/cache/date

- Có BirthSnapshot → Home note.
- Không BirthSnapshot → US-02.
- Same day reload/back/foreground → cùng note id.
- Qua ngày mới → có note mới hoặc banner cập nhật.
- Offline có cache hôm nay/cache cũ/không cache.
- Guest expired khi đang ở Home/detail.

### Content/rendering

- 12 Sun signs Level 1.
- Level 2/3 có thêm source nhưng không phá layout.
- Coverage 12 nhà, toàn bộ body launch, sáu góc Western, degree bands, orb bands và ba transit phase.
- Golden test nhiều chart; cùng ngày stable, 365 ngày liên tiếp không trùng; không có phrase “tín hiệu vũ trụ”.
- Fallback content.
- Long Vietnamese diacritics, 320px, 390px, 430px, text scale 200%.
- Reduce Motion, screen reader labels, keyboard focus.

### Reliability/privacy

- Fetch timeout, 500, malformed response.
- Retry nền không tạo duplicate.
- Analytics không chứa DOB/token/free text.
- Local cache không chứa raw birth date.

## 11. Analytics

| Event | Thuộc tính được phép |
|---|---|
| `daily_note_home_viewed` | note_date, source_level, content_version, fallback_used |
| `daily_note_rendered` | duration_bucket, cache_state, fallback_used |
| `daily_note_opened` | source, note_date, content_version |
| `daily_note_stale_cache_shown` | stale_days_bucket |
| `daily_note_fetch_failed` | failure_category, retryable |
| `daily_note_refreshed` | trigger: app_open/midnight/pull_to_refresh |

Không ghi raw birth date, guest token, prompt nội bộ, free text hoặc thông tin nhận dạng cá nhân.

## 12. Definition of Done

- Home compact, Note detail, offline/cache/stale/fallback/error/loading/refresh states được thiết kế và implement theo app shell.
- Daily Note service/API có idempotent note per profile/day, content/transit version, fallback marker và viewed_at upsert.
- Content schema kiểm soát length, tone, safety, source disclosure và similarity giữa ngày.
- Knowledge matrix có version, coverage test và provenance; mọi factor được render đều thuộc plan allowlist.
- Guest đọc được US-03 đầy đủ mà không bị login wall; login chỉ là soft action ở các trigger đúng của US-19.
- Tests pass cho routing, cache, midnight refresh, offline, fallback, retry, Level 1/2/3, accessibility và privacy analytics.
- Visual QA pass cho mobile app view; font-role thống nhất với UI đã chốt.
- Monitoring có metric note availability, render latency, fallback rate, stale cache rate, S14→S15 open rate.
- Detailed checklist AC01–AC20 và canonical AC-GWT-01–08 pass trên staging; không còn P0/P1 về privacy, content safety hoặc Home blank.

## 13. Quyết định đã chốt cho implementation

- Home là màn daily value chính của app, không phải landing page.
- US-03 không yêu cầu đăng nhập; chỉ yêu cầu Basic BirthSnapshot từ US-02.
- Note compact phải scan nhanh, CTA nằm sau content.
- Level 1 dùng Sun sign/date; Moon/Venus/Mars/House chỉ xuất hiện khi dữ liệu đã mở ở US-06/US-07.
- Fallback được phép nhưng phải có marker/provenance và retry nền.
- Daily Note không chứa raw birth date hoặc identifier trong UI/cache/analytics.

## 14. Entry, exit và ownership

| Mục | Hợp đồng |
|---|---|
| Entry | Credential hợp lệ + active chart snapshot từ US-02/US-06; Home open, app foreground hoặc safe deep link. |
| Exit thành công | Note compact/full được render và view upsert; user có thể ở lại hoặc bàn giao action cho US-04/05/06. |
| Exit thiếu profile | Route US-02, không synthesize note cá nhân hóa giả. |
| Story sở hữu | Primary Daily Note, date/cache/fallback/provenance/detail/view state. |
| Không sở hữu | Mood mutation (US-04), save/share mutation (US-05), thu/recompute birth data (US-06). |

## 15. Route/state matrix

| Route/surface | Data state | UI state | Transition |
|---|---|---|---|
| `/home` | No snapshot | Redirect-safe | US-02 |
| `/home` | Cached today | Immediate compact note; refresh optional | Detail/action |
| `/home` | Online/no cache | Skeleton → fetched/fallback | Compact note |
| `/home` | Offline/today cache | “Đã lưu trên máy” | Detail local |
| `/home` | Offline/stale cache | Ngày cũ + stale disclosure | Retry on reconnect |
| `/home` | Offline/no cache | Empty + Retry | Stay; no login redirect |
| `/notes/:safeId` | Authorized note | Full body + provenance | Back preserves Home state |
| Deep link | Missing/unauthorized/expired | Safe not-found/recovery | Home or US-02; no existence leak |

## 16. Complete API/data contract

| Field | Type | Required | Validation/meaning |
|---|---|---|---|
| `daily_note_id` | opaque id | Server note | Authorized by credential; never enough alone to read. |
| `note_date` | ISO date-only | Có | Product timezone policy; one primary per owner/day. |
| `profile_snapshot_id` | opaque id | Có | Active/authorized chart snapshot. |
| `persona_mode` | enum | Có | `vibe` for Sun-only; `aura` only for valid deeper NatalChart. |
| `persona_label` | string | Có | 3–5 chữ, reviewed/server-owned. |
| `persona_version` | string | Có | Reproducible mapping version. |
| `note_title` | string 24–72 chars | Có | Safe, non-diagnostic. |
| `note_body_compact` | string 80–220 chars | Có | Max 2 sentences. |
| `note_body_full` | string 80–140 words | Có | Short paragraphs; safe content. |
| `provenance` | object | Có | Factual placements/transit, depth, precision, engine/content/template versions. |
| `fallback_used` | boolean | Có | True only for approved fallback. |
| `generated_at` / `viewed_at` | timestamp/null | Có | Server time; view upsert idempotent. |

- `GET /daily-notes/today` returns the note snapshot plus cache validators; uses safe `profile_required`/`snapshot_stale` errors.
- `GET /daily-notes/{id}` returns authorized full note/provenance; public share must use US-05 token route.
- `PUT /daily-notes/{id}/view` upserts view idempotently; foreground/back does not inflate a logical view.
- Fallback obeys the same schema, sets `fallback_used=true` and never invents unavailable transit provenance.

## 17. Security, privacy và content safety

- Enforce owner scope on note and snapshot; prevent IDOR and cache-key collision across guest/account.
- Cache only display-safe note/persona metadata, never raw DOB/time/place/token or full chart payload.
- Escape/sanitize content and provenance; exclude executable markup, unsafe links and prompt/debug metadata.
- Analytics records result/source level/fallback/persona enum only; no note body, raw placements or identifiers.
- Vibe/Aura are tentative presentation labels; factual provenance remains accessible and client cannot rewrite it.
- Native app is release target/gate for protected offline cache, deep links, lifecycle and accessibility; web/PWA is reference/companion.

## 18. Acceptance Criteria — Given/When/Then

- **AC-GWT-01 — Home value:** Given an authorized active snapshot, When app opens or foregrounds, Then Daily Note is the first primary Home content with no login wall.
- **AC-GWT-02 — Routing:** Given no valid snapshot, When Home loads, Then route to US-02 and never render a personalized fake note.
- **AC-GWT-03 — Stable identity:** Given repeated opens on the same `note_date`, When fetching/viewing, Then return one primary immutable note and one logical view upsert; after date boundary fetch a new day.
- **AC-GWT-04 — Persona vocabulary:** Given Sun-only/deeper snapshot, When compact/detail renders, Then show the server-returned persona name alone in both cases, with no `Vibe ·`/`Aura ·` prefix (changed 15.11.2026, see [README](README.md); this also replaces the prefixed forms in S13–S15 above); “Hôm nay bạn thấy sao?” belongs only to US-04.
- **AC-GWT-05 — Provenance:** Given persona/content shown, When opening “Vì sao note này”, Then factual placements, depth, precision and versions are available without deterministic/medical claims.
- **AC-GWT-06 — Offline/fallback:** Given today cache, stale cache or no cache while offline, When Home loads, Then show respectively today/stale/empty state; generation failure uses approved marked fallback and retry.
- **AC-GWT-07 — Content/a11y:** Given 320–430px, 200% text or assistive tech, When reading compact/full note, Then content reflows, controls remain usable and essential contrast meets AA.
- **AC-GWT-08 — Story handoff:** Given a rendered Note, When user taps mood/save/share/unlock, Then preserve note context and hand off only to US-04/05/06 without duplicating their mutations here.

## 19. Dependencies và implementation evidence

- **Upstream:** US-02/06 chart snapshot; content/transit/version services; timezone policy.
- **Downstream:** US-04 needs note/date context; US-05 needs immutable note snapshot; US-06 may refresh future notes after new chart activation.
- **Evidence placeholders:** `[Pending] API` daily identity/cache/fallback/authorization; `[Pending] Content` 12 Vibe + Aura/provenance/safety review; `[Pending] Offline` today/stale/empty/native lifecycle; `[Pending] Visual/A11y` Cosmic Glass light/dark/reflow; `[Pending] Native release gate` protected cache/deep-link/device proof, web/PWA companion only.

## 20. Cosmic Glass Signal screen contract

S13–S15 dùng direction **02 — Cosmic Glass Signal**: Note là opaque reading surface có hierarchy mạnh nhất; smoky-lilac glass dành cho persona pill, mood handoff, disclosure và navigation. Dark/mist-light dùng chung component order; chỉ dùng Be Vietnam Pro, 4.5:1 normal text, 44px targets, 200% text và 320/390/430px không overflow. Summary chỉ dùng `Vibe · <3–5 chữ>` hoặc `Aura · <3–5 chữ>` theo contract server; factual placements/depth/precision ở provenance.

## 21. Canonical delta — Personal Signal Daily Note (2026-09-14)

Phần này là authority mới cho Home và **thay thế hierarchy đặt Mood cạnh/trước Note, context-free-only API và CTA cũ** ở mục 2, 4–8, 10–12, 14–18 và 20 khi có xung đột. Visual/hierarchy authority: [`../design-directions/signal-note-2026-09-14/README.md`](../design-directions/signal-note-2026-09-14/README.md).

### Hierarchy bắt buộc tại Home

Ở 390×844, user phải scan trong 3–5 giây theo đúng thứ tự:

1. Date và greeting.
2. **Context Dial**: bốn lựa chọn scan nhanh `Để Lá chọn` (`auto`), `Công việc` (`work`), `Quan hệ` (`relationships`), `Giao tiếp` (`communication`); disclosure `Thêm 2 góc` mở `Năng lượng` (`energy`) và `Chăm mình` (`self_care`).
3. **Cream Note** là dominant surface: một thesis cụ thể, body ngắn, source line `Chart giữ nguyên · chỉ đổi góc đời thường`.
4. Collapsed **Vì sao hôm nay?**: chart evidence, precision, current-sky/fallback status và version provenance bằng ngôn ngữ dễ hiểu.
5. Một acid-lime **micro-action** có thể đảo ngược; không dùng action để ép quyết định quan hệ, sức khỏe, tài chính hoặc công việc hệ trọng.
6. **Resonance**: `Trúng`, `Chưa trúng`, `Đổi góc`.
7. Mood check-in của US-04 là secondary section bên dưới feedback; sau đó mới tới bottom navigation `Hôm nay / Khám phá / Đã lưu / Mình`.

Cream paper chỉ dành cho interpretation; glass dành cho context/disclosure/feedback/navigation; lime chỉ dành cho selected state và single primary action. Be Vietnam Pro là typeface duy nhất. Disclaimer luôn kề Note: `Một góc để tự soi, không phải chỉ dẫn cố định.`

### Context boundary

| Contract | Quy tắc canonical |
|---|---|
| Allowlist | Chỉ sáu enum `auto/work/relationships/communication/energy/self_care`; reject unknown và extra fields. |
| Transport | Private POST body; không query/path/URL/history/referrer/access-log key. Baseline `GET /daily-notes/today` vẫn context-free. |
| Client state | Selection mặc định chỉ ở component/query memory. Không implicit preference trong localStorage, IndexedDB, service worker, Capacitor Preferences hoặc analytics. |
| Server state | Có thể giữ lens trong owner-scoped, encrypted, versioned reading revision để reproducible output; private responses `no-store`. |
| Allowed effect | Chỉ đổi manifestation đời thường và micro-action. |
| Invariants | Chart snapshot, selected/hero factors, evidence refs, precision, confidence, source/knowledge/rules versions không đổi theo context. |
| Cache | In-memory key/scope phải chứa context/revision; không hiển thị stale cross-context result như mới. Persistent baseline-note cache không được biến thành context-preference store. |
| Public boundary | Context và contextual private prose không vào share/public DTO, logs, crash report hoặc analytics. |

`Đổi góc` không tự rotate hoặc tự học. Nó chỉ focus/open Context Dial, chờ explicit lens tap; cancel giữ nguyên Note. Automatic ranking/adaptation, profile inference và free-text context đều ngoài scope.

### Resonance consent, lifecycle và controls

- `Trúng`/`Chưa trúng` lần đầu mở just-in-time disclosure cho purpose/version `reading-resonance-v1`: thu gì, dùng để cải thiện cách diễn đạt/personalization, không phải vote về astrology, retention ≤30 ngày, không tracking, quyền reset/tắt/xóa.
- Chỉ explicit confirm mới ghi. Cancel/decline vẫn dùng trọn Note, không tạo feedback row và không dark pattern. Consent ledger phía server là authority; không dùng local consent flag làm proof.
- Payload allowlist chỉ gồm feedback enum `hit|miss`, note/revision identity và protocol metadata cần thiết (góc đang đọc không gửi và không lưu, US-30 AC-LC-07, #1275). Không free text, raw DOB/chart, note prose, inferred trait hay analytics identifier.
- Write phải owner-bind, CSRF/trusted-Origin protected, enum/extra-field validated và idempotent theo note/revision. Record được mã hóa at rest và có `expires_at` không muộn hơn 30 ngày sau tạo.
- `Reset feedback`: xóa toàn bộ resonance rows của owner nhưng giữ `reading-resonance-v1` consent để lần tap sau không cần xin lại nếu version còn current.
- `Tắt phản hồi`: xóa resonance rows và revoke `reading-resonance-v1`; lần `hit/miss` sau phải xin consent mới. Whole-guest delete cascade feedback, consent và mọi owner-scoped data; client chỉ báo thành công sau server success rồi clear in-memory/device caches.
- Feedback chưa được dùng cho adaptive ranking, diagnosis, personality inference, advertising hoặc third-party model training trong release này.

### AC bổ sung/thay thế

- **AC21 — First viewport:** Given 390×844, When Home render, Then date/greeting → Context Dial → dominant cream Note là scan order; Mood không cạnh tranh với ba phần này.
- **AC22 — Context effect:** Given cùng owner/note/revision và hai lens hợp lệ, When projection đổi lens, Then manifestation/action đổi rõ nhưng chart facts, factors, evidence, precision và confidence giữ nguyên.
- **AC23 — Context transport/storage:** Given user chọn lens, When request/cache/public surfaces được inspect, Then lens chỉ đi trong private POST/in-memory scope hoặc encrypted revision; không URL, preference persistence, analytics hay share payload.
- **AC24 — Honest offline:** Given offline/cache stale/mismatched lens, When Home render, Then app nói rõ cached/stale/context availability và không claim freshly contextualized content.
- **AC25 — JIT feedback consent:** Given chưa có current `reading-resonance-v1`, When tap hit/miss, Then disclosure mở; cancel ghi zero rows, confirm gửi only allowlisted enum/lens/note/revision fields.
- **AC26 — Change angle:** Given Note đang hiển thị, When tap `Đổi góc`, Then không feedback write, Context Dial nhận focus; cancel giữ Note, explicit new lens mới đổi framing.
- **AC27 — Feedback security:** Given cross-owner ID, missing CSRF/origin, unknown enum, extra field hoặc replay, When mutation chạy, Then request bị reject/non-enumerating hoặc replay idempotent và không leak owner state.
- **AC28 — Feedback lifecycle:** Given feedback tồn tại, When TTL, Reset, Tắt phản hồi hoặc guest delete xảy ra, Then respectively expire, delete-keep-consent, delete+revoke, hoặc cascade all; UI phản ánh server result.
- **AC29 — Functional hierarchy:** Given Home/Note/Mình, When dùng disclosure, action, feedback, Mood, save/share và bốn nav destinations, Then mọi visible control tới working surface với loading/error/offline/focus/live-region states.
- **AC30 — App-first a11y:** Given iOS/Android, 320/390/430px, 200% text, keyboard/screen reader hoặc Reduce Motion, When dùng Home, Then content reflow, target ≥44px, visible focus, safe-area nav và no-clipping pass.

### DoD delta và release gates

- RTL/E2E proves hierarchy, six-lens payloads, unchanged evidence invariants, JIT consent cancel/accept, enum-only feedback, change-angle no-write, reset, revoke/delete and guest cascade.
- Network/URL/history/log/analytics/cache/share inspection finds no DOB, token, context, feedback history or private prose; owner, CSRF/trusted Origin, `no-store`, encryption and 30-day purge evidence pass.
- Representative users can explain why the Note is relevant and distinguish chart evidence from context-dependent framing; failure returns copy/hierarchy to iteration.
- Production build, privacy/no-mock guards and contracts pass; final assets are synced to Capacitor and the full flow is smoke-tested on iOS Simulator and Android. Web-only success or an unavailable native toolchain is a release No-Go.
- iOS Privacy Manifest/App Privacy and Android Data Safety match actual runtime collection. Resonance is classified as linked product interaction for app functionality/personalization, not tracking, subject to final store/legal review.

## 22. Canonical delta — Aura Cutover + Một việc nhỏ để thử (2026-09-16)

Phần này thay CTA `Mình thử việc này` và cách hiển thị available Aura update khi có xung đột với các mục trước.

- Active/available depth tiếp tục lấy từ reading revision; API chỉ bổ sung profile readiness, transition identity/acknowledgement và receipt allowlist sinh từ accepted evidence.
- Aura không tự thay Note hôm nay. Fullscreen cutover cho phép `Dùng Aura hôm nay` hoặc `Giữ Note hiện tại`; lựa chọn giữ được acknowledge bền vững, còn Home/Note Detail vẫn có lối mở Aura sau đó.
- Note hôm nay đang active trả experiment có cấu trúc server-owned: hành vi reversible, dấu hiệu cần quan sát và quyền dừng. Client không parse hoặc gửi lại prose tùy ý.
  - **Cập nhật 18.11.2026 (#716, kế hoạch 7 tuần, tuần 1 "Giữ việc cho cả 3 loại hồ sơ"):** thay câu cũ "Aura active trả experiment". Khi bật `LA_LANH_KEEP_ACTION_ALL_PROFILES`, cả ba loại hồ sơ (chỉ ngày sinh, giờ khoảng, giờ chính xác) đều được trả experiment cho Note hôm nay và giữ được việc của card lẫn việc nhẹ hơn. Cờ này mặc định **tắt** vì mở thu dữ liệu cho nhóm người mới (R2 loại 4); owner bật khi phát hành. Khi tắt, chỉ hồ sơ giờ chính xác được giữ việc như trước, server từ chối yêu cầu giữ của hai loại còn lại. Note cũ còn trên màn hình sau khi đổi giờ/nơi sinh (lá số cũ) không hiện nút giữ, vì server sẽ từ chối. Ngoài Note hôm nay (Insights, bầu trời cá nhân), experiment vẫn chỉ có ở bản đọc đủ với giờ chính xác. Cùng consent `action-experiment-v1`, cùng loại dữ liệu và thời hạn lưu như trước; không thêm trường dữ liệu nào.
- `Giữ để thử hôm nay` tạo một experiment `chosen` owner-scoped gắn note/revision/lens/action key. Home và Note Detail dùng cùng server state; `Bỏ giữ` xóa ngay và không tạo streak/guilt copy.
- **Home hiện gì khi có việc đang giữ (#741, 19.11.2026):** card Note trên Home dùng đúng bộ nút của Note Detail (một component, một server state): `Giữ để thử hôm nay`, `Bỏ giữ việc này`, `Thay việc đang giữ` có xác nhận, `Mở phần nhìn lại` và kết quả đã ghi. Home không lặp lại hai dòng "Để ý" và quyền dừng của việc đang hiện (đọc ở Note Detail); khối "Việc đang giữ" (khi việc đang giữ khác việc đang hiện) vẫn hiện đủ. Home chỉ đọc experiment khi reading hôm nay có việc giữ được.
- **Mất mạng (#741):** giữ, bỏ giữ và ghi kết quả được gửi ngay, không xếp hàng chờ có mạng. Request lỗi thì màn hình quay về đúng trạng thái server đang có và hiện câu "Bạn đang ngoại tuyến. Ý định chưa được thay đổi; thử lại khi có mạng nhé." Không có request nào tự gửi sau khi có mạng lại.
- **"Hôm nay chỉ muốn đọc" (#700, 21.11.2026):** ô việc nhỏ trên Home và Note Detail có nút `Hôm nay chỉ muốn đọc`. Bấm thì ô thu lại còn một dòng với nút `Hiện lại việc nhỏ`; bấm lại thì mở như cũ. Nút chỉ đổi phần đang hiện: không gửi request, không ghi localStorage hay sessionStorage, không chuyển màn, không hỏi đăng nhập, không tính là bỏ giữ (việc đang giữ vẫn giữ nguyên trên server). Trạng thái nằm trong bộ nhớ của trang đang mở, theo ID của Note hôm nay, Home và Note Detail dùng chung; tải lại trang hoặc sang Note ngày mới thì ô mở lại (US-04 AC12); xoá lịch sử/dữ liệu lá số thì trạng thái này mất cùng. Ba nhãn nằm trong kho câu chữ (`web.action.read-only.*`).
- Mỗi guest chỉ có một experiment chưa đóng. Giữ action khác cần xác nhận và CAS theo experiment ID/version; conflict phải refetch trước khi hỏi lại.
- Người dùng tự mở card đang giữ để nhìn lại; app không tự bật outcome prompt. Outcome `not_tried/helpful/no_difference/not_for_now` đóng experiment, tách hoàn toàn khỏi Resonance.
- Payload không chứa user/client-authored text; mutation bắt buộc owner + trusted Origin + CSRF, private no-store, encrypted bounded payload và purge vật lý ≤30 ngày.
- Thu hồi time/place, xóa revision hoặc guest phải xóa experiment phụ thuộc và clear client query/cache. Từ 18.11.2026 (#716) điều này áp cho cả ba loại hồ sơ: hồ sơ chỉ ngày sinh thêm giờ sinh lần đầu, hoặc hồ sơ giờ khoảng đổi sang khung giờ/nơi sinh khác, cũng xóa việc đang giữ. Gửi lại đúng giờ và nơi sinh cũ không đổi gì nên việc đang giữ còn nguyên.

### AC bổ sung

- **AC31 — Aura split state:** Profile có thể Aura-ready trong khi active Note vẫn Vibe; UI không đồng nhất hai trạng thái.
- **AC32 — Honest receipt:** Receipt chỉ hiển thị unlock layer có accepted evidence; không suy từ marketing copy hoặc profile level.
- **AC33 — Persistent intent:** Choose/undo/replace/outcome giữ parity giữa Home và Note Detail qua reload/focus/reconnect; stale mutation không ghi đè resource mới.
- **AC34 — No-pressure reflection:** Outcome chỉ xuất hiện khi user chủ động mở card đang giữ; không cạnh tranh với Resonance và không tạo completion pressure.
- **AC35 — Experiment privacy:** No user-authored text, URL/log/analytics/share leakage, cross-owner access, missing CSRF/origin hoặc stale ID/version write; TTL/withdrawal/guest delete xóa vật lý đúng policy.

## 23. Canonical delta — Note-first Context Sheet (2026-09-18)

Phần này thay hierarchy `Context Dial trước Note`, grid bốn lựa chọn và disclosure `Thêm 2 góc` trong mục 21. Data/privacy contract sáu enum vẫn giữ nguyên.

### Hierarchy mới tại Home

1. Date, greeting và lớp đọc hiện tại.
2. Dominant cream Note cùng evidence/disclaimer/action.
3. Compact control `Góc đang đọc · Lá chọn|Công việc|Quan hệ|Giao tiếp|Năng lượng|Chăm mình`.
4. Resonance `Trúng / Chưa trúng / Đổi góc`.
5. Các section phụ như Mood, save/share và navigation.

Tap compact control hoặc `Đổi góc` mở cùng một scoped sheet. Sheet hỏi `Bạn muốn Note giúp nhìn rõ điều gì?` và mô tả tác dụng của từng lens trong đời thường. Cancel giữ nguyên note/revision/context và không gửi request. Chọn lens đang active chỉ đóng sheet; chọn lens khác mới gọi contextual projection. Request lỗi giữ sheet cùng Note cũ để retry.

### AC bổ sung/thay thế

- **AC36 — Note-first:** Given Home có Daily Note, When render tại 390×844, Then Note đứng trước Context control trong scan order và không có context grid ở first viewport.
- **AC37 — Outcome-based lens:** Given context sheet mở, When user scan options, Then mỗi lựa chọn nói rõ Note sẽ giúp nhìn việc gì; không hỏi user category mơ hồ hoặc thu free text.
- **AC38 — One sheet, two entries:** Given compact control hoặc `Đổi góc`, When tap, Then cùng accessible sheet mở; Escape/close trả focus về trigger và không đổi Note.
- **AC39 — Honest mutation:** Given lens mới được chọn, When request pending/error/success, Then lần lượt khóa dismiss, giữ Note cũ + cho retry, hoặc đóng sheet + cập nhật chip/content; evidence invariants của AC22 vẫn giữ.

## 24. Canonical delta — Trang giấy buổi sáng và Mầm đọc câu mở (2026-10-22)

Trạng thái: **nháp, chờ chủ sản phẩm duyệt.** Nguồn: [PRD Nơi bình yên v0.4](../foundation/la-lanh-noi-binh-yen-prd.md) §0.1, D18. Phần này không thay content contract, cache, provenance, lens hay evidence của các mục trước; chỉ thêm hình thức trang giấy, giọng đọc câu mở và lối sang nơi bình yên.

### Bản chất cần phục vụ

Lá Lành là nơi tìm được những giây phút thư giãn bình yên, vui vẻ, những khoảnh khắc giúp bạn cảm giác được hiểu. Trong buổi sáng, **Note phục vụ phần "được hiểu"**: câu mở gọi đúng một tình huống đời thường, đọc trong 3–5 giây. Phần "bình yên" thuộc nơi bình yên; phần "vui vẻ" đến từ Mầm.

### Hình thức "trang giấy"

- Giữ Ultraviolet Paper. Thẻ Note là một trang giấy kem có vân rất nhẹ (tham chiếu R6 trong PRD), **câu mở (`hook`) là dòng chữ lớn nhất**, phần tình huống và việc nhỏ bên dưới giữ nguyên ngân sách chữ hiện hành (title 3–11 từ, scene 8–40, advice 4–24, tổng ≤ 70).
- Minh họa vẽ tay hiện có (hành tinh, sao, bộ bài) giữ nguyên quy tắc chuyển động 2026-10-08. Không đặt video, ảnh chụp hay nền động sau chữ của Note.
- **Mầm Aura** ngồi ở góc dưới trang giấy, cỡ ≤ 56 px, cùng chất vẽ tay; dùng đúng [AuraSproutCompanion](../../apps/web/src/shared/ui/companion/AuraSproutCompanion.tsx), chỉ trạng thái thức/ngủ theo giờ, không dùng các trạng thái lớn dần, phụ kiện, lễ hội trong lần đầu.
- Ngay dưới thẻ Note là ô "Sáng nay ở nơi bình yên" / "Nơi bình yên" (sở hữu bởi NBY-01). Đó là lối duy nhất sang nơi bình yên từ Home; Note không thêm nút trùng.

### Mầm đọc câu mở

- Chạm Mầm → Mầm đọc **chỉ câu mở** bằng giọng Mầm (giọng AI, PRD D16), chip "Giọng AI" hiện cạnh Mầm khi phát. Mầm **không** đọc tình huống, việc nhỏ, evidence, thông tin chart hay disclaimer.
- Audio dựng sẵn offline cho từng câu mở giọng direct trong catalog Daily **raw deterministic** (hiện 90 câu: 15 nhóm tình huống × 6, mỗi câu 8–11 từ — `daily_psychology.py`, `hook = issue.headlines[headline_slot]`), đóng thành **một gói chung** `note-voice` (PRD NBY-09 AC12): đóng sẵn trong app native, PWA tải trọn gói một lần. Không có URL hay request theo từng câu. App chỉ tra gói khi bản đọc thỏa **điều kiện nguồn** của AC43; khi đó băm SHA-256 câu mở đang hiển thị (sau chuẩn hóa NFC/khoảng trắng) và tra chỉ mục bên trong gói. Có mục thì Mầm có trạng thái "có thể nghe"; không thì Mầm chỉ phản ứng vui khi chạm, không phát gì.
- Không có audio cho giọng Roast, bản Luna rewrite, Jyotish, fallback hay bất kỳ câu nào không khớp chính xác; không dùng giọng tổng hợp của hệ điều hành và không gọi dịch vụ giọng lúc chạy.

### AC bổ sung

- **AC40 — Note-first giữ nguyên:** Given Home có Daily Note ở 390×844, When render, Then thẻ Note trang giấy vẫn là nội dung chính đầu tiên, câu mở là chữ lớn nhất, và ô nơi bình yên bên dưới không đẩy câu mở, tình huống hay việc nhỏ ra khỏi first viewport so với hiện tại.
- **AC41 — Không video sau chữ:** Given Note hiển thị, When inspect, Then nền Note là giấy tĩnh/minh họa; không có `<video>`, ảnh chụp hay canvas động nằm sau chữ Note; tương phản chữ ≥ 4,5:1.
- **AC42 — Chỉ phát khi được chạm:** Given Home vừa mở, When chưa có chạm vào Mầm, Then không có âm thanh nào phát; giọng chỉ bắt đầu sau chạm Mầm hoặc nút "Nghe câu này" tương đương cho trình đọc màn hình.
- **AC43 — Đúng nguồn, đúng câu, đúng file:** Given Note hôm nay có `fallback_used = false`, bản đọc đang hiển thị `reading_projection.active` có `source = "deterministic"`, `tradition = "western"`, `purpose = "daily_note"`, và Note được yêu cầu bằng giọng direct (không `?voice=roast`), And câu mở khớp chính xác một mục trong chỉ mục gói `note-voice`, When chạm Mầm, Then phát đúng đoạn audio đó trong ≤ 500 ms; Given **bất kỳ** điều kiện nguồn nào không thỏa — kể cả bản `generated` của Luna giữ nguyên câu mở catalog — Then không tra gói, không phát và không báo lỗi. Không suy nguồn từ nội dung hay từ việc hash có khớp (cho phép đọc bản Luna giữ nguyên câu mở là quyết định owner D20, chưa duyệt).
- **AC44 — Không đọc ngoài câu mở:** Given bất kỳ Note nào, When Mầm đọc, Then chỉ câu mở được phát; không có audio cho scene, advice, evidence, chart, disclaimer, giọng Roast hay bất kỳ bản `generated` nào (kể cả khi câu mở trùng catalog), nhất quán với điều kiện nguồn ở AC43.
- **AC45 — Nhãn AI:** Given giọng đang phát, When nhìn vào Mầm, Then chip "Giọng AI" hiện; ⓘ cạnh Mầm mở tấm thông tin giọng (PRD NBY-AI-AC03); chip có nhãn cho trình đọc màn hình.
- **AC46 — Tôn trọng im lặng và người dùng:** Given `navigator.audioSession.type = "ambient"` khả dụng, When công tắc im lặng bật, Then không nghe giọng; Given người dùng tắt "Mầm đọc Note" trong cài đặt, Then chạm Mầm chỉ có phản ứng hình; phát giọng không ngắt nhạc người dùng đang nghe (kiểm trên máy thật).
- **AC47 — Riêng tư:** Given chạm Mầm, When phát, Then **không có request mạng nào** phát sinh từ lần chạm (gói `note-voice` đã có trên máy: đóng sẵn trong app native, hoặc PWA đã tải trọn gói giống nhau cho mọi người từ media origin không cookie, PRD §7.1); không URL, log, error report hay analytics nào chứa câu mở, hash của câu mở hay chỉ số trong gói; trạng thái chỉ trong bộ nhớ. Ranh giới context/private prose của §21 và AC23 giữ nguyên.
- **AC48 — Vui vẻ, không áp lực:** Given chạm Mầm, When không có audio hoặc đang tắt giọng, Then Mầm có một phản ứng nhỏ (nghiêng đầu, chớp mắt) ≤ 600 ms; Mầm không có badge, chấm đỏ, đếm số lần, lời nhắc "nghe đi" hay câu gây áy náy; Reduce Motion tắt phản ứng chuyển động.
- **AC49 — Ranh giới chiêm tinh–cảm xúc:** Given Note và nơi bình yên, When render, Then nơi bình yên không nhận hook, scene, issue, lens hay chart của Note; Mầm ở nơi bình yên không nhắc lại câu của Note.

### Ngoài phạm vi delta này

- Thông báo buổi sáng (vẫn là "story notification riêng" như mục 2; PRD D13 v1.1).
- Sửa lệch hiện có giữa mô tả mốc đổi ngày của US-03 và runtime (server dùng 00:00 giờ Việt Nam, tạo note theo yêu cầu đầu tiên) và luồng "tap notification vào Note" chưa có deep-link handler — ghi nhận ở PRD §14, cần việc riêng.

### DoD delta

- AC40–AC49 có test tự động hoặc bằng chứng trên máy thật (iPhone, Android tầm trung; PWA và Capacitor).
- Ảnh chụp 390×844 trước/sau chứng minh AC40.
- Gói `note-voice` có đủ 90 câu direct hiện hành; test CI phát hiện câu mở mới thiếu audio (cảnh báo, không chặn); e2e chứng minh chạm Mầm không tạo request và bản `generated`/roast/fallback không phát.
- Chủ sản phẩm duyệt chất giọng trên ít nhất 10 câu mở trước khi bật.

## 25. Delta Góc Tiền bạc (2026-11-25)

Trạng thái: đề xuất hợp đồng cho #709/PR #932, chờ review độc lập trước bật. Chưa triển khai; không thu dữ liệu mới. Căn cứ: [quyết định kiến trúc #709](../decisions/2026-11-25-goc-tien-bac-kien-truc.md), AC1–AC5. Đây là chỗ review ngoại lệ đối với §21–23 và AC25/29/33–35; các góc khác giữ nguyên hợp đồng. Nếu delta không được duyệt, giữ tắt và giải quyết lại thiết kế, không tự bỏ AC.

- Money chỉ cho Daily với một trong bốn chuyện ở quyết định §2, không số tiền/free text/chọn sẵn/suy luận từ mood hay lịch sử. Mã và prose chỉ trong POST/memory hoặc envelope mã hóa; không ghi preference và không tự điền khi reload/sang ngày mới.
- Note tiền hiển thị việc nhẹ/thường để đọc. Chưa tạo held experiment hay resonance feedback từ revision đó; không hiện nút ghi trực tiếp, API từ chối cả lens money và ID revision tiền kèm lens giả. Không gán feedback/việc tiền cho bản nền.
- Muốn giữ việc/gửi feedback, người dùng chủ động mở bản nền riêng và xác nhận hành động đang thấy; không âm thầm chuyển bài hoặc thay nội dung khi bấm. Bản nền áp dụng đủ AC25/27–29/33–35, gồm consent/TTL hiện có. Chia sẻ/lưu riêng theo [US-05 §21](US-05-luu-va-chia-se-note.md#21-delta-góc-tiền-bạc-2026-11-25).
- Money chỉ nhận voice vắng/direct, dùng renderer xác định sẵn. Khi voice vắng, server luôn dùng direct, không đọc preference/setting cũ kể cả roast; roast tường minh từ chối 422 trước tạo plan/enqueue/AI. Consent AI chung không mở rewrite cho money.
- Tắt kỹ thuật giữ nguyên bài đã nhận, cho đọc/reload/list/export/unsave/rút/xóa khi quyền còn hiệu lực; chặn consent/generate/regenerate/save mới. Withdrawal chặn mọi read/list/export/write đang chạy bằng fence quyền chung và xóa cả saved/hidden root. Không tự đổi bài tiền đang mở sang nền.

| AC delta | Kiểm chứng bắt buộc trước bật |
|---|---|
| AC-MONEY-01 | #711: bốn enum, thiếu/sai/extra/mảng/số tiền/free text bị từ chối, HTTP JSON không phản chiếu input/body/context; direct không AI, voice vắng vẫn direct dù setting cũ roast, roast tường minh 422; facts/evidence/precision/confidence như AC22 |
| AC-MONEY-02 | #711/#712: không tạo held/feedback tiền, kể cả giả lens/revision; mở nền cần chủ động và xác nhận; cancel không đổi bài/không ghi, chức năng nền vẫn đủ AC hiện có |
| AC-MONEY-03 | #712: reload/ngày mới không điền chuyện; nhãn/thông báo R15, không giả định thiếu tiền, status pending chưa được phục vụ; flag-off không đổi bài, read tiếp nhưng save mới bị chặn; stale response/phiên/rút không hiện dữ liệu cũ |
| AC-MONEY-04 | #711: một active cho bốn chuyện trong scope qua rotation; replay không giành active lại. #712: reader/history/saved hiểu contract mới ở SHA sàn rollback, client cũ không nhận enum mới; 360/390 px và AC30 |

DoD delta: reviewer độc lập chốt ngoại lệ hợp đồng này; #710/#711/#712 và đầu việc consent có test API/UI/downstream/canary/native đúng ma trận quyết định §10; owner duyệt chữ nhạy cảm và bật dữ liệu theo R2. Tài liệu không thay biên nhận triển khai, store hay phát hành.

## 26. Delta Ngày chỉ đọc (2026-12-21)

Nguồn: biên bản nghiệm thu L4 mục 9b, nguyên nhân 2: 244 trong 1000 người giả (24%; S1 27%) chê "ngày nào cũng bị giao việc". Lỗi do sản phẩm, không do chữ chờ duyệt: khối việc nhỏ của Daily luôn mở sẵn, nút `Hôm nay chỉ muốn đọc` (§22, #700) buộc người đọc tự bấm mỗi ngày, và mood Đuối, Căng, Lạc trôi chỉ đổi loại việc chứ không bỏ việc. Phần này thêm hai luật để mặc định không phải là "có việc". Cả hai chỉ đổi cái hiện sẵn: việc nhỏ luôn xem được bằng một lần bấm.

Luật 1, **ngày chỉ đọc theo lịch:** thứ Tư và Chủ nhật theo ngày địa phương. Hai ngày không liền nhau, mỗi tuần đúng 2 ngày trong 7, và mọi 4 ngày liên tiếp có ít nhất 1 ngày chỉ đọc. Luật 2, **mood Đuối:** khi mood trong ngày là "Đuối", khối việc nhỏ thu lại như ngày chỉ đọc. Mood Căng và Lạc trôi chưa đổi ở đợt này; L4 đo riêng hai nhóm đó, còn bị chê thì làm đợt sau.

### AC bổ sung

- **AC-QUIET-01 — Lịch cố định, chỉ từ hạt biên tập và ngày:** Given hàm tính ngày chỉ đọc, When gọi, Then nó nhận đúng hai tham số là hạt biên tập (`editorial_seed`) và ngày địa phương, không tham số nào khác, và kết quả chỉ phụ thuộc hai thứ đó: không dùng hồ sơ, lá số, mood, lịch sử, thiết bị hay bất kỳ dữ liệu người dùng nào. Ghi chú: hiện nay `editorial_seed` của Daily chính là ngày địa phương dạng ISO nên kết quả là một lịch chung cho mọi người (cùng ngày, cùng kết quả). Test: kiểm chữ ký hàm chỉ có hai tham số đó, kiểm kết quả không đổi khi đổi bất kỳ dữ liệu người dùng nào quanh nó, và kiểm cùng đầu vào luôn ra cùng kết quả.
- **AC-QUIET-02 — Đúng tỷ lệ và không liền nhau:** Given 365 ngày liên tiếp (qua đổi giờ và năm nhuận), When đếm ngày chỉ đọc, Then mọi tuần có đúng 2 ngày, không có hai ngày chỉ đọc liền nhau, và mọi 4 ngày liên tiếp có ít nhất 1 ngày chỉ đọc.
- **AC-QUIET-03 — Máy chủ tính, client không tính lại:** Given reading của Note hôm nay, When máy chủ trả Note, Then có một cờ boolean `quiet_day` do máy chủ tính theo AC-QUIET-01; client chỉ đọc cờ, không tự tính từ ngày. Cờ không phải trường dữ liệu người dùng và không được lưu thêm ở đâu. Thay đổi hợp đồng API được ghi ở schema và có test hợp đồng; client cũ bỏ qua trường lạ.
- **AC-QUIET-04 — Ngày chỉ đọc hiện gì:** Given `quiet_day = true`, When Home hoặc Note Detail render, Then không có khối việc nhỏ mở và không có nút `Giữ để thử hôm nay`; có đúng một dòng "Hôm nay chỉ đọc, không có việc nào." và một liên kết "Cho mình một việc nhỏ". Bấm liên kết thì khối việc nhỏ mở như ngày thường, kể cả nút giữ. Không đếm ngày, không đếm chuỗi, không câu tiếc nuối hay trách (AC34).
- **AC-QUIET-05 — Mood Đuối:** Given mood trong ngày là "Đuối" (đã lưu hoặc lựa chọn đang chờ, theo đường mood đang dùng hôm nay), When render, Then khối việc nhỏ thu lại giống AC-QUIET-04, liên kết mở là "Xem việc nhẹ hơn" (nhãn đã có) và mở ra việc nhẹ hơn. Đổi mood trong ngày thì khối đổi theo, không cần tải lại. Chỉ thu lại khi bản đọc thật sự có việc nhẹ hơn để mở (`lighter_action` có giá trị). Chưa có việc nhẹ hơn được duyệt thì không thu lại và không hứa gì: ngày đó mở sẵn như hiện nay, không có dòng "Hôm nay chỉ đọc" và không có nút "Xem việc nhẹ hơn". Mood khác giữ nguyên như hiện nay. Không thêm đường truyền mới cho mood: client dùng đúng nguồn mood đang dùng hôm nay, không thêm request, không thêm trường.
- **AC-QUIET-06 — Việc đang giữ không mất:** Given người đọc đã giữ một việc từ trước, When ngày chỉ đọc hoặc mood Đuối, Then khối "Việc đang giữ" vẫn hiện như AC33, ngay cả khi ô việc của hôm nay đang thu lại, trên cả Home và Note Detail; việc đó không bị tính là bỏ giữ, và nút "Bỏ giữ việc này" vẫn dùng được; chỉ ô việc của hôm nay thu lại. Nếu bỏ giữ thất bại (mất mạng hoặc máy chủ từ chối), lỗi vẫn hiện ngay trong khối đang thu lại như mục 22, và việc vẫn đang giữ để thử lại.
- **AC-QUIET-07 — Nút đã có giữ nguyên:** Given ngày thường, Then `Hôm nay chỉ muốn đọc` và `Hiện lại việc nhỏ` (§22, #700) hoạt động như cũ.
- **AC-QUIET-08 — Không dữ liệu mới:** Không request mới, không localStorage hay sessionStorage, không phân tích theo ngày chỉ đọc. Trạng thái "đã mở việc hôm nay" nằm trong bộ nhớ của trang, mất khi tải lại hoặc sang ngày mới và khi xóa lịch sử hay dữ liệu lá số (US-04 AC12). Không đổi Note đã snapshot (US-04 AC14). Không đụng quyền thu dữ liệu: không có mục chờ owner loại 4 (R2).
- **AC-QUIET-09 — Không đá nhau với AC17:** AC17 và quy tắc "trùng tối đa 40% trên 5 trục" của US-21 chỉ áp cho ngày có việc hiện. Ngày chỉ đọc vẫn có câu mở, tình huống và căn cứ lá số như thường; chỉ ô việc nhỏ thu lại. Chuỗi `chart fact → ... → micro-action → căn cứ` của các ngày khác không đổi. Không thêm lời khuyên y tế hay chẩn đoán cho mood Đuối.
- **AC-QUIET-10 — Chữ:** Câu "Hôm nay chỉ đọc, không có việc nào." và nhãn "Cho mình một việc nhỏ" vào kho câu chữ ở trạng thái pending, loại `reading`, tiếng Việt đời thường, ngắn, không câu thơ, không giải thích kỹ thuật (R15). Chưa được duyệt thì không tới người dùng: máy chủ chỉ gửi `quiet_day` khi cả hai câu đã được duyệt; còn một câu pending thì trường vắng hẳn (như cờ tắt), kể cả khi bật cờ. Test: bật cờ với câu pending thì phản hồi không có khóa `quiet_day`.
- **AC-QUIET-11 — Cờ tắt mặc định:** Toàn bộ §26 nằm sau một cờ tắt mặc định; cờ tắt thì Daily chạy đúng như trước §26 (có việc nhỏ mở sẵn mọi ngày). Không bật cờ trong PR này; bật là quyết định phát hành (R12).
- **AC-QUIET-12 — Đo kết quả (L4):** Chạy lại bộ 1000 người giả cùng rubric trên bản bật cờ (chỉ trong mô phỏng): nhóm lời chê "ngày nào cũng bị giao việc" từ 24% xuống nhiều nhất 12%, và điểm "hiểu" không tụt quá 0,05 so với S2 (2,81). L4 đo riêng nhóm mood Căng và Lạc trôi. Đây là mô phỏng, không phải người dùng thật; không đạt thì giữ cờ tắt và chỉnh con số ngày chỉ đọc sau khi đo.

DoD delta: test lịch (AC-QUIET-01, 02), test hợp đồng API cờ `quiet_day` (AC-QUIET-03), test UI cho ngày chỉ đọc, mood Đuối (có và không có việc nhẹ hơn), việc đang giữ trên Home và Note Detail kể cả khi bỏ giữ thất bại, và cờ tắt (AC-QUIET-04 đến 07, 11), test máy chủ cho câu pending (AC-QUIET-10), ảnh 360 và 390 px của ngày chỉ đọc, chữ mới pending trong kho câu chữ.
