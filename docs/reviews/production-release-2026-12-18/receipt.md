# Production release 8f967bf74a9c — 2026-12-18 (weekly 18.12)

Authority: the owner answered "phát hành" on the Friday release item `LL-RELEASE-20261218` (18.12, about 22:45). That
covers the candidate that was checked on the morning of 18.12 and the risks named in the item: the light-task repeat
gate said "giữ" (light tasks repeat twice as often in 7 days: 1512 → 3142 repeat days across 1000 synthetic people),
and the Hợp gu invite page loses the line "không lưu lại và không gửi cho người mời" because its replacement is still
pending approval. One-time approval for this release. Operator: Claude over SSH, synthetic identities only.
Forward-only.

## What shipped

- Candidate `collab/integration` `95fffb9e` (head at 04:40 18.12), released through PR #1260. `main` was `8d682aab`
  (weekly 04.12), which is not an ancestor of the candidate (the 04.12 release was a merge only on `main`), so the PR
  merged `main` into the candidate. The result `8f967bf74a9cf0052a2bba315eb319e229391026` has a tree identical to
  `95fffb9e` (`git diff` empty, tree `3db2ac3475a6`).
- Not taken: later integration merges such as #1256 (the whole Daily card does not come back within 90 days). They
  were not prepared and checked as a candidate, so they go out with the next release.
- Schema: `20261120_0045` → `20261214_0047`.
  - `0046`: 2 nullable columns and 2 indexes on the weekly-pairs table. No change to old data.
  - `0047`: replaces 2 indexes on the consent table so that a later money-consent step can keep one row per
    acceptance. No column added, no data change. While the money corner is off, no such rows exist.
- Switches: none changed. `app.env` is byte-identical to the one of `8d682aabd435`
  (AE1 `LA_LANH_KEEP_ACTION_ALL_PROFILES=true` carried over). The new features stay off by code default:
  weekly pairs, share-card links, week note, money corner and its consent step, the "Mình đang…" box.

## Server steps (18.12, Vietnam time)

| Step | Result |
|---|---|
| Source | The server fetched the GitHub tarball of `8f967bf74a9c` into `/opt/la-lanh/releases/8f967bf74a9c/source`: 2,977 files. A per-file sha256 manifest of the server tree equals a local `git archive` of the same commit (`diff` empty; manifest sha256 `70f3f62df9ec…`). `app.env` and `sites/staging.caddy` were copied from the previous release and are excluded from that manifest; `app.env` is identical |
| Backup | `la-lanh-backup.service` → `la-lanh-20261218T155614Z.dump` (400 KB), `sha256sum -c` OK |
| Rehearsal | `docker compose build app`, then `rehearse-migration.sh` on that dump in a disposable TLS PostgreSQL with the least-privileged role. Result: head `0045` → `0047`; `database-privacy-isolation-ok`; `tarot-cursor-rehearsal-ok`; readiness `ready`. Container removed. `pg_restore` reported the same 7 ignored errors as on 04.12, all about the `supabase_admin` role and default privileges, which the throwaway copy does not have |
| Deploy | `deploy.sh` with `APP_HOSTNAME`, `LA_LANH_RELEASE_ID=8f967bf74a9c`, `LA_LANH_SECRETS_DIR`; exit 0. Migrations `0046` and `0047` ran; `database-privacy-isolation-ok`; content review and clarity ratchet passed inside the new image; app, rewrite worker and Caddy healthy |
| Image | `la-lanh:8f967bf74a9c` = `sha256:35a5dee40850…` |
| Alembic | `20261214_0047 (head)` (read with `alembic current` in the release image) |
| `current` | `/opt/la-lanh/current` → `releases/8f967bf74a9c/source` (set by `deploy.sh`) |
| AE1 | `printenv LA_LANH_KEEP_ACTION_ALL_PROFILES` in the app container: `true` |
| `smoke.sh` | PASS |
| `/v1/ready` | production 200, staging 200 |
| Timers | 6 `la-lanh*` timers |
| App log | No error or traceback lines in the first 10 minutes |
| Staging | `staging/up.sh` with `LA_LANH_RELEASE_ID=8f967bf74a9c`, `STAGING_GENERATION=off`: the same image runs as `la-lanh-staging-staging-app-1` (healthy) |

## Checks after release

- `qa-public-smoke.mjs`, synthetic data: 10/10 passed, QA guest deleted. This includes "Radar self-attested check →
  410 retired" and "Radar one-field invite → date-only pair report".
