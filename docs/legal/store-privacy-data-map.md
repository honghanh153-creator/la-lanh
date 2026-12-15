# Lá Lành — store privacy data map

Last reviewed: 2026-10-29 (data export delta; earlier local engineering delta 2026-10-09). This is an engineering disclosure map, not legal advice. Final answers must be reconciled against the signed release binary, production data flow, every SDK and the store console wording at submission time.

Design-only addition: 2026-11-25, money context (#709), inventoried below. This addition does not re-certify the runtime, earlier deltas or current legal/store sources.

## Runtime posture

- Product target: Capacitor iOS/Android app; web is a companion and QA reference.
- Account: guest-first; a pseudonymous guest ID owns the profile before login.
- Tracking/advertising: none implemented.
- Analytics: none implemented for reading text, chart factors or personal fields.
- External content provider: production off by default. If enabled after governance, it receives only an allowlisted derived ReadingPlan; never raw birth values, coordinates, identity/session/chart IDs or free text.
- Current web beta processors: Hetzner VPS in Germany and Supabase in Frankfurt, Germany, as named in the beta privacy notice and deployment register. Google Cloud is not the deployed route. External rewrite activation adds OpenAI as a separate processor; review the applicable Law 91/2025/QH15 and Decree 356/2025/NĐ-CP obligations, DPA, processing destinations and retention before sending derived user content.
- Transport: production native build requires an absolute HTTPS API URL. Android cleartext and mixed content are disabled.
- Native session: authentication credential stays in a production `Secure` + `HttpOnly` API-domain cookie; only the separate CSRF token is persisted in app-local storage. Native requests carry a marker for origin handling, but still require the CSRF token and cookie.
- Deletion: in-app guest deletion removes first-party server records, exact saved/share revisions and device personal caches; generated attempts are tied to the same deletion epoch/cascade.

### Session-isolation engineering delta — local, 2026-10-09

- Private in-memory fallback is tagged with the current guest epoch, local request generation and
  CSRF-cookie change marker. These tags verify cache freshness, not authentication. The server
  still verifies HttpOnly credentials and requires owner/source-guest agreement on owner routes.
- A browser-local random cross-tab notice contains no epoch, birth field, reading, token or user ID.
  It is a trigger to recheck the server, not an accepted identity. It remains local; no telemetry or
  new third-party processor is added. Native cookie/storage behavior needs separate device testing.
- On a known session change, private caches, queues and in-progress drafts are cleared and pending
  responses cancelled/fenced. This does not delete the previous person's server profile or revoke
  their independent sessions. Rechecking offline hides private content rather than displaying it
  without verified ownership. The UI warns before a deliberate new guest start.
- Daily meaning selection reuses existing derived chart factors. No new birth, mood, free text,
  background, location or relationship fields are collected. Static synthetic collision evaluation
  is offline; other users' private readings are not scanned to enforce unique prose.
- The Daily mood check-in can be stored application-encrypted at rest (migration `20261111_0042`).
  The first release ships only the reader and keeps writing plain values; new and changed entries
  are encrypted once `LA_LANH_MOOD_ENCRYPTED_WRITES` is turned on in a later release. Entries
  written before that keep a plain value until changed or expired with their Daily note; collection,
  purpose, retention, export and deletion are unchanged.
- Daily fallback reason `no_window_stable_factor` (#1117 AC2, PR #1152) is a new inference from birth
  data (inexact birth time and a Sun near a sign boundary), default OFF behind
  `LA_LANH_DAILY_NO_WINDOW_STABLE_FACTOR_ENABLED`; turning it on in any environment needs a separate
  owner decision. No new field is collected. The plain column `daily_notes.fallback_reason` keeps
  `incomplete_natal_chart`, the code an ordinary inexact-time natal row already carries, so the
  plain columns do not single the row out; the exact code lives only in the encrypted note content,
  is not logged or shared, and follows the note's retention and deletion. In-app privacy copy, Apple App Privacy and Google Play Data Safety were not re-read
  for this inference: recheck before release.
- These local fixes are not a production deployment, native release approval or complete legal
  compliance assessment. The signed release/runtime remains the disclosure authority.

## Apple Privacy Manifest / App Privacy mapping

The app target includes `PrivacyInfo.xcprivacy` with `NSPrivacyTracking=false`. The manifest deliberately uses conservative categories because the API collects structured birth inputs and derived content even though no contact identity is required.

| Apple category | Lá Lành data | Linked | Tracking | Purposes |
|---|---|---:|---:|---|
| User ID | pseudonymous guest/owner identifier | Yes | No | App Functionality |
| Precise Location | user-selected birthplace coordinates used for chart houses; not device GPS/current location | Yes | No | App Functionality, Product Personalization |
| Other User Content | birth date/time, selected context, mood and user-initiated response fields | Yes | No | App Functionality, Product Personalization |
| Product Interaction | mood/save/share/activation state required to provide the feature | Yes | No | App Functionality |
| Other Data Types | derived natal/transit factors, reading plan/revision and astrology profile | Yes | No | App Functionality, Product Personalization |
| Other User Content | Radar nickname/context, pair consent and minimized relationship result (audience: the invited pair; earlier private-mode results the owner only until they expire); frozen share-card snapshot (tier, one line, relationship, optional initial) shown to whoever holds a card link; kept pair for "Hai bạn tuần này" (the invited person's birth date, encrypted, at most 90 days, only when that person ticks their own box) | Yes | No | App Functionality, Product Personalization |

Before App Store submission:

1. Generate Xcode’s privacy report from the archive and compare it with the app manifest and every SDK manifest.
2. Confirm whether Apple’s current questionnaire expects historical birthplace under Location or Other Data for this exact flow; keep the more protective declaration until counsel/store review approves a narrower one.
3. Do not declare analytics, diagnostics or tracking unless the release binary actually includes them; if added, update consent, inventory, manifest, App Privacy answers and deletion behavior together.
4. Verify required-reason API warnings from the archive. The app’s own Swift code currently declares no required-reason API; bundled Capacitor frameworks carry their own manifests.

## Google Play Data Safety mapping

Use the following as the draft answer source, then map to the current Play Console fields:

| Google category | Lá Lành data | Collected | Shared | Required/optional | Purpose |
|---|---|---:|---:|---|---|
| Personal info — User IDs / Other info | guest ID, birth inputs, derived astrology profile | Yes | No by default | birth date required for core reveal; time/place optional | App functionality, Personalization, Security |
| Location — precise | user-selected birthplace coordinates, not current device location | Yes | No by default | Optional | App functionality, Personalization |
| App activity — App interactions | mood/save/share/activation state | Yes | No | Optional by action | App functionality |
| User-generated content / Other | Lá Chứng response/context where enabled | Yes | Only with an explicit capability link and bounded projection | Optional | App functionality |
| Personal info / User-generated content | Radar nickname/context, pair consent, minimized relationship result, share-card snapshot, kept weekly pair (invited person's birth date, encrypted, ≤90 days, only on that person's own opt-in) | Yes | Invited pair; a card link discloses the snapshot (no birth data, at most an initial) to whoever holds it; raw birth inputs are never exchanged | Optional | App functionality, Personalization, Security |

## Radar hợp gu release delta

- **Owner AR1/AT1/AV1 (21.11.2026), built; both switches stay off at release (state after merging with the shared branch, 2026-12-03).** The owner approved the sentences and wants both on, but `radar_share_card_links` and `radar_weekly_pairs` stay `false` until the enablement conditions under "Hợp gu share card delta" and "Hợp gu weekly pair delta" below are met. What is built for when they are on: the privacy page carries the owner-approved "Thẻ Hợp gu" line; a "Hai bạn tuần này" pair is kept only when the invited person ticks their own separate box on the one-field invite page (unticked by default, owner-approved sentence); without the tick B's birth date is used once and never stored. The sender cannot keep anyone's date. B deletes the pair by withdrawing the result, or with the invite link for the whole 90 days; the sender deletes it from Hôm nay; expired pairs and card links are deleted by the `cleanup_expired` job. The link page and the invite step say the date is stored only if the invited person ticks the box, and the privacy page says who chooses, what is kept, for how long and who can delete it (owner-approved, word for word). While the switches are off no box is offered, `keep_weekly = true` is refused (422) and no row is written.
- **Owner AP2/AQ1 (21.11.2026), supersedes the private-mode lines below for new data.** The self-attested `private_check` is retired: new checks return 410, so A never enters B's birth data. A pair is read only through the invite: in the one-field invite B types only B's own birth date, which is used once in request memory and never stored; B needs no profile or session and keeps the result by the HttpOnly receipt (30 days, withdrawable). Results created before the release keep their 24-hour life. Share-card links (built; off at release until the owner approves the privacy-page line, then on per AQ1): a frozen, AES-GCM-encrypted snapshot (tier, one line, relationship, optional initial) behind a hashed 256-bit token, no longer than the result, revocable, deleted with the result; public delivery is no-store/no-referrer/no-index. "Hai bạn tuần này" (built; off at release; the owner approved its three sentences and wants it on per AQ1, but it stays off until the enablement conditions listed under "Hợp gu weekly pair delta" below are met, and no screen can keep a pair now): when on and the owner keeps a pair, the other person's birth date (date only) and the nickname are stored AES-GCM-encrypted for at most 90 days, deletable at any time and with the owner's data. Apple App Privacy: still "Other User Content" (linked, not tracking); Google Data Safety: "Personal info / User-generated content", shared with the link holder for card links. No new SDK, recipient or tracking.

- Intended public scope is a private, known-person 1:1 Radar. Pool/discovery, 5 hidden cards, mutual, chat and recap (US-14–18) are deferred. Legacy matching routes are still mounted for existing data. Audit P02 (2026-10-22) found that they still accepted new profiles (gender identity, dating intent, preference, age range, region) without matching consent or DOB; the fix gates profile, consent and pool-join writes behind `matching_accepting_new_activity` (default off, HTTP 410 after the owner/CSRF check), keeping consent withdrawal and leaving the pool. Until a release with that fix is live, do not claim matching collection is impossible; existing rows still need the deletion paths and an aggregate count before any purge decision.
- Primary `private_check` lets A enter B's birth data only after attesting that B allowed this use. Raw B DOB/time/place is processed in request memory and must not be persisted as raw inputs, logged, cached or turned into a profile (one exception, built and switched off: a kept weekly pair stores B's birth date alone, encrypted; see "Hợp gu weekly pair delta" below). Retained fields include encrypted nickname/result, attestation timestamp/version, coarse context/voice and keyed retry metadata, for 24 hours of result access (owner decision 2026-10-19; results created earlier keep their original expiry of at most 30 days). Expired rows are hidden at once. The six-hour `cleanup_expired` job deletes them with their rewrite jobs (cascade), nominally within about 30 hours of creation; each run that meets an active rewrite send fence or started generation attempt for that owner defers deletion by one six-hour run, with no hard upper bound (see the Radar spec §6). Backup expiry is a separate lifecycle check. A consented invite result keeps 30 days from acceptance.
- Secondary `radar-pair-v1` invite is purpose-specific and separate from birth-profile consent. B supplies B's own profile and may view or withdraw the pair result for its 30-day life: with the receipt, from B's own guest session without the receipt, or, withdraw only, by proving possession of the invite link (P09 D2). None of these paths collects new data or asks for B's birth data again.
- AL1 invite-first paths (off unless `radar_invite_first_consent = true` and every `privacy.radar.invite-first.*` sentence is owner-approved; until then nothing below runs and the two bullets above describe all Radar processing):

  | | Before AL1 | With AL1 switched on |
  |---|---|---|
  | Invited person (B) | Must create a guest session and a birth profile, then consents under `radar-pair-v1`. | May instead type only B's own birth date and consent under `radar-pair-date-v1`, with no session and no profile. The `radar-pair-v1` path stays. |
  | B's data collected | B's stored birth profile (date; time and place when given). | Birth date only, sent once over TLS and held in request memory for one calculation. Not stored, logged, cached or hashed; no profile, no guest row, `recipient_guest_id` stays null. |
  | Stored for B | Consent version/time, recipient session id, encrypted pair result, hashed receipt. | Consent version (`radar-pair-date-v1`) and completion time on the Radar row, encrypted pair result, hashed receipt. No identifier for B other than the receipt. |
  | B's access and withdrawal | Receipt, B's own session, or (withdraw only) the invite link. | HttpOnly receipt cookie (view, withdraw) or (withdraw only) the invite link. There is no session path because B has no session; a B who clears the cookie can still withdraw with the link but cannot reopen the reading. |
  | A enters B's data (`private_check`) | Date and place required, time optional, under `radar-authorized-input-v1`. | Date alone is allowed under `radar-authorized-input-v2`, which attests the birth date and nothing more. Any time or place still requires `radar-authorized-input-v1`; the API rejects v2 with time or place, and the form asks for the fuller confirmation again. |
  | Derived result | Full-chart or date-only pair reading. | Date-only pair reading (`metadata.basis = "date_only"`) on both AL1 paths. Still derived personal data of both people. |
  | Retention | Invite result 30 days from acceptance; private check 24 hours. | Unchanged: `radar-pair-date-v1` result 30 days from acceptance, receipt for the same 30 days; `radar-authorized-input-v2` private check 24 hours. Same cleanup job and deferral rule as above. |
  | Rights | View, withdraw (deletes the pair result for both sides), owner delete, export from a session. | Same, minus B's session-based view/export on the one-field path (no session exists). Withdrawal by receipt or link deletes the result for both sides. |

  Store declarations: AL1 adds no data category, recipient or purpose. Birth date is already declared as collected for app functionality/personalization, including third-party input; AL1 collects it from one more person type (an invited person without an account) and collects less than before on that path. Apple App Privacy and Google Play Data Safety answers stay as they are; the in-app sentences for these paths are owner-only and block release until approved.
- No current location, GPS, coarse discovery region, contacts import or numeric distance is collected for Radar.
- The API application-encrypts nickname and minimized relationship result. Coarse relationship context and voice are plaintext operational fields within the protected database. Nullable keyed HMAC retry/input digests are derived personal metadata, retained only with the Radar row, not anonymous data. Raw third-party DOB/time/place is not stored as a profile. `radar-result-v2` includes Pair Signature (since `radar-readable-v2`, 29/10/2026: a named tier without a number, three context areas with a level and coarse signal bands; earlier results: three interaction indicators), scenario copy, technical evidence receipts and provenance versions. These remain derived personal data; the change adds no collected field, recipient or purpose, so store declarations are unchanged. Capability and receipt tokens are hashed for lookup and protected by no-store/no-referrer/no-index public delivery. B's receipt (view/withdraw) lasts as long as the consented result, 30 days (owner decision P09 D1, 22/10/2026; was 7 days, which left days 8–30 without self-service).
- Both store disclosures must still include birth date/time and user-selected birthplace because server-side natal calculation receives them, including transient third-party input in private mode, even though Radar never shares those raw values. With weekly pairs on, a kept pair's birth date is stored, not transient (delta below).
- Pair results are derived personal data and should be disclosed as linked product-personalization/app-functionality data, not tracking.

### Hợp gu share card delta — AL1 direction C, 2026-12-03, link not enabled

Two parts with different data handling. Spec: `docs/foundation/la-lanh-radar-hop-gu-spec.md` §1d.

**Card image (on).** Drawn on the person's device from the result already on screen. Nothing is sent to or stored on the server, and no new field is collected. The image holds the tier name, one line of the reading, the relationship and, only when the owner ticks it, the first letter of the nickname. It never holds a birth date, time, place or name. Saving or sending the image is the person's own action outside the app. No change to the inventory or the store answers.

**Card link (built, off: `radar_share_card_links = false`).** While the flag is off the create, list and public read paths answer 404, no row is written and nothing below is processed. Inventory before and after, for when it is on:

| | Before this change | With the card link on |
|---|---|---|
| Stored | Radar row only (see above). | One `radar_share_cards` row per link: random id, result id, owner principal id, keyed HMAC of the link token (the token itself is never stored and is shown once), AES-GCM encrypted snapshot `radar-card-v1` {relationship context, tier name, one line of the reading, optional first letter of the nickname}, created/expiry/revoked times. |
| New collected field | None. | None: the snapshot is copied from the stored pair result. The optional first letter comes from the nickname the owner already typed. |
| Whose data | Owner (A) and the other person (B). | The same two people: the snapshot is a short relationship summary about both. It names neither, and carries no birth data. |
| Recipients | Private mode: owner only. Invite mode: the invited pair. | Anyone who holds a link the owner made, until it is revoked or expires. This is a new disclosure by the owner's own action; no SDK, analytics or third-party processor receives it. |
| Access control | Owner session; B by receipt, session or invite link. | Create, list and revoke need the owner's session and CSRF; the list never returns a token. Public read needs the 256-bit token; every refusal is the same 404; responses are `no-store`, `no-referrer`, `noindex`; tokens are not logged. RLS on, no grants to `anon`/`authenticated`. At most 5 live links per result. |
| Retention | Private check 24 hours; invite result 30 days. | A link expires with its result and never outlives it. The row is deleted with the result (owner delete, B's withdrawal, expiry cleanup, guest or account erasure). A revoked link stops at once; its row, still holding the encrypted snapshot, stays until the result goes. |
| Erasure after restore | Journal kinds `radar_deleted`, `radar_withdrawn`, `radar_invite_revoked`. | Revoking a link appends `radar_card_revoked` (keyed digest of the card row's own id, empty scope, time; no token or content) in the same transaction. Replay keeps a restored card revoked, and replaying `radar_withdrawn` or `radar_deleted` also deletes the restored card rows of that result. |
| Consent | `radar-authorized-input-v1/v2` or `radar-pair-v1` / `radar-pair-date-v1`. | No separate consent exists yet for showing a pair summary to link holders. Whether B must agree first, and the sentence shown to the owner, are owner decisions (R2 kinds 3 and 4) and gate enablement. |
| Access / export | Export lists A's own Radar side (nickname, context, status, dates); never result prose. | The owner sees each link's status and dates in the app. The data export does not list card links yet. Before the flag is turned on, the export must list each link's status and dates, as it does for other share links; the snapshot text stays out, like other Radar result prose. B has no view of A's links; B's withdrawal removes them all. |

Store declarations: unchanged while the flag is off, because nothing is collected or disclosed. Turning the link on needs, first: the owner's decision; the consent decision above; the export change above; the Google Play Data Safety row for Radar to say that a card summary is shared only by a link the owner makes (as the Lá Chứng row does); a fresh check of the current Apple App Privacy and Google Play user-initiated-sharing rules from the official pages; and the matching privacy-policy sentence. These were not re-checked for this delta, since it enables nothing.

### Hợp gu weekly pair delta — AL1 direction C, 2026-12-03, built and switched off

"Hai bạn tuần này". Spec: `docs/foundation/la-lanh-radar-hop-gu-spec.md` §1e. This is the one place where the other person's birth date is stored, so the bullets above that call third-party birth input transient hold only while this stays off or the owner does not tick "keep".

**State now.** `radar_weekly_pairs = false`. The owner approved the three `privacy.radar.weekly.*` sentences on 2026-11-21 (AQ1), and the self-attested private check, the only path that could keep a pair, is retired (AP2, 410). So no row is written and nothing below is processed. Approved sentences alone do not open it; the switch stays off until the conditions in "Not done" below are met.

**Owner AR1 update (built 2026-11-21, merged with this delta 2026-12-03; switch still off).** Where the table and the "Not done" list below differ from this paragraph, this paragraph describes the code. A pair is no longer kept on the sender's tick: the only way in is the invited person's (B's) own separate box on the one-field invite page, unticked by default, with the owner-approved sentence `privacy.radar.weekly.recipient-optin`; the sender's `keep_weekly` is always refused (422). The stored consent version is `radar-weekly-recipient-v1`, and the row also holds the result id (`request_id`, no foreign key) and the keyed HMAC of the invite token (`invite_token_hash`; the token itself is not stored), added by migration 0046. So the rows "Consent / basis" and "B's rights" change: B consents directly by B's own action, and B has a self-service deletion path, by withdrawing the result (receipt, session or invite link) or, after the result is gone, with the invite link for the whole 90 days. Of the "Not done" list, "a way to keep a pair that does not rest on the retired tick" and B's own consent are built; the rest still stands (request channel and the Decree 356 Article 5 deadlines, impact assessment, export, the 90-day number, deployed migration and cleanup schedule, restore drill, store answers). Not yet done for the new paths: when B deletes the pair (by withdrawing the result, or through the invite link) no deletion-journal entry covers the pair row, and replaying `radar_withdrawn` does not delete a restored pair, so a restored backup could bring such a pair back until its expiry; this must be closed before the switch is turned on.

| | Before this change | With weekly pairs on, for a pair the owner ticks |
|---|---|---|
| Stored | Radar row only: encrypted nickname and minimized result. B's birth input is never stored. | One `radar_weekly_pairs` row: random id, owner principal id, owner guest id, relationship context (plaintext, coarse), AES-GCM nickname, AES-GCM birth date of the other person, consent version `radar-weekly-v1`, created and expiry times. |
| New collected field | None. | B's birth **date** (no time, no place), retained. The value is the one A already typed for the check; what is new is keeping it. |
| Whose data | A and B. | B's birth date and the nickname A gave B are B's personal data, held on A's attestation. B has no account, session or receipt in this path. |
| Derived data | Pair reading, kept 24 hours. | A weekly card computed on each read from both date-only charts and the current sky. The card is not stored; it carries no date and predicts no event. |
| Shown | Result to A only. | To A only, on Hôm nay: relationship, the first letter of the nickname, up to three approved lines. Never the nickname, the birth date or a chart. Responses are owner-bound and `no-store`. |
| Recipients | None outside the app. | None. No SDK, analytics, AI provider or third party receives the pair or the card. |
| Purpose | One pair reading. | A weekly reminder for that pair, nothing else. No ranking, matching, profile of B, or reuse in other features. |
| Consent / basis | `radar-authorized-input-v1/v2`: A attests B allowed this use. | The same attestation plus A's separate tick (default unticked) under `radar-weekly-v1`, with the approved sentences shown at the tick. B does not consent directly. On the law and decree text read on 2026-12-03 (review below), A's attestation is not B's consent and cannot be proved as such. Enablement needs B's own verifiable consent, or a different basis that the owner decides and records (R2 kinds 3 and 4). |
| Retention | Private check 24 hours. | 90 days from the tick (draft; the owner decides the number), at most 5 pairs per owner. Hidden at expiry at once; the six-hour `cleanup_expired` job then deletes the row physically. The job skips an owner with an active rewrite send fence or a started generation attempt, so each overlap defers deletion by one six-hour run, with no hard upper bound (same rule as Radar results). |
| Deletion | Owner delete; 24-hour expiry. | "Tắt nhắc cặp này" deletes the row at once. The list and the delete work for every stored pair whatever the state of the feature: switch closed, reading lines not approved, or the owner's chart unreadable. Guest or account erasure deletes the pairs (FK cascade). A manual history clear does not delete a live pair. |
| Erasure after restore | Journal kinds `radar_deleted`, `radar_withdrawn`, `radar_invite_revoked`, `radar_card_revoked`. | Turning a pair off appends `radar_weekly_pair_deleted` (keyed digest of the pair row's own id, empty scope, time; no date, nickname or content) in the same transaction; replay deletes the restored row. Expired pairs are removed again by the cleanup run that the restore runbook requires (option C). |
| Access control | Owner session, trusted Origin, CSRF. | The same for create and delete; list is owner-bound and answers 404 without an owner session. A guessed pair id answers the same 404. RLS on, no grants to `anon`/`authenticated`. |
| B's rights | Private check: ask A to delete, or wait 24 hours (`docs/operations/radar-recipient-rights.md`). | Unchanged channel, longer exposure: B can only ask A, or wait up to 90 days. There is no self-service path for B, because B has no identity in the system. This gap is an enablement decision for the owner, not something the code closes. |
| Access / export | Export lists A's Radar rows (nickname, context, status, dates). | The data export does not list kept pairs yet. Before the switch is turned on it must list each pair's relationship, nickname, created and expiry dates; whether it also returns B's birth date to A is part of the owner decision above. |

Not done, and required before the switch is turned on: the owner's approval of the 90-day number (the three sentences were approved on 2026-11-21, AQ1); a way to keep a pair that does not rest on the retired tick; the consent decision for B, following the review below (B's own verifiable consent is the recommended default); a published way for B to ask, a way to find and delete B's row, and the answer deadlines of Decree 356 Article 5; the impact assessment written or updated for this processing; the export change; the `/privacy` sentence for kept pairs; the deployed migration and cleanup schedule checked on the real system; a restore drill that includes a deleted pair; store answers reconciled as below.

Store declarations. While the switch is off nothing changes: no row is written. When it is on:

- Google Play Data safety: date of birth belongs to Personal info, "Other info". Until now the other person's birth date could be argued as processed ephemerally (held in memory only for one request). A kept pair is stored for up to 90 days, so it is collected, not ephemeral, and the Radar row of the form must say so. It is not shared.
- Apple App Privacy: data sent off the device and kept longer than needed to answer the request counts as collected. A kept pair meets that, so the existing birth-data declaration must cover it as linked data used for app functionality. The Apple page lists no data type that names date of birth; which type the project files it under is a project mapping, as before.
- Google Play User Data policy: consent must follow an in-app disclosure, by a clear affirmative action, before collection starts. The unticked box with its sentences is built for that; the sentences are pending.

Official pages opened on **2026-12-03** for this delta: [Apple App Privacy details](https://developer.apple.com/app-store/app-privacy-details/) (meaning of "collect", data types), [Google Play Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) (meaning of "collect", the ephemeral condition, data types; only the first half of the page was read word for word), [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) (prominent disclosure and consent), and the Official Gazette entry for [Law 91/2025/QH15](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm) (in force 01/01/2026; the entry lists no amending or replacing document). The articles of the law and of Decree 356/2025/NĐ-CP were read the same day; see "Law and decree review" below. Not opened this time: Apple's App Review guidelines. Neither store page addresses data that a user enters about another person as its own case; treating B's birth date as collected personal data is this project's reading. This is research evidence for the delta, not a legal assessment.

#### Law and decree review for the weekly pair — read 2026-12-03

Texts read, from the Official Gazette (Công báo) files, article by article:

- [Law 91/2025/QH15](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf), Công báo 971 + 972 of 24/07/2025, 39 articles. Read in full: Articles 1–24, 29, 37–39. Not read: Articles 25–28 and 30–36 (employment, health, finance, advertising, AI and big data, location and biometrics, recording, state bodies); none covers this flow by its heading.
- [Decree 356/2025/NĐ-CP](https://congbaocdn.chinhphu.vn/180507251028987904/2026/1/17/356signed-1768638052103952849513.pdf), Công báo 18 of 18/01/2026, 42 articles. Read in full: Articles 1–6, 19, 41–42. Not read: Articles 7–18 and 20–40 and the forms in the annex. Cross-border transfer (Law Article 20, Decree Articles 17–18) was not read again here: this delta adds no processor and no destination, and the 2026-11-25 review above covers those articles.

What the text says, and what it means for a kept pair. "B" is the other person, an adult with no account, whom the app never contacts.

| Topic | Provision | Meaning for the kept pair |
|---|---|---|
| What the data is | Law Art. 2(1), 2(5): personal data identifies or helps identify a specific person; the data subject is the person the data reflects. Decree Art. 3(1)–(2): other names and date of birth are on the basic list. Law Art. 12(1): encrypted personal data is still personal data. | B's birth date and the nickname are B's basic personal data, and stay so when encrypted. B is the data subject, not A. |
| Sensitive or not | Law Art. 2(3) leaves the list to the Government. Decree Art. 4(1)(c) lists "information about private life, personal secrets, family secrets". Decree Art. 4(2), 6(4): sensitive data needs access limits, and the person must be told the data is sensitive when consent is asked. | A birth date alone is basic. The row also says which relationship A has with B, and the weekly card is a reading about that relationship. Whether that counts as private-life information is not settled by the text. The project keeps its earlier cautious reading (decision of 2026-11-25): protect it as sensitive, and do not rely on anything that is only open to non-sensitive data. |
| Who consents | Law Art. 9(1): consent is the data subject allowing processing of their own data. Art. 11(1): consent comes before collection. Art. 9(2): it counts only when voluntary and when the person knows the data type, the purpose, the controller, and their rights and duties. Art. 9(4): one consent per purpose, no bundling, silence is not consent. Law Art. 24(2) lets a legal representative act only for children and people without full civil capacity. | Neither text has a rule that lets one adult consent for another. A's tick records A's statement that B agreed. It is not B's consent, and B is never told the four things Art. 9(2) lists. |
| Proof of consent | Law Art. 9(3) and Decree Art. 6(1): the method must make it possible to verify that the data subject consented, when, and to what. Decree Art. 6(2): the controller stores the consent and carries the burden of proof in a dispute. Decree Art. 6(3): no consent by default. | The unticked box meets the no-default rule and the per-purpose rule for A. The stored record (`radar-weekly-v1`, time, owner) proves A's action only. If B disputes it, the project holds no proof from B. |
| Processing without consent | Law Art. 19(1): urgent protection of life, health or rights; emergencies and crime prevention; state activity; carrying out an agreement the data subject made with the organisation; other cases set by law. | None fits. B has no agreement with the project, so point (d) does not apply. |
| Retention | Law Art. 3(2)–(3): only for a specific, clear purpose, and stored for a period that fits the purpose. Art. 14(1)(b)–(c): delete when the purpose is done or the storage period ends. Art. 14(3)–(4): delete safely and prevent unlawful recovery. | Neither text gives a number. 90 days has to be argued from the purpose (a weekly reminder), and a shorter period is easier to argue. Physical deletion at expiry, deletion on turn-off, and the erasure journal that removes a restored row match Art. 14(3). |
| B's rights | Law Art. 4(1): to know, to consent or refuse, to withdraw, to see, to correct, to ask for a copy, deletion or restriction, to object, to complain. Art. 4(4)–(5), Art. 37(1)(e): the controller must make these possible and act in time. Decree Art. 5(1): clear procedures and forms, and the data subject must be able to learn the procedure. Decree Art. 5(2)–(4): answer within 2 working days; withdrawal, restriction or objection done within 15 days; view or correction within 10 days; deletion within 20 days; one extension each, with reasons. | B is not told the pair exists, so B cannot use any of these rights. `docs/operations/radar-recipient-rights.md` gives B a way to ask, but states no deadline and cannot find B's row without going through A. Before the switch is turned on, B needs a published way to ask, the project needs a way to find and delete the row, and the deadlines above apply. |
| A's own duties | Law Art. 4(2)(b), Art. 7(5): every person must respect other people's personal data and must not use it unlawfully. | The sentence at the tick should tell A, in plain words, that A is responsible for having B's agreement. That sentence is the owner's to approve. |
| Impact assessment | Law Art. 21(1), 22; Decree Art. 19(1), 19(3)(c)–(d), 19(4): the controller keeps an impact assessment from the start of processing, files it within 60 days, and it must describe the purpose, the data types, how consent is obtained and the retention and deletion policy. It is updated when the content changes. Law Art. 38(2)–(3) and Decree Art. 41: small enterprises and start-ups may skip Articles 21–22 for 5 years, and household businesses and micro enterprises are exempt, unless they directly process sensitive data or reach 100,000 data subjects in total. | Turning the switch on changes the purposes, the data types and the consent method, so the assessment must be written or updated first. Which enterprise class the operator falls in was not determined here; given the cautious reading on sensitive data above, do not assume the exemption. |
| Platform duties | Law Art. 29: social network and online communication services must state clearly what they collect, publish a privacy policy and give users a way to see, correct and delete data. | Whether the product is such a service was not determined. The duties are met for A (the list and the turn-off button); the `/privacy` sentence for kept pairs is still missing. |

Conclusion for enablement. On the text read, A's attestation is not B's consent under Law Art. 9 and 11, and the project could not prove B's consent under Decree Art. 6. So the flow as built must stay off until one of these is true: (a) B gives B's own consent in a verifiable way before B's birth date is kept (for example a kept pair is offered only after B has accepted through the invite path, which already records B's consent); or (b) the owner decides on another basis and writes down why it fits the law. Option (a) is the default this document recommends. The code change for (a) is not part of this delta. This is a reading of the two texts by the engineering side, not a legal assessment, and it does not decide the question for the owner.

## Deferred Vòng Lá matching release delta

- Matching is 18+ and must use the Play Console Restrict Minor Access control plus an in-app age gate appropriate to the final risk review. The existing birth-date validation alone is not represented as robust age assurance.
- `matching-v1` is purpose-specific and independently withdrawable. Withdrawal removes the user from active discovery immediately; account/guest deletion cascades profile, consent and verification rows.
- Matching stores only a coarse region code for discovery; it does not request current device location, GPS or numeric distance.
- Display name is application-encrypted at rest. Intent, self-declared gender/preference, age range, region bucket and verification state remain operational eligibility data and require restricted database roles, encrypted backups, retention and audit controls in deployment.
- Pre-mutual matching uses a minimized relationship-evidence projection. Raw birth date/time/place, chart payloads, mood, note prose and chat are prohibited from the ranker contract.
- Photo upload is not enabled until private object storage, moderation/verification processing, retry/appeal, deletion and store disclosures are implemented. Runtime must remain fail-closed; no development fixture may become a production auto-pass.
- Chat cannot launch without terms/community rules, filtering, in-app report, block, published support contact and an operational response queue.

Google’s “shared” definition and service-provider exceptions must be checked again before enabling any provider. Even when a processor transfer is not classified as store “sharing”, the privacy notice must still name the category, purpose, retention and destination accurately.

## External generation disclosure gate

The 2026-10-08 local pilot implementation adds explicit `external-content-rewrite-v1` personal
opt-in under `Mình`, default off. The disclosure names OpenAI, derived semantic summaries, no raw
birth/location/identity values or free-form Tarot questions, `store:false`, possible abuse-monitoring
retention (normally up to 30 days; longer when required by law or reasonably necessary to protect
the service or a third party from harm), and the limits of withdrawal. This does not authorize
Radar/Matching or another person's information. A UI choice is not evidence that the provider's
DPA/cross-border requirements have been completed. Production generation is still disabled.

2026-10-13 copy correction (Issue #7, local only): the opt-in and onboarding text now also name
the anonymous astrology labels that are sent (planet, sign, house, aspect), say that Tarot sends a
pre-classified topic instead of the question text, name OpenAI as a US company processing outside
Vietnam, and say that withdrawal cancels queued requests while already shown AI versions stay like
other readings. Still missing before activation: an App Privacy / Data Safety row for OpenAI as a
processor, DPA acceptance and a cross-border transfer impact assessment (Law 91/2025/QH15 Art. 20,
Decree 356/2025/NĐ-CP), and a decision whether to bump `external-content-rewrite-v1` if anyone
consented under the previous wording.

2026-10-13 retention wording (PR #11 review): both surfaces now state the full OpenAI exception
set for abuse-monitoring logs, checked against OpenAI "Your data" (Data retention controls for
abuse monitoring) on 2026-10-13: retained up to 30 days unless longer retention is required by law
or reasonably necessary to protect OpenAI services or any third party from harm. `store:false` does
not remove this retention; only an approved Zero Data Retention arrangement would. A shared constant
and test keep the two surfaces identical.

2026-10-13 companion field (local only): the `daily_home` payload also carries
`companion_meaning`, a fixed editorial brief from the content matrix chosen by the Daily issue key.
It is the same for every reader with that issue. It holds no personal data and nothing typed by
the user, and it does not change the consent scope above. Luna's returned `companion` line is
stored with the generated revision and deleted with it.

The new monthly reservation record has UTC month and conservative nanodollar debit only. It has no
owner identifiers or foreign keys. Preserve this anonymous aggregate after personal deletion to
prevent budget reset. This is not analytics, tracking, or retention of the deleted reading.

Provider generation may only move from `off` to `shadow` or user-visible exposure when all of these are evidenced:

- provider/DPA, subprocessors, inference region and cross-border route reviewed;
- retention wording states that `store=false` does not remove default abuse-monitoring retention; ZDR/MAM status is evidenced, not assumed;
- input allowlist canary proves no raw birth, coordinates, identity, session/chart IDs or free text leaves the API;
- output remains an unavailable candidate until local evidence, anti-influence, editorial and privacy gates pass;
- kill switch returns every surface to deterministic without invalidating saved/shared snapshots;
- Apple/Google disclosures and in-app privacy copy match the enabled environment.

Native release additionally requires the API host to be configured as the cookie domain. `__Host-` cookie names must not be combined with a `Domain` attribute; if the app later moves session credentials to Keychain/Keystore, this map and both store disclosures must be regenerated from the signed binary.

2026-10-20 M1 Daily payload without direct chart facts: the `daily_home` provider payload no
longer carries natal or transit evidence or the chart-selected first sentence of the meaning brief.
It carries Lá's shared catalog wording for the chosen situation and closed labels. The situation is
still chosen from the chart, so the payload reflects it coarsely; on a date-only reading it reveals
the Sun sign (one-to-one `SUN_ISSUES`), and nothing finer (no date, degree, other placement or
identifier). Our assessment, not legal advice, is that this cannot identify or help identify a
specific reader (Law 91/2025/QH15 Art. 2). `Settings` refuses rollout of every other surface,
because they still send chart-derived evidence. The opt-in copy in `Mình` and on `/privacy` says
what is sent (shared constant `OPENAI_REWRITE_SCOPE_NOTICE`) and that Tarot does not use AI yet;
the owner approved this copy on 2026-10-20.

Consent version: it stays `external-content-rewrite-v1` because the new wording **narrows** what
is sent. Whether production already holds v1 consents is not known from code: the consent endpoint
stores v1 even while generation is off, so "generation off" is no evidence that nobody opted in.
The owner either confirms the production state (a read-only count, only on the owner's instruction)
or decides on a version bump; no bump is required merely because the payload narrowed.

Store declarations: on the assessment above, OpenAI receives no personal data from Luna under M1,
so no new App Privacy / Data Safety category is added for it; re-check before any surface that
sends personal data is enabled. The app's own hosting abroad is unchanged by M1.

## Tarot meaning brief delta — local work, 2026-10-09

Tarot rewriting adds an allowlisted, locally authored meaning brief: selected topic,
intent, recognised goal codes, contextual summary and explicitly supported card links.
This is **derived personal content**, not anonymous data merely because names are absent.
It requires the separate external-rewrite opt-in. Raw questions, names, birth values,
coordinates and account/session identifiers remain excluded from provider input.

The provider boundary rejects a missing brief before transport. A failed local reading
gate keeps the selected cards but does not enqueue generation. A rejected rewrite keeps
the local reading; it does not trigger another paid attempt. Existing saved revisions
are not silently rewritten. `store:false` is not Zero Data Retention.

These are source-level controls, not proof of live deployment, legal compliance or
completed processor/cross-border arrangements. Text gates are heuristic, not a guarantee
that every generated sentence preserves meaning. Paid sample review remains a release gate.

## Reading voice delta — local work, 2026-10-11

The app vibe (`direct` or `roast`) is a device-local presentation preference. Daily sends it per
request as `GET /v1/daily-note?voice=roast` or the `voice` body field of
`POST /v1/daily-note/context`; the API applies it at read time and does not store, log or share it.
Stored revisions, share artifacts and saved snapshots stay direct. Tarot stores the effective voice
in the existing coarse `voice` column of the encrypted session row; sensitive questions store the
default voice. Roast Tarot readings are never enqueued for provider rewrite, so no new field or prose
reaches a third party. No new personal-data category is collected.

## Money context design delta — 2026-11-25, not implemented

Source of the design: [decision #709](../decisions/2026-11-25-goc-tien-bac-kien-truc.md). This section describes the selected future flow, not data already collected by the current release. #709 is documentation only, including the decision, this map, US-03/US-05 contract deltas and the review handoff. The API enum, flags, storage, consent and UI are not implemented here. Runtime work must default off; enabling new collection needs owner approval under R2. Existing birth-profile or external-AI consent does not authorize money context. All new user copy stays `status: pending` until approved; #709 writes no privacy/consent/crisis/safety sentences for the app.

### Inventory, purpose and recipients

The closed input is `background_lens = money` plus exactly one `money_situation`: `tuition_or_rent_shortfall`, `month_end_shortfall`, `family_remittance`, or `costly_social_invitation`. No amount, free text, debt, income, assets, family profile, new birth/location field or additional age document is requested or inferred. Sending money home or declining an expensive outing does not establish a shortfall. The choice changes framing and small actions only, with the same chart facts, evidence, precision and confidence. Scope is `DAILY_NOTE`; other reading purposes reject money at the shared application boundary. Money accepts absent/direct voice with deterministic rendering only; absent always becomes direct on the server, without inheriting a prior roast preference/setting. Roast is rejected with 422 before planning/enqueue. Legacy lenses retain their voice behavior. Public lens inputs are ContextProjectionRequest, ResonanceRequest, ExperimentChooseRequest and ShareArtifactRequest, all currently extra=forbid. Only context POST may accept a money situation; the other three must reject money and validate revision provenance, including a forged baseline lens. SavedNoteRequest separately accepts only a revision ID, forbids extra fields and allows money after owner/source/provenance, generation consent and flag checks; it is not subject to the three downstream DTOs' ban. Recheck the generated public contract in #711.

| Data | Purpose | Selected processing/storage and access | Retention / erasure |
|---|---|---|---|
| Lens and one money situation | Personalize this requested Daily reading | Private POST body and session/request memory; then only in existing owner-bound encrypted plan/revision envelopes. No URL, preference store or analytics. Neither the literal money lens nor situation/prose/financial labels may appear in any plaintext column of plan/revision/projection/saved-note tables; only encrypted envelopes and keyed identities | Choice is not reused by default on a later request. Encrypted revisions create a history of money circumstances while retained; lifecycle below |
| Derived money prose, normal and lighter actions | Display/replay exactly the accepted reading | Deterministic builder on the `apps/api` server, no LLM/AI. Private encrypted revision, owned response and memory only | With source revision; no extra retention from viewing or changing lens |
| Saved money reading | Explicit private save | Exact revision in the existing encrypted saved-note mechanism. Saved-list rows show only date and the identical approved neutral label used for baseline notes; no lens, money flag, financial label, prose snippet or money filter in this release. Detail requires current authorization. No plaintext money column or offline queue of money save IDs | Explicit save retains the revision and hidden root beyond the Daily 18–24-hour window, until unsave/withdrawal/profile or account deletion. Unsave removes the child/snapshot and prunes the root when no eligible child/current note remains |
| `lens_variant`, `scope_key`, `plan_key`, `revision_key`, with owner/profile/source/date linkage | Replay, deduplication, isolation and identity validation | HMAC-SHA-256 in existing identity columns with a dedicated versioned key ring, independent of guest_hash_key; provisioning requires owner authorization. Separate canonical formulas are in decision §4: lens binds owner/profile/consent generation only, scope also binds chart/date/purpose but excludes situation/content version; plan/revision bind the situation and their canonical content. Replay checks every retained key before inserting under a rotation-independent owner/profile transaction fence. Scheme/key_id stay encrypted; public versions reveal neither money nor a situation. No new situation index/dedupe table | With the corresponding plan/revision/projection. Derived, linkable personal metadata, not anonymous; repetition remains observable. DB plus key compromise permits guessing. No log, export, analytics or AI |
| Money consent receipt: owner, purpose `money_context`, immutable generation `E` (UUID id), approved version, `accepted_at`, `revoked_at` | Prove authorization for each generation and stop processing on withdrawal | One row per `(owner,purpose,E)` in `consents`, never overwritten by reaccept/upgrade. Version/accepted_at immutable; revoked_at set once. Current unique `(guest_id,purpose)` requires reviewed migration/repository changes in #935/#711. New writes use the current approved generation; reads/saves/export authenticate the exact E in the encrypted record against its unrevoked receipt and version rights, including older compatible versions. Upgrade never silently rekeys old saves. No situation, amount or revision in receipt | Active proof follows the authorized profile lifetime. Define finite justified L and maximum restorable-copy B before enabling. Purge only the revoked E by purge_at = revoked_at + L, without touching active E2. Every backup containing that receipt must expire and identifying markers be purged by D = revoked_at + L + B + six hours, after erasure/replay verification. Restore at/after purge_at must hard-delete the restored E1 receipt, even if snapshot says unrevoked; before that deadline reapply original revoked_at/purge schedule. Never restart L/B/D after restore/reaccept. Reconcile with Decree 356 Article 6 and owner-approved disclosure. Unknown bounds block enablement |
| Money withdrawal erasure marker: owner, purpose, E, original revoked_at, purge_at, D, HMAC scheme/key_ids | Re-apply generation-specific deletion after backup restore | Authenticated encrypted journal envelope under a dedicated journal encryption key, independent of DB snapshots, reading HMAC and guest_hash_key. No situation/prose or ambiguous root digest. key_ids cover every HMAC key that wrote E; keep independently recoverable key ring/old encoding and journal keys through all relevant backups and D. On restore enumerate all P from O's restored records/roots/saves, derive H(k,reading-lens/v1,[O,P,E,money]) for marker keys, match owner/lens, authenticate E and erase all dependent records/hidden roots. No plaintext money column or surviving receipt required; E2 never matches E1. Missing key/journal or incomplete coverage keeps traffic/jobs closed. Restricted access; new services/keys/access need owner authorization | Withdrawal fences and durably records a marker per revoked E before success; purpose withdrawal covers every unrevoked generation then present, not later reaccept E2. Replay exact-E receipt erasure at/after purge_at, including (purge_at,D], before traffic/jobs. Repeated restore retains original deadlines and cannot delete E2. The default 15 days is not proof; cover all restorable copies and purge identifying markers by D after verification |
| Export attachment containing the owner's still-exportable choice/prose/saved readings and minimal consent data | The person's access/provision right | Fresh private export, no retained server copy. Export/list/history/saved/read/write all share the withdrawal permission fence, checked again before response/file handoff. If withdrawal wins, cancel export and erase buffers/temp files; after withdrawal export contains no money data or pending money receipt. Exclude internal plans, identifiers, HMACs, tokens and others' data. Fixed filename; native app-private temporary cache, cleared after system sheet including cancel/failure | Temporary app copy follows export cleanup; a user-chosen file outside the app cannot be erased by withdrawal. Cleanup failure is not deletion success |

Application encryption does not remove personal-data status or store collection. The chosen design retains both the choice and prose; it must not be described as "money circumstances are never stored". It adds no separate preference history, financial analytics or adaptation. The no-storage and prose-only alternatives and their costs are in the decision. If implementation needs a situation or derived identifier outside existing lens storage, it must stop that part under AC2/condition 5 and record the owner gap. The minimal consent receipt is a separately inventoried new flow, not a place to store the situation.

The current map names Hetzner Germany and Supabase Frankfurt as infrastructure processors. The money design reuses the approved hosting flow, subject to confirming the release configuration and processor arrangements. Hosting outside Vietnam still requires cross-border review. No money input, prose, HMAC, queued job or derived context goes to AI/provider/third-party SDK, even with general AI consent on. No new processor or dependency is selected. The dedicated HMAC key ring and independent journal may require secret/access changes; those are unresolved owner actions, with collection off. No secret/IAM/service is provisioned by these documents.

### Downstream boundaries and device copies

| Path | Selected rule before enablement |
|---|---|
| Private POST, GET detail/history, GET saved list and detail, export and associated errors | Owner/source authorization with the shared withdrawal fence before every response/commit, and unconditional `Cache-Control: no-store`; identical policy for accounts with/without money, empty/baseline-only lists and flag off. Never query money presence to select a cache header. CSRF/trusted Origin for mutations/export, abuse limits, redacted validation errors. Remove unauthorized entries before pagination/count, no placeholders. Client cache disabled, no ETag/304 reuse |
| Client, WebView, web/PWA and native storage | Session/request-scoped memory only; clear/fence on session change, withdrawal or leaving flow. No Web Storage, IndexedDB, service worker, Capacitor Preferences or HTTP cache for money data, including derived pending-save IDs. Native cache/backup/temp files require separate MASVS/MASTG verification |
| Share link/image | Never share a money revision or its hook/manifestation/action. Rebuild the baseline from allowed source facts and preview it for explicit confirmation. Share row must not reference money; server checks actual revision provenance, including a forged non-money lens. Keep capability revoke/no-index/no-referrer/no-cache controls |
| Held experiment | Display money actions, but never persist their text/action key/money revision in held experiments. To hold a baseline action the user must open and confirm that baseline; never silently substitute |
| Resonance feedback | No feedback row for money, even with only a revision ID/digest; no feedback buttons on money, no reattribution to baseline. Baseline consent/TTL/reset/revoke remain as before |
| Logging, traces, errors and analytics | No situation, private prose, body, HMAC or exception containing them. No financial telemetry, tracking or advertising |

The proposed formal deltas in [US-03 §25](../user-stories/US-03-doc-note-hom-nay.md#25-delta-góc-tiền-bạc-2026-11-25) and [US-05 §21](../user-stories/US-05-luu-va-chia-se-note.md#21-delta-góc-tiền-bạc-2026-11-25) define the baseline preview, disabled money feedback/hold paths and server-only saved-note exception. Independent contract review and implementation tests remain required before enabling them; these documents do not silently waive existing AC or authorize collection. Privacy guards must check content leakage as well as DTO fields; removing `money_situation` alone is insufficient.

### Consent, withdrawal, retention and age

The consent work item [#935](https://github.com/honghanh153-creator/la-lanh/issues/935) exists, verified on 2026-11-25; no implementer has confirmed acceptance. Coordination must confirm an implementer and independent reviewer. It covers owner-approved copy/version, API accept/status/withdraw, UI disclosure before the first situation POST, multi-generation schema/rights, independent server checks, race protection, erasure/restore and tests. Receipt writes remain off until authorized. Refusal/cancel records zero rows and leaves the baseline usable. A receipt must prove which immutable approved version the person accepted; silence/client flags/birth-profile or AI consent are not enough. Reaccept/upgrade inserts a new E; compatible older unrevoked generations can retain read rights under the approved policy, without granting new purposes. Undefined version compatibility blocks the affected flow pending #935/owner disclosure.

Money withdrawal stops new processing and denies reads immediately, fences pending reads/writes/list/history/saved/export, and removes money plans/revisions, projections, saved money notes and dependent app copies. It leaves baseline/chart/account data intact. Retry cleanup failures without claiming completion; journal/replay requirements and exact-E receipt deadlines are inventoried above and specified in decision §6. Test export paused during file creation and before handoff; withdrawal must cancel it and clear temporary files. A response already completely delivered before withdrawal cannot be recalled. Reacceptance never revives deleted revisions. This erasure choice is a product policy requiring approved disclosure, not a claim that every legal withdrawal mandates immediate physical deletion. Technical flag-off blocks new consent/generation/regeneration/save, cancels uncommitted new writes, and clears unsent choices. It retains authorized read/reload/list/export/unsave/withdraw/delete without extending retention; it never silently switches an open reading to baseline. Existing saved records may replay their saved state, but no new save or recreation after unsave. Test pressing Save or resaving an unsaved note on an open money reading just as the flag turns off: no write, reading retained, state/message follows R15 with new copy pending in #710/#712 and never served before approval.

Keep backend and UI rollback floors for reading/history/saved. For old/unknown-capability clients, derive the full lens HMAC candidate set across retained key versions, all owner profiles and all record-bearing authorized generations (including compatible old versions). Exclude candidates and unauthorized/orphan rows in SQL before ordering/cursor/pagination/count; saved/projection queries join their revision/root identity. No hidden count or money placeholder. Missing keys/incomplete coverage denies the response; do not filter after pagination. #711/#712 must test multiple P/E/key versions, fewer/empty lists and cursor stability. Upgrade/web guidance depends only on client capability, identically for users with/without money; any new copy stays pending. A compatible web path for export/purpose withdrawal/unsave must work without requiring an app install/update before enablement. Old-client full export/account deletion must cover money server-side, independent of its filtered list; these rights paths still require implementation evidence.

Automatic Daily history remains visible at most 24 hours, eligible for cleanup from 18 hours once it is no longer today's note, on a six-hour job. Current notes and saved notes have existing profile-lifetime exceptions; this is not a proven 24-hour physical deletion bound. Money creates no share/experiment/feedback child, but it does create a saved_note child on explicit save. This child can keep a hidden root until unsave/withdrawal/profile or account deletion; it is an explicit long-lived exception, not a 24-hour bound. Withdrawal erases both saved snapshots and money hidden roots. Saved-list and detail endpoints must be no-store, neutral in list display, never queued offline and fenced on withdrawal. Legacy profiles without a clear effective retention policy cannot write money; do not accept history consent on the person's behalf. Viewing/changing angle does not extend retention. Backup/provider lifetimes and restoration are separate; incomplete evidence blocks enablement, even though no AI is called.

Keep the current product-wide 18+ restriction and server birth-date check at onboarding/correction. Tuition does not imply age. Test direct requests, legacy profiles and birth-date edits without adding age/guardian documents. Any expansion to minors requires separate owner-approved work. The distinction between children under 16 in Vietnamese law and the product's under-18 restriction was verified against Article 1 of official consolidated text 108/VBHN-VPQH on 2026-11-25.

### Proposed Apple App Privacy and Google Data Safety answers

These are explicit engineering classifications for the selected design when enabled, subject to current official wording and the signed binary. They do not modify the current release's store submission. Financial categories are a conservative project judgment about the four situations; neither store is asserted to name these codes specifically.

| Data | Apple category | Google category |
|---|---|---|
| Selected money situation | Financial Info → Other Financial Info | Financial info → Other financial info |
| Stored derived prose/reading and saved money content | Other User Content / Other Data Types, plus financial classification where the prose reveals circumstances | App activity → Other user-generated content, plus financial classification where it reveals circumstances |
| Linked metadata, private save state, minimal consent receipt/withdrawal marker | User ID; Product Interaction according to actual fields, with financial context where linkable | Personal info → User IDs; App activity → App interactions according to actual fields, with financial context where linkable |

| Property | Answer for the proposed enabled flow |
|---|---|
| Collected | Yes, after flag/consent/owner gates; off means no new money collection |
| Linked to You | Yes, including pseudonymous guest ownership; HMAC/encryption do not make it anonymous |
| Purpose | App Functionality and Product Personalization; receipt/erasure metadata supports consent and rights, not financial profiling |
| Tracking / advertising | No |
| Google Shared | No proposed store sharing; verify infrastructure recipients satisfy the service-provider exception. Hosting transfers still appear in privacy/cross-border records |
| Required / optional | Optional; baseline reading does not need money data |
| Ephemeral processing | No; the selected design keeps encrypted plans/revisions beyond the request |
| Encryption in transit | Required HTTPS/TLS; confirm the release environment before answering Yes in the console |
| Deletion | Existing profile/account paths plus money-specific withdrawal deletion; require implementation, concurrency and restore evidence before answering operationally complete |

### Privacy copy and official-source gate

`/privacy` needs an addition before enablement covering data types, purposes, processors/destinations, encrypted history, metadata, retention, withdrawal/erasure/export and downstream limits. This is an editorial requirement, not new privacy text. Owner approval and a verifiable separate consent flow are required. Store answers, manifests, disclosure and actual behavior must be reconciled before release.

Official sources were opened and checked on **2026-11-25**. The [decision §8](../decisions/2026-11-25-goc-tien-bac-kien-truc.md#8-nghiên-cứu-g1-và-nguồn-ac5) records the read sections and conclusions, including the alternate official Gazette text used for the scanned decree:

- [Law 91/2025/QH15](https://congbao.cdnchinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf), Articles 9–12, 20–22, 24 and 38. The design retains separate authorization and treats encryption as protection, not anonymization.
- [Decree 356/2025/NĐ-CP official metadata](https://vanban.chinhphu.vn/?docid=216387&pageid=27160), [signed scan](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/01/356-nd.signed.pdf), [readable official Gazette](https://congbaocdn.chinhphu.vn/180507251028987904/2026/1/17/cong-bao-so-18-ngay-18-01-46924signed-1768637757042330005940.pdf), Articles 4, 6, 17–20 and 41–42. Classification/proof/impact-record duties remain deployment prerequisites; do not assume a small-business exemption.
- [Consolidated Law on Children](https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/9/108-vbhn-vpqh.pdf), Article 1. Product 18+ remains stricter than the under-16 definition.
- [Apple App Privacy](https://developer.apple.com/app-store/app-privacy-details/) and [App Review privacy rules](https://developer.apple.com/app-store/review/guidelines/#privacy), data collection/types/use/linkage and 5.1.1–5.1.2. The retained flow is collected and linked; financial mapping is a project inference.
- [Google Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469) and [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en), collection/sharing/types and disclosure/consent/deletion. Stored revisions are not ephemeral; the service-provider exception requires evidence of processor terms.

Source verification supplies AC4/AC5 research evidence, not operational compliance. Still required: official consent issue and accepted assignment; independent US-delta/final-commit review; owner-approved sensitive text, key/access provisioning and new collection; processing/cross-border records, actual backup/restore/receipt purge/native evidence and release/store reconciliation. Collection stays off.

## Official sources

### Rewrite erasure implementation, 2026-10-08

Migration 0030 links encrypted rewrite jobs to the authorizing guest and supported Reading, Tarot or Radar parent. Deleting either a guest or the parent removes the queued payload through database foreign-key cascades. Radar jobs for both perspectives share the same parent linkage. External-rewrite consent withdrawal invalidates the matching queued jobs in the consent transaction. Removing birth precision cancels pending Reading rewrites and erases affected Radar reports for both participants; unrelated birthless Tarot work remains available. A new Radar report requires recalculation with the remaining information.

The scheduled guest cleanup also removes unlocked rewrite envelopes older than 24 hours in bounded batches, including abandoned expired leases, while skipping active leased work. Anonymous conservative daily/monthly debit totals persist independently of personal-data erasure. They do not retain guest IDs, questions, chart facts or generated text. Admitted provider work can delay withdrawal acknowledgement until it finishes or times out. Already transmitted data remains subject to the provider's retention policy; do not promise immediate provider-side erasure.

These are source-level changes, not evidence of deployed configuration, completed store declarations or legal compliance. Check the live migration, retention schedule and provider arrangements before enabling paid rewriting. Vietnam's [Law 91/2025/QH15](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm) is effective from 2026-01-01; this review checked official publication metadata, not a full legal assessment.

- Apple, App Privacy Details: https://developer.apple.com/app-store/app-privacy-details/
- Apple, Privacy manifest files: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
- Apple, Describing data use: https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests
- Google Play, Data Safety: https://support.google.com/googleplay/android-developer/answer/10787469
- Google Play, User Data policy: https://support.google.com/googleplay/android-developer/answer/10144311
- Google Play, User-generated content: https://support.google.com/googleplay/android-developer/answer/9876937
- Google Play, incidental dating or matchmaking: https://support.google.com/googleplay/android-developer/answer/16838200
- Capacitor v8 configuration/cookies/http/security: https://capacitorjs.com/docs/config, https://capacitorjs.com/docs/apis/cookies, https://capacitorjs.com/docs/apis/http, https://capacitorjs.com/docs/guides/security
- OpenAI API data controls: https://developers.openai.com/api/docs/guides/your-data

## Account/history delta — 2026-10-10, not a store submission

**Google SSO update:** UI uses Google via Supabase PKCE, not phone/email entry. Supabase/Google process the login identity, including basic profile name/photo under the default profile scope. The app stores a verified subject UUID and masked email, not a profile photo. The encrypted short-lived PKCE verifier is consumed before code exchange. Code/state exist only transiently in callback memory after URL scrubbing; Supabase access/refresh and Google provider tokens never reach browser storage or become app authorization. No Gmail, contacts or birthday access is needed. Configure only openid/email/profile and verify the actual live consent screen before activation; source code alone does not prove provider settings. Login does not enable external AI consent. Flags stay off until provider identity erasure and live acceptance are complete. See [Google IAM](../architecture/account-iam-and-retention.md).

The local implementation adds optional managed email identity (Supabase subject UUID + masked email), independent hashed device credentials, encrypted short-lived email challenges and keyed quota digests. Provider access/refresh tokens, OTP, raw device secrets and device fingerprinting are not persisted as application content. New private account/history tables enable RLS and revoke public/browser-role grants; the server uses explicit ownership predicates.

Clocks and opt-ins: anonymous profile 30 days inactivity; linked account profile 365 days inactivity with `account-storage-v1`; device access 30 days inactivity; automatic history with `history-retention-v1`: Daily notes (with that day's mood, attached by FK cascade, and their Daily plans and rewrite revisions) are visible at most 24 hours after creation and become eligible for physical deletion from 18 hours once they are no longer today's note, so cleanup can remove them before 24 hours (owner decision 2026-10-20); a Daily note still referenced by an unexpired experiment, resonance feedback or unrevoked share link is kept hidden until those children expire, so they are not cascaded early. Physical deletion is scheduled, not a proven 24-hour bound (current-day exemption, six-hour timer, send fences). Other automatic history at most 30 days. The consent version stays v1: both windows stay within the "at most 30 days" it disclosed, and the copy now names the 24-hour Daily window and the child exemption. Today's note and explicitly saved notes are exempt. The first-link screen discloses account storage and history together and records both acceptances. Do not describe this as two independent switches in that flow. Legacy history remains opt-in with a full 30-day grace. Current chart/readings and explicitly saved notes follow profile lifetime. Access expiry/logout is not erasure. Restore never copies unrelated guest consent. Physical cleanup, backup expiry and provider-side copies have different lifecycles; no immediate erasure of every copy is certified.

On-device retries (audit P04, 2026-10-22): an offline mood check-in is kept in localStorage as `{session_epoch, note_id, mood, saved_at}`, labelled with the session that made the choice (a callback arriving after a session change or device clear stores nothing). It is replayed only for the same session and note before 24 hours from the **first** capture; a failed retry keeps that deadline instead of renewing it, and a later accepted choice clears an older waiting one and leaves a small `{session_epoch, note_id, acked_at}` marker (same 24-hour lifetime) so an older request failing later, even after Home was closed and reopened, stores nothing. Expired, other-session and old-format entries are removed whenever Home opens, online or offline. Offline saved-note intents hold only ids and a timestamp: `save` for 24 hours (the Daily note's lifetime), `unsave` for 30 days (a deletion request for a note that lives as long as the profile); each intent is rechecked (deadline and session) right before it is sent, and a direct save or unsave the server accepts retires older queued intents for the same note in either direction (judged by when each call started), and an older call for that note that fails afterwards queues nothing, in any tab: the accepted call leaves `{session_epoch, daily_note_id, acked_start, recorded_at}` in localStorage for one hour (no content or credential), and recording it and queueing a failed call are serialized across tabs with a Web Lock. Each such write first re-checks, inside the lock, that the same session and session generation still own the call and that the device was not cleared since it started; clear-device increments a counter (`la-lanh-saved-note-clears-v1`, a count only: no id, content or time) that each call captures when it starts, so a callback in any tab whose count changed cannot write note ids back afterwards, whatever the wall clock does. History deletion removes the pending mood and queued `save` intents but keeps queued `unsave` intents so the deletion still reaches the server; clear-device and guest erase remove everything, including those ordering markers (clear-device keeps only that counter). These are device copies, not server retention.

Share links and held experiments (audit P05, 2026-10-22): a share link gives 14 days of access; once it is revoked or expired it previews exactly like an unknown token, and the six-hourly cleanup (and history clear) physically deletes its encrypted snapshot row, including links made from a saved note. Live links are kept. Held experiments expire 29 days 18 hours after creation, so cleanup normally deletes them within 30 days. None of these is a hard physical bound: cleanup skips an owner while a rewrite send fence is open, and backups and provider copies follow their own lifecycles. In-app copy saying other history is kept "tối đa 30 ngày" describes expiry; whether it must also state the possible physical delay is an owner/counsel question (P10).

Lighter Daily action (#627, API and web, not released, no approved sentence yet): the Daily reading can carry a second, lighter action taken from approved catalog copy (`lighter.action.*`), picked from the revision id alone. The server does not read mood to build it and collects nothing new. When a person keeps the lighter action, the held experiment's encrypted payload also stores that catalog sentence (at most 120 characters), so the row shows that the lighter choice was kept; the row is the same held experiment as above, with the same undo, expiry and deletion. The data export lists experiments without their action text, as before. A saved note never stores the lighter action: the saved copy keeps the shape it had before this change, so an earlier release can still read it. Each card maps to one fixed catalog sentence (id and text digest pinned in code), so approving or adding other sentences never changes what an opened card offers. Web (#627 PR B, changed by #674 part 1 on 05.12.2026): on a day whose mood is "Đuối", Home and the note page show the lighter action first, with a button back to the card's own action. The mood used is the one on the mood control: the person's pick that is still waiting to be saved (save pending, no connection, or a failed save) if there is one, otherwise the saved mood. So the lighter action shows the moment "Đuối" is picked; before #674 it waited for the saved mood. This is the first place the mood changes what the person sees; it stays inside the declared mood purpose (App Functionality, Product Personalization) and is not a health inference. The device decides which action to show from the mood it already holds. The waiting pick is held in memory only (the mood value, the time it was picked and the session it belongs to), shared by Home and the note page. It adds no stored field and no request: it is sent only by the existing check-in request, and it is dropped when its save is answered, 24 hours after it was first picked (a timer empties it from memory at that moment, also when no screen is open; sending it again does not renew the 24 hours), on history clear, with the other chart-derived data, and at every session change. The only copy that survives a reload is the offline mood check-in entry described under "On-device retries" above, unchanged. After a reload (#674 part 2, 05.12.2026) Home and the note page put the waiting pick back in memory by reading that same entry, under its own conditions (same session, same note, inside its 24 hours, not replaced by a later accepted pick). The read changes nothing on the device and sends nothing: no field is added, the entry is neither rewritten nor renewed, and only Home sends it again, once. With no connection at all the app cannot check the session after a reload and keeps private content hidden, so nothing of the mood is shown until the session is checked. The person's press on the button (which of the two actions to show) is held in memory only (never in localStorage or sessionStorage), is not sent to the server or to analytics, and is dropped on history clear, with the other chart-derived data, and at every session change. No new request carries the mood; the note page reads the saved mood (the existing `GET /v1/daily-note/{id}/mood`) only when the reading has a lighter action to offer. Before release: decide whether the in-app privacy page needs a sentence about the mood changing the suggested action (privacy copy is the owner's).

Official-source check for the reload read (#674 part 2), pages opened on **2026-12-05**. The changed processing is: the device reads its own waiting mood entry and shows the pick and the lighter action again after a reload, on Home and on the note page. Nothing new is stored or sent. This is research evidence for the delta, not a legal assessment.

- [Apple App Privacy details](https://developer.apple.com/app-store/app-privacy-details/), sections "Data collection", "Types of data", "Data use" and "Additional guidance" (whole page read). "Collect" means sending data off the device and keeping it longer than the request needs; data processed only on the device is not collected and is not disclosed. The reload read is on-device only, so it adds nothing to declare. The mood that the existing check-in request sends is already declared above (linked, not tracking, App Functionality and Product Personalization); "Product Personalization" ("customizing what the user sees, such as … suggestions") covers the mood choosing which suggested action shows. The page names no data type for mood. "Health" covers "user provided health or medical data"; filing the mood under "Other User Content" rests on the product rule that the mood is a self-reported feeling and is never used as a health reading (US-04 AC10). That is a project mapping, as before.
- [Google Play Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), sections "Data collection" and "Data types and purposes" (the first half of the page was read word for word; it holds these sections). "Collect" means sending data off the device; data "only processed locally on the user's device and not sent off device" is out of scope. The reload read adds nothing to declare. The page names no data type for mood ("Health info" is "information about a user's health, such as medical records or symptoms"); the same project mapping applies.
- [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en), sections "Personal and Sensitive User Data" and "Prominent Disclosure & Consent Requirement" (whole page read). Use must stay within purposes the user reasonably expects, and a prominent disclosure is needed when access, collection, use or sharing may fall outside that. The policy does not exempt on-device use. Showing a person the mood they picked themselves, and the lighter action that goes with it, on the same device and in the same session, within 24 hours of the pick, is this project's reading of "reasonably expected"; no new disclosure is added for it.
- Law 91/2025/QH15: [Official Gazette entry](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm) (in force 01/01/2026; the entry lists no amending, replacing or guiding document) and the [Gazette text](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf). Read for this delta: Articles 2, 3, 9, 10, 11, 14 and 26. Article 2(6) defines processing as any activity acting on personal data, so the reload read is processing even though nothing leaves the device. Article 3(2) (specific, clear purpose and scope) and 3(3) (kept only as long as the purpose needs): the read serves the same purpose as the pick itself, and the entry's 24-hour life from the first pick is neither renewed nor extended. Article 9(4)(a) (consent per purpose) and Article 11(1): no new purpose and no new collection. Article 14(1): every existing deletion path (history clear, chart-data removal, session change, clear-device) still removes both the device entry and the in-memory copy; a test covers "nothing is restored after the device entry is deleted".
- [Decree 356/2025/NĐ-CP](https://congbaocdn.chinhphu.vn/180507251028987904/2026/1/17/356signed-1768638052103952849513.pdf) (Gazette 18 of 18/01/2026; Article 42: in force 01/01/2026). Read for this delta: Articles 4, 6, 21 and 42. Article 4(1) lists sensitive personal data; it includes "tình trạng sức khỏe" (4(1)(d)) and "thông tin về đời sống riêng tư, bí mật cá nhân" (4(1)(c)) and does not name mood or feelings. The product treats the five-value mood as a self-reported feeling, not a health status (US-04 AC10), and already handles it as data that needs its own review (session-scoped, 24 hours on the device, not logged). Whether a daily mood falls under 4(1)(c) or (d) is not settled by the text; this delta does not change that question and adds no access, recipient or storage (Article 4(2)).

Open, not changed by this delta and not closed here: (1) the Google Play table above lists mood under "App interactions" with the purpose "App functionality" only, while the Apple table also lists "Product Personalization"; since #627/#674 the mood changes which suggested action shows, so the Google row should be reconciled (add "Personalization") before the next store submission. (2) The basis on which mood is collected by the existing check-in (Law Article 9, Decree Article 6: verifiable consent per purpose, with a notice if the data is sensitive) was not re-assessed here; it belongs to the release review together with the privacy-page sentence above. Not opened this time: Apple's App Review guidelines; the articles of the law and decree not listed above.

Lá line memory on the device (W1, #626, not released, not read yet): localStorage `la-lanh-la-line-memory-v2` holds, per Daily issue, the catalog pair id of the line Lá showed (`la.issue.<issue>.<nn>` or `authored`), that Daily's server date and its revision id, scoped to the current session epoch, at most 64 issues. No sentence text, birth data, mood or device identifier. Nothing reads it yet and this module sends nothing; a later phase sends the pair ids in a request header that is never logged (W1 plan). It is removed by "Xoá lịch sử", delete profile, sign-out and every session change; a count-only `la-lanh-la-line-memory-clears-v1` stays so a callback that started before a clear cannot write it back. It is a device copy, not server retention, and is not in the data export (nothing is on the server). The in-app privacy sentence the owner approved for W1 (17.11) is in the copy registry as `privacy.la-line-device-memory`, still pending its recorded approval; it gates release, not merge.

Birth date correction (US-23, not released): a person can correct their birth date from Mình (`PUT /v1/birth-profile/date`). The same data types are collected, so the store forms do not change. The old date and everything derived from it (chart snapshots, plans, revisions, projections, Daily notes with their mood and feedback, experiments, Radar results and pending invites for both participants, queued rewrite jobs) are deleted in one transaction; time, place and deep consent are cleared and asked again. Saved notes and live share links the person chose to keep stay as frozen copies until they unsave or revoke them; Đã lưu now lists the person's own share links (id, format, status and dates only; never the token or content). A refused under-18/over-120 date is not stored or logged. A keyed counter (guest id and time only, 24 hours) limits corrections to 3 per day. The erasure journal records a data-free `birth_date_replaced` entry so a restore cannot bring the old subject back. Removing birth time or place still deletes every saved note and share link, as its confirmation states.

Deletion journal (audit P07, option A, owner decision 2026-10-22; deployed 2026-10-26 in release `89ebdb0cf6b9`): each explicit erasure or withdrawal (guest erasure, history clear (also the id of each Tarot session, human Tarot request and Radar result it actually removes), birth time/place removal or switch to an unknown time, Radar delete or withdraw, consent withdrawal including resonance and Vòng Lá matching; and, once batches 1 and 2 are released, Tarot session delete, share-link revoke, saved-note unsave, Lá Chứng invite revoke, response withdrawal, result hide and result delete, daily experiment undo and pending Radar invite revoke, each keyed by the row's own random id; and account device sign-out or revoke, keyed by the device row id, #206) appends `erasure_journal` {kind, keyed HMAC-SHA256 of the root id, closed scope such as the consent purpose, time}. No id, content, birth data or label is stored; the HMAC key is the existing server hash key. Purpose: after a restore, re-apply erasures made after the backup so restored copies cannot bring them back. Retention: 15 days by default (`LA_LANH_ERASURE_JOURNAL_RETENTION_DAYS`, at least the oldest restorable backup). Dumps carry the journal rows and a one-row purge horizon (a time only), which together mark which erasures each snapshot reflects, under the dumps' own 14-day retention; an hourly root-only host copy (`/opt/la-lanh/backups/erasure-journal/`, 0600, newest kept plus about two days of older copies) holds the same digests. These are pseudonymous personal data about the fact of a deletion, kept for the person's own erasure right; they are not shared, exported to any third party or used for analytics.

Linked-account erasure first commits a DELETING state that denies all device access, then drains already admitted external sends, hard-deletes the verified identity in Supabase Auth, and finally cascades local app data. A missing admin credential or provider failure returns a private pending error, not a success acknowledgement. Scheduled cleanup retries the same DELETING identity. Disabling new sign-in must not remove the erasure credential. Live provider deletion, database role/cleanup/backup verification and native store disclosures remain release gates; optional Auth delivery is off. This is not a production deletion or legal/store certification. See [Account IAM contract](../architecture/account-iam-and-retention.md).

## Daily rotation delta — B3-1a, 2026-10-17

Daily plans may carry `daily_variety`: a 128-bit HMAC of the profile ID under a selection-only key derived
from the server hash key, the note's calendar-day index, the catalog version, and the closed issue keys
served on the two previous days. It is derived data stored only inside the already-encrypted reading plan,
deleted with the profile, never logged, never returned by the API and never sent to a provider (allowlisted
payloads; covered by a test). No new data type, purpose, recipient or store declaration. The feature is off
until `LA_LANH_DAILY_VARIETY_FROM` is set.

## Tarot question frame delta — B2-1, 2026-10-17

Accepted Tarot questions get a `QuestionFrame`: closed labels for the question form, a scored topic
and an optional action label from a fixed 30-label table. It is derived from the question, stored only
inside the session's existing AES-GCM payload, and expires or is deleted with the session (at most 29 days
18 hours). It is never logged, never returned by the API and never sent to a provider; the Luna payload is
unchanged. There is no new data type, recipient or store declaration.

## Tarot variants delta — B2-4a, 2026-10-18

Each new Tarot session stores a `variants` record inside its existing AES-GCM payload: small integers that
pick the role frames, the lead offset and the headline frame. They are chosen once when the session starts
from an HMAC of the guest ID under the selection-only key derived from the server hash key (the same key
family as `daily_variety`) and the guest's session position. The seed itself is not stored. The record carries
no text, says nothing about the person, expires or is deleted with the session (at most 29 days 18 hours), is
never logged, never returned by the API and never sent to a provider.

The position comes from `tarot_variant_cursors`: one integer per guest (how many Tarot sessions the guest has
started), allocated in the transaction that creates a session so it never repeats after a reading is deleted
or expires. It holds no reading data, has row-level security enabled with no client grants, is never returned
or logged, and is deleted with the guest (foreign-key cascade; guest expiry and erasure remove it). No new
data type, purpose, recipient or store declaration.

## Tarot provider payload delta — B2-4b, 2026-10-18

Luna (the optional AI rewrite) stays off. If it is enabled later, the payload for a framed Tarot reading uses
meaning brief v3: besides the texts it already carried, it sends catalog codes for every text (role frame, lead,
scene, reflection, action) and the closed lean labels (kind, level, action label, option labels). Every string is
rebuilt from those codes and checked before a request is built; a string that traces to no closed label or
catalog code blocks the request. The question, the QuestionFrame, the variant record and the variant cursor are
never sent; lean conclusions and reasons stay local. No new data type, recipient or store declaration.

## Data export and B rights delta — 2026-10-29, not a store submission

- **Right of access / provision:** `POST /v1/session/data-export` (Mình > "Tải dữ liệu của tôi") returns the requester's own data as a JSON attachment: profile dates, linked account (masked email, device dates), consents, history retention, decrypted birth date, time mode/local time or window, place display name and timezone, chart result, visible Daily notes with mood, saved notes, share-link dates/status, unexpired Tarot questions and readings, the person's own unexpired, non-cancelled human Tarot requests (US-24: status, day, topic, spread, question while the app still keeps it, consent version/time, release time and the human reading once released; never the request code, Sheet row or state, or day tally), note feedback, experiments, A's own Radar and Lá Chứng side (nickname A typed, context, status, dates, A's attestation time), B's received Radar consent and dates, and Vòng Lá matching profile/consents/verification status.
- Never in the file: ids, hashes, digests, capability/receipt tokens, CSRF or session secrets, Radar result prose, Lá Chứng responder content, other people's birth data, birthplace centroid coordinates, rows the app already hides (expired Daily history, Tarot, Radar), internal reading/rewrite state.
- Delivery: built on request from a fresh read, not stored or cached server-side (`no-store`, `Pragma: no-cache`, `nosniff`, `no-referrer`, fixed filename `la-lanh-du-lieu-cua-toi.json`), CSRF + trusted origin, 5/min per peer. The web client hands the Blob to the device and keeps no copy; the Capacitor shell writes the JSON to the app's own cache directory with the official `@capacitor/filesystem` plugin, opens it with `@capacitor/share` (system share sheet), and deletes the temp file as soon as the sheet closes (saved, cancelled or failed); if that delete fails, the file stays only in the app-private cache until the OS or app clears it. Neither plugin sends data off the device. Real iOS/Android device testing is still required before release. No third party or SDK receives it, so Apple App Privacy and Google Play Data Safety answers do not change (no new collection or sharing). Play's "users can request data deletion" answer is unchanged; the export is an additional in-app right.
- **P09 D2:** B's self-service screens (session list/view/withdraw, used-invite withdraw, receipt) are in integration since #83; Mình and the privacy page now link B to them and explain what is held. B is never asked for birth data again. Inventory and open questions: [plan](../plans/2026-10-29-privacy-export-and-b-rights.md).

## Hỏi Lá bằng lá số delta — AK2, 2026-11-20

"Hỏi về tháng này" answers a topic from the person's stored chart and this month's transits
(`app/domains/month_answer`, `/v1/month/*`). It reads the existing birth snapshot and, for an
exact time, recomputes the chart from the existing encrypted supplement; it collects no new
birth, place or identity field and calls no third party or AI service.

- **Request:** closed values only: a topic label and, optionally, one of 18 preset question ids.
  There is no typed-question box (owner chose AS1 on 2026-11-21), so no free text is collected and
  no consent or separate crisis notice is needed for this screen. A request carrying free text is
  rejected by validation and never read.
- **Answers:** answers, the on-tap easier window and the Khám phá month card are computed per
  request and not stored, cached or logged (`Cache-Control: no-store`). No row is written; a test
  compares every table's row count.
- **Saving (US-25 AC12):** nothing is saved automatically. "Lưu" sends a topic and an answer key
  only; the server recomputes the answer and stores the composed answer (topic label, preset
  question and its tip if one was picked, three parts, basis, disclaimer) in `saved_month_answers`,
  AES-GCM encrypted with the row id as context, never a date window. Own list, deletable one by
  one; delete appends a `saved_month_answer_removed` erasure-journal entry (keyed digest, no
  content). Retention: until the person deletes it, removes birth time or place (deleted with saved
  notes and share links), or the guest is erased (cascade). Included in the data export as
  `saved_month_answers`. RLS on, no grants to `anon`/`authenticated`. At most 200 per guest.
- **Declarations:** App Privacy and Data Safety answers do not change (no new data type; derived
  astrology content is already declared).

## Situation chip delta — #706/#1122, 2026-12-12, built and switched off

The "Mình đang…" chip on Home lets a reader pick one of four situations (`job_search`, `study_and_work`, `money_tight`, `family_pressure`) to see one of two fixed stories. It is built behind the build-time constant `SITUATION_CHIP_ON = false` (`apps/web/src/features/home/situation/flag.ts`); it is in no release (`origin/main` has no `home/situation` directory). This section records what the chip does when switched on. It does not enable it, does not approve any notice or privacy sentence (R2), and does not re-certify the runtime or earlier deltas. Packet: [`docs/reviews/1122-situation-chip-enable-packet.md`](../reviews/1122-situation-chip-enable-packet.md).

| Data | Where it lives | Purpose | Retention | Deletion | Never leaves the device? | Evidence |
|---|---|---|---|---|---|---|
| The picked situation (one of four values, or none). Chosen by the reader; the app infers nothing about the reader from it | Memory of the page's chip component only (React state). Not in Web Storage, cookie, IndexedDB, Cache API, service worker, URL, history, `window.name`, title, native storage or any file | Choose which of two fixed stories to show now | Until the page is closed or reloaded, or "Bỏ chọn" is pressed. No timer, no copy | Nothing is stored, so nothing is deleted by account or guest deletion. "Bỏ chọn", reload or closing the page clears it | Yes. No request, header, query, body, log, error report, analytics event, share link or image carries it. No server field or table exists | `situations.test.ts` source scan (no storage, network, log, URL, share or query API in the chip files); `SituationChip.test.tsx` and `HomePage.situation.test.tsx` (no `fetch`, no API call, no console output, storage, cookie, URL and title unchanged); `situation-chip-width.spec.ts` leak case in a real browser build with the flag on (request URLs, headers and bodies, console, page errors, URL, Web Storage, Cache API, IndexedDB, `window.name`, `history.state`, referrer; negative control: a planted mark is caught) |
| The story shown (headline, scene, action) | Rendered on screen from a fixed list in the app bundle. Picked by the situation and the note's calendar day (`storyFor`, pure) | Show a story close to the reader's situation | While displayed | Same as above | Yes. The list ships with the app; the pick is computed on the device | `situationContent.test.tsx` (each option shows exactly its two registry stories on consecutive days, none from another option) |
| Note date used for the day number | Already on the page as part of the daily note; read, not copied | Alternate the two stories day by day | Not stored by the chip | Not applicable | Not sent by the chip | Same tests |

Not collected, not inferred, not stored, not cached, not logged, not shared, not exported, no third-party SDK. The chip adds no field to the guest profile, the daily note, the data export or the erasure journal. It does not use birth data, mood, relationship data, identifiers or tokens. The situation is a reader's own life circumstance (money and family are among the topics the money-context delta above treats as sensitive). That is why the chip must stay device-only: saving or sending it would make it a new personal-data field and would need owner approval, consent and a new map entry first (#707 is that separate, blocked item).

Store declarations: no change. Apple App Privacy treats data processed only on the device as not collected; Google Play Data safety leaves out data that stays on the device and is not sent off it. Both pages were opened on 2026-12-12 (packet, section 6). If the chip ever stores or sends the choice, redo this section, the store answers and `/privacy` before release.

Gaps, stated so they are not read as proven:

- The browser leak case runs a temporary web build with the flag on and service workers blocked by the test config. The native Capacitor builds (backups, app-switcher snapshot, OS accessibility services reading the live region, crash reports) were not examined for the chip. Under MASVS/MASTG that check is separate and is required before enabling on a native build.
- The user-facing notice for the chip and the `/privacy` sentence do not exist as approved text. The owner has not written or approved either (R2 kind 3). Proposed drafts are in the packet, section 4, marked pending. The flag stays off until the owner approves them and orders the enabling.
