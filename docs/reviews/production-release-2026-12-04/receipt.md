# Production release 8d682aabd435 — 2026-12-04 (weekly 04.12)

Authority: the owner answered "Cm1" on the Friday release item (about 11:15 04.12): release this build and accept two
known points. First, the light-task repeat gate said "giữ". Second, the privacy page keeps the old "Hai bạn tuần này"
sentence while that feature stays off; the AV1 replacement is in #830, not in this build. At 21:07 she told the
coordinator session to run the release brief. This is a one-time approval for this release.
Operator: Claude over SSH, synthetic identities only. Forward-only.

## What shipped

- Candidate `collab/integration` `09ab4ddb6b2c` (head at 04:39 04.12), released through PR #1048. `main` was an
  ancestor of C, so the merge `8d682aabd43597c22b7aad7de106a7f72d068ae6` has a tree identical to C (`git diff` empty).
- Schema: `20261111_0042` → `20261120_0045`. All three steps are additive (new tables with RLS, no change to old
  tables): `0043` saved month answers, `0044` Hợp gu share cards, `0045` Hợp gu weekly pairs.
- Switches: AE1 `LA_LANH_KEEP_ACTION_ALL_PROFILES=true` is carried over; `app.env` is byte-identical to `5518cca34786`.
  No other switch is set, so the code defaults apply:
  - invite-first Hợp gu: on (owner AQ1/AP2);
  - share-card links: off;
  - weekly pairs: off;
  - self-attested checks: off (410);
  - date-only sky: off.

## Server steps (04.12, Vietnam time)

| Step | Result |
|---|---|
| Source | The server fetched the GitHub tarball of `8d682aab` into `/opt/la-lanh/releases/8d682aabd435/source`: 2,569 files. A per-file sha256 manifest matches a local `git archive` of C (`5dd4c7b9c6c2…` on both sides). Uploading from the Mac was too slow, so it was stopped. `app.env` and `sites/staging.caddy` were copied from `5518cca34786`, and `app.env` is identical |
| Backup | `la-lanh-backup.service` → `la-lanh-20261204T143101Z.dump` (469 KB), `sha256sum -c` OK |
| Rehearsal | `docker compose build app`, then `rehearse-migration.sh` on that dump in a disposable TLS PostgreSQL with the least-privileged role. Result: head `0042` → `0045`; `database-privacy-isolation-ok`; `tarot-cursor-rehearsal-ok`; readiness `ready`. Container removed. `pg_restore` reported 7 ignored errors, all about the `supabase_admin` role and default privileges, which the throwaway copy does not have |
| Deploy | `deploy.sh` with `APP_HOSTNAME`, `LA_LANH_RELEASE_ID=8d682aabd435`, `LA_LANH_SECRETS_DIR`; exit 0. The three migrations ran; `database-privacy-isolation-ok`; app, rewrite worker and Caddy are healthy |
| Image | `la-lanh:8d682aabd435` = `sha256:6bf30edfbb6c…` |
| Alembic | `20261120_0045 (head)` |
| `current` | `/opt/la-lanh/current` → `releases/8d682aabd435/source` (set by `deploy.sh`) |
| AE1 | `printenv LA_LANH_KEEP_ACTION_ALL_PROFILES` in the app container: `true` |
| `smoke.sh` | PASS |
| `/v1/ready` | production 200, staging 200 |
| Timers | 6 `la-lanh*` timers |
| App log | No error or traceback lines in the first minutes |
| Staging | infra unchanged since 28.11. `staging/up.sh` with `LA_LANH_RELEASE_ID=8d682aabd435`, `STAGING_GENERATION=off`: the same image runs as `la-lanh-staging-staging-app-1` (healthy) |

## Checks after release

- `qa-public-smoke.mjs`, run from the released checkout with synthetic data: 10/10 passed, and the QA guest was deleted. This includes:
  - "Radar self-attested check → 410 retired": the old Hợp gu route answers "closed".
  - "Radar one-field invite → date-only pair report": the invite works end to end.
- AE1 on production, with a fresh cookie jar and a fictional date-only guest:
  - the birth profile is `date_only_sun`, and the Daily note offers the keep button;
  - `PUT …/experiment` returns 200 with the same action;
  - `GET` shows the kept action; `DELETE` returns 204;
  - the guest was deleted (204).
- Product journey, reviews and owner report: see "Product journey" below.

## Product journey

Production `8d682aabd435`, 04.12.2026, about 21:42 Vietnam time. `scripts/qa-product-journey.mjs` ran from the
released checkout: Chromium at 390 px, one synthetic person with date, time and place, 22 steps.

- **Result:** `required failed: 0; guest deleted: true`. All 22 steps passed, content check (report mode) PASS, no
  server errors, no horizontal overflow. Unexpected client 4xx: two `404 GET /v1/radar/weekly` (the weekly-pairs
  switch is off; nothing visible breaks).
- Screens at 360 and 390 px (headless Chromium, not the browser-pane profile; images stay on the owner's machine):
  Hợp gu landing, the new invite start (name, 5 relation types, "Tạo link mời"), the old start route and the privacy
  page; no horizontal overflow; both guests deleted through Profile. The invite start and the old route show a
  loading line for about a second; the old route settles on a page that only offers "Gửi link mời" (8 s shot).
- Claude review: a Claude subagent looked at `journey.json`, the run log and the 360/390 shots (old start, invite,
  landing, privacy, reveal, share link, radar). `VERDICT: GO-WITH-FOLLOWUPS`. No P0/P1. P2/P3: jargon on Hợp gu
  pages ("Radar", "chart", "check kín"); privacy rows still named "Lời mời Radar"; the client should skip
  `/v1/radar/weekly` while the switch is off; small tap targets ("Để sau" 40×40, the privacy link on the birth step).
- Codex review: `codex exec -s read-only` on copies of the journey JSON, screenshots, run log and 360/390 shots only
  (synthetic data, no owner files), about 21:58; counted in the day's R8 ledger. `VERDICT: GO-WITH-FOLLOWUPS`. No
  P0/P1. P2: the invite explanation on the old route is near-white on a pale panel; empty-history text has poor
  contrast. P3: technical words ("chart", "nakshatra", "drishti", "check"); English "Chill" and the Tarot card name;
  "Một bậc có tên" on the landing is unclear. Old route confirmed to resolve, not stuck.
- Owner report: sent to the owner from the coordinator session right after the checks (about 21:47), with the invite
  screenshot.
- Not shown: the "Tạo thẻ" image card and invite completion in the browser (the API path is covered by
  `qa-public-smoke`).

## Known

- `scripts/codex-copy-review.test.mjs` fails on this tree after 04.12 07:35, because of a fixed reset date in the test.
  This is a test-only problem, fixed on integration in #1043. The app is not affected.
- The light-task repeat gate said "giữ" (300 → 1544 repeat days in 7 days across 1000 synthetic people). The owner
  accepted it (CM1).
- The privacy page still shows the old "Hai bạn tuần này" sentence while that feature is off. The replacement is in
  #830, which is in integration and goes out with the next release.

## Rollback

- Image `la-lanh:5518cca34786` (`sha256:7517a74c5638…`) is the immediate rollback anchor. Change only the app, never the
  data. The three new tables are additive, and the old image does not read them.
- Not tested: whether the old image shows or deletes Hợp gu invite results created on this build (kept 30 days).
- Restore into service is still forbidden (P07/B).