- Extra checks (synthetic guest, deleted afterwards):
  - A guest with an approximate birth window (`approx_window`) gets `time_precision: approximate`, houses `null`,
    angles `null`, and the Khám phá overview does not mention the rising sign.
  - `GET /v1/radar/weekly` and `GET /v1/week-note` answer 404: the weekly pairs and week note switches are off.
  - Hợp gu invite page for the invited person, at 360 and 390 px: loads, no horizontal overflow, consent text shows
    the 30-day keep. The line "không lưu lại và không gửi cho người mời" does NOT show. This is the known point the
    owner accepted. The privacy page has no horizontal overflow at 360 and 390.
- Not run in the browser: pressing "Đuối" while the network is off. The behaviour (#1058, #1063) is covered by the web
  and browser tests that passed in the full check on 18.12 (web 1097, browser 228), not on production.

## Product journey

Production `8f967bf74a9c`, 18.12.2026, about 23:03–23:05 Vietnam time. `scripts/qa-product-journey.mjs` ran from the
released tree: headless Chromium, one synthetic person with date, time and place, 22 steps, once at 390 px and once
at 360 px (the same script with the viewport changed; the script is not committed).

- **Result:** `required failed: 0; guest deleted: true` at both widths. All 22 steps passed, content check (report mode)
  PASS, no server errors, no horizontal overflow at either width. Unexpected client 4xx: `404 GET /v1/radar/weekly`
  and `404 GET /v1/week-note` (both switches off; nothing visible breaks).
- Screens: 22 per width, plus the invite page and the privacy page at 360 and 390. Images stay on the owner's machine.
- Claude review: I looked at the home, mood and invite screens at 360 and 390. `VERDICT: GO-WITH-FOLLOWUPS`. No P0/P1.
  Follow-ups (P3): the English word "Chill" and the word "Radar" ("Đồng ý & bật Radar") on the invite page; the
  floating tab bar sits over the last line on the home screen at 390 px; the invite page lacks the "không lưu lại" line
  (accepted).
- Codex review: `codex exec -s read-only` on copies of the two journey JSONs, texts, 360/390 shots and the invite and privacy shots
  (synthetic data only, no owner files; counted in the day's R8 ledger), about 23:10. `VERDICT: GO-WITH-FOLLOWUPS`.
  No P0/P1. P2: the invite button says "Đồng ý & bật Radar" (feature name changes at the moment of consent); the Aura
  screen explains how the system works ("lớp đọc mới đã được tính"); two clocks on the current-sky page (page time vs
  12:00 UTC snapshot) without labels; the privacy page is over three screens tall. P3: tap targets (privacy link 16 px,
  dark button 32 px); the two Tarot results give the same generic advice; some poetic and mechanism sentences; English
  words (Note, link, Chart, natal, Chill, test, mood, beta, card names). Not proven: receiving a Hợp gu result,
  card download or share, opening a saved note. These become follow-up issues, not blockers.
- Owner report: sent to the owner from the coordinator session after the checks.

## Known

- One extra synthetic QA guest from a failed first attempt of the extra-check script (cookie jar lost before the
  delete call) stays on production until the normal guest expiry. It holds only an invented birth date.
- The light-task repeat gate said "giữ" and the owner accepted it. The 04.12 and 18.12 numbers are nearly the same,
  so nothing fixed it yet.
- The privacy sentence for the Hợp gu invite page is still pending approval, so that line is missing.
- 5 of 39 screens failed in the 14.12 screen run, not yet re-read; this run's 22-step journey had none.
- Library alerts: `tar`, `minimatch` and `uuid` stay unpatched in this build (build tools, not checked against the
  running app).

## Rollback

- Image `la-lanh:8d682aabd435` (`sha256:6bf30edfbb6c…`) is the immediate rollback anchor. Change only the app, never the
  data. Do not run `alembic downgrade`; do not restore a backup into service (P07/B).
- `0046` only adds two nullable columns and two indexes; the old image does not read them. `0047` only changes the
  indexes of the consent table; the old image writes consent by looking the row up, not by index name, and never writes
  a "money" kind. Read from the old code, not run against the changed database.
- From this build, users can keep a lighter task (#627). `8d682aabd435` can read it, so rolling back to it is fine.
  Do not go back to a build older than 20.11.
- Steps: note the bad and the previous release id → check the previous image starts with the changed database → start
  it from its old release folder (no rebuild) → wait for healthy → point `current` at the old release → public smoke
  and a browser look at deep links → keep the bad release folder and its logs.
