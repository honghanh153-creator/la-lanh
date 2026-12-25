# Hetzner + Supabase deployment playbook

This is the canonical, restart-safe playbook for deploying the Lá Lành closed web beta. A future
operator or Codex session should be able to use it without relying on chat history. The companion
status checklist is
`docs/plans/2026-09-26-hetzner-supabase-public-beta-deployment-plan.md`.

## Current production — 2026-12-18

Release `8f967bf74a9c` is live (`main` = `8f967bf74a9cf0052a2bba315eb319e229391026`, #1260: `main` merged into
`collab/integration` `95fffb9e`; tree identical to `95fffb9e`; image `sha256:35a5dee40850…`; Alembic head
`20261214_0047` after the additive `0046` and the index-only `0047`, rehearsed first). Weekly release approved by the
owner ("phát hành", 18.12). AE1 stays set in `app.env` (byte-identical to the previous release); no other switch is
set and the new features stay off by code default. Staging runs the same image. Rollback anchor:
`la-lanh:8d682aabd435` (app only; `0046` and `0047` do not break the old image). Receipt:
[production-release-2026-12-18](../reviews/production-release-2026-12-18/receipt.md).

## Previous production — 2026-12-04

Release `8d682aabd435` was live (`main` = `8d682aabd43597c22b7aad7de106a7f72d068ae6`, #1048: `collab/integration`
`09ab4ddb` with `main` as its ancestor; tree identical to `09ab4ddb`; image `sha256:6bf30edfbb6c…`; Alembic head
`20261120_0045` after the additive `0043`–`0045`, rehearsed first). Weekly release approved by the owner ("Cm1",
04.12). AE1 stays set in `app.env`; no other switch is set. Staging runs the same image. Rollback anchor:
`la-lanh:5518cca34786` (app only, the new tables are additive). Receipt:
[production-release-2026-12-04](../reviews/production-release-2026-12-04/receipt.md).

## Previous production — 2026-11-28

Release `5518cca34786` is live (`main` = `5518cca3478649ed2b8cedf1e7c6f37ec8cd24ce`, #953: `collab/integration`
`a3a12222` merged with `main`; tree identical to `a3a12222`; image `sha256:7517a74c5638…`; Alembic head unchanged at
`20261111_0042`). Weekly release approved by the owner ("BK phát hành", 28.11). Owner switch AE1 is set:
`LA_LANH_KEEP_ACTION_ALL_PROFILES=true` in the production `app.env` (staging leaves it off). Staging runs the same
image. Rollback anchor: `la-lanh:42b678c13a93` (same schema; to undo only AE1, set the switch to `false`). Receipt:
[production-release-2026-11-28](../reviews/production-release-2026-11-28/receipt.md).

## Previous production — 2026-11-21 (hotfix)

Release `42b678c13a93` is live (`main` = `42b678c13a9333c68840e5ac65b2ae06dff4be81`, #824: only the #808 crisis-guard
fix on top of `577a5d0b7a98`; image `sha256:807bdcbcff52…`; Alembic head unchanged at `20261111_0042`). Farewells such
as "đi xa mãi mãi rồi" now get the crisis notice. Shipped under the owner's standing hotfix permission (R12). Staging
runs the same image. Rollback anchor: `la-lanh:577a5d0b7a98` (same schema; restores the miss). Receipt:
[production-release-2026-11-21](../reviews/production-release-2026-11-21/receipt.md).

## Previous production — 2026-11-20

Release `577a5d0b7a98` is live (`main` = `577a5d0b7a9875d0e66c9a780e6f4db5cb77b68c`, #769: `collab/integration`
`059d3c35` merged with `main`; tree identical to `059d3c35`; image `sha256:a9eb4b1fcb73…`; Alembic head unchanged at
`20261111_0042`). Weekly release approved by the owner (item AH, 20.11). Staging runs the same image and now has the
staging DB TLS renewal timer. `LA_LANH_KEEP_ACTION_ALL_PROFILES` is not set (#740 not in this release). Rollback
anchor: `la-lanh:56523ccb7de5` (same schema; no lighter-action row can exist yet). Receipt:
[production-release-2026-11-20](../reviews/production-release-2026-11-20/receipt.md).

## Previous production — 2026-11-15 (hotfix)

Release `56523ccb7de5` is live (`main` = `56523ccb7de5a18df7e5aa9510e27a48e77d2794`, #549: only the #546 fix on top
of `f6246ed2fb7a`; image `sha256:f42a945ee43e…`; Alembic head unchanged at `20261111_0042`). "Đọc bản mới" opens
the offered reading for every profile type. Staging runs the same image. Rollback anchor: `la-lanh:f6246ed2fb7a`
(same schema; restores the bug). Receipt:
[production-release-2026-11-15](../reviews/production-release-2026-11-15/receipt.md).

## Owner switches in force

- `LA_LANH_KEEP_ACTION_ALL_PROFILES=true` on production since the 28.11 release `5518cca34786`, which ships #740
  (owner answer AE1, 19.11.2026, recorded on #740:
  https://github.com/honghanh153-creator/la-lanh/pull/740#issuecomment-7010305279 and the
  answer record above it). It lets date-only and approximate-time profiles keep the Daily note's
  action. Code keeps the switch **off** by default, so every new release directory must copy the production
  `app.env` that sets it (`infra/hetzner/app.env.example` documents it) and the receipt confirms it in the container.
- Rollback of the switch alone: set it back to `false`. New keeps for those profiles stop at
  once; actions already kept stay until the person closes them or they expire (≤30 days), as
  `docs/legal/privacy-security-flow-notes.md` describes.

## Previous production — 2026-11-13

Release `f6246ed2fb7a` is live (`main` = `f6246ed2fb7a5033247ad6b41af33f35022cab12`, #472: full `collab/integration`
merged with `main`; image `sha256:b9e860240f01…`; Alembic head `20261111_0042`). It went out in two steps the same
day: R1 `f22a755f7128` (#464, compatibility marker `20261029_0038a`), then R2 (`0039` drops the saved/share cascades,
`0040`–`0042` additive). New flags `LA_LANH_HUMAN_TAROT_*` and `LA_LANH_MOOD_ENCRYPTED_WRITES` stay off (absent from
`app.env`). Staging runs the same image ID. **Any later release must start from `0042`; never apply `0038a` and
`0039` in one upgrade.** Rollback anchor: `la-lanh:f22a755f7128` for 0038a only; after 0039, prefer a forward fix.
**No restore into service** (P07/B). Staging DB TLS certificates from `make-db-tls.sh` last 30 days (they lapsed on
2026-11-10); `la-lanh-staging-db-tls.timer` now renews them (see "Staging database TLS renewal" below). Receipt:
[production-release-2026-11-13](../reviews/production-release-2026-11-13/receipt.md).

## Previous production — 2026-10-26

Release `89ebdb0cf6b9` is live (`main` = `89ebdb0cf6b974994b7f67807873ac320b5ed228`, the #75 merge of
`collab/integration` `7e6d69e`; image digest `sha256:8fcab2f44e27…`; Alembic head `20261023_0038`, the erasure
journal). Staging runs the same digest. Flags are unchanged from 2026-10-21 (Luna on for `daily_home` only, private
caps). Backup (20:10 UTC), freshness check (every six hours) and hourly erasure-journal timers were installed from
this release, and their first runs passed. **P07/B still holds: no restore into service** until the interleaved
journal replay probe passes. `c3fab3311d65` is not a verified rollback anchor on schema 0038, so prefer a forward
fix. This release has the PR #40 preflight, so `deploy.sh` removes the worker when generation resolves to anything
but `true`. Receipt: [production-release-2026-10-26](../reviews/production-release-2026-10-26/receipt.md).

## Previous production — 2026-10-21

Release `c3fab3311d65` is live (`main` = `c3fab3311d659c240da944a84fec305eca416cc6`, image digest
`sha256:ff8247ab158b…`, Alembic head unchanged at `20261018_0037`): PR #33–#39, including Daily
history visible at most 24 hours, Radar private check 24 hours, the AC05 guard without history, and
**Luna on for `daily_home` only** (M1 payload without chart facts, pilot 14 days from 2026-10-21, at
most 20 opted-in sessions, private caps). Staging runs the same digest with Luna on.
`/opt/la-lanh/current` now points at this release (it was stale at `836222282dfc`). Kill switch on
this release: remove the worker first with `docker compose "${COMPOSE_ARGS[@]}" --profile generation rm
-sf rewrite-worker`, then set generation off and redeploy (full commands in the Luna runbook); its
`deploy.sh` does not remove the worker. A later release with the PR #40 preflight removes it before
the build. **Copy `app.env` from the previous
release directory you verified, not blindly from `current`.** Receipt:
[production-release-2026-10-21](../reviews/production-release-2026-10-21/receipt.md).

## Previous production — 2026-10-18

Release `4111f03cee3c` is live (Tarot B2: question frame, roles, stance, variants, Roast frames,
provenance-coded brief; B3-1a Daily rotation **on since 2026-10-19** via `LA_LANH_DAILY_VARIETY_FROM`),
Alembic head `20261018_0037`,
generation/Google login off. Staging runs the same image digest. Receipt and findings:
[production-release-2026-10-18](../reviews/production-release-2026-10-18/receipt.md). **No verified
rollback anchor for B2 data:** `la-lanh:836222282dfc` starts on schema 0037 but cannot reopen framed Tarot
readings stored since go-live (`small_action: null` fails its required-string model); see the receipt's
"Rollback limit". Prefer a forward fix; an image is a safe rollback only after its reader accepts the B2
reading shape and a disposable-copy probe reopens a reading created by `4111f03cee3c`. Never delete or
rewrite guest readings to suit an old image. Run `rehearse-migration.sh` by absolute path; it runs as the least-privileged backend role. **Before `deploy.sh`, copy the server-local
`infra/hetzner/sites/staging.caddy` from the previous release directory into the new one**, otherwise the
recreated production Caddy drops the staging site. Staging: refresh `/opt/la-lanh/staging/source/infra`
from the release, then `STAGING_GENERATION=off ./up.sh`, and recreate staging after `deploy.sh` so both run
the deployed image digest.

Caddy's admin API is off, so a Caddy config change needs `docker restart la-lanh-caddy-1` (a few seconds
of restart).

Previous: hotfix release `836222282dfc` (2026-10-16, #15 + #16 on top of `b474cafbc434`),
[receipt](../reviews/production-release-2026-10-16/receipt-836222282dfc.md); earlier the same day
release `b474cafbc434`, [receipt](../reviews/production-release-2026-10-16/receipt.md).

Earlier: release `a6e11bfd149b` (2026-10-11),
[receipt](../reviews/production-release-2026-10-11/receipt.md).

## Radar/privacy follow-up, 2026-10-11

Read [remediation and remaining release gates](../plans/2026-10-11-radar-privacy-remediation.md).
The narrow Supabase migration `pin_existing_content_guard_search_paths` was applied and verified;
both guard functions are SECURITY INVOKER with `search_path=pg_catalog`, and Advisor has no WARN.
This did not migrate application data or advance the live Alembic head from 0028. Local 0035 can
repeat this configuration safely. The candidate now requires 0036 nullable Radar retry digests
before its API runs. Do not stamp or skip 0029–0036.

The current deploy.sh does not itself prove a protected backup/restore rehearsal. Do not run it
until that release gate has evidence. A local or isolated PostgreSQL test is not a production
backup, processor-erasure or real-Google-account proof.

## Pending consolidated candidate — 2026-10-10 (superseded)

**Superseded:** every item below shipped in later releases; see "Current production". Kept for history. **Not deployed as such.** Read [content + Google release review](../reviews/2026-10-10-content-google-consolidated-release-review.md) and [execution plan](../plans/2026-10-10-content-google-release-completion.md) before using this playbook. Include tracked **and untracked** IAM/history/content/contracts/migrations in the release manifest; do not ship only the CMS or frontend.

- Back up with the approved retention policy, record actual running image/Alembic head/flags, and rehearse the exact image + least-privileged role before deployment. No secret connection URL in artifacts.
- Apply the candidate chain through `20261011_0036` before the new API starts: 0029/0030 preserve spend and isolate rewrite authority, 0031/0032 add IAM/history, 0033 adds Google PKCE, 0034 adds send fences, 0035 fixes trigger search paths and 0036 adds Radar retry digests. Verify RLS and revoked browser grants on every new private table. Local disposable-PG proof is not production-role proof.
- Public Google must stay off until OAuth callbacks/allowlist, provider identity erasure and two-account/two-device acceptance are complete. Keep email delivery off unless separately approved. Google does not require SMTP. Never “unblock” release by relaxing consent/owner fences.
- Confirm cleanup timers at least every six hours, busy-send/backlog handling, backup retention, account/device/history clocks and key continuity. Existing encrypted data requires the same keys.
- Run full code/content/experience guards **in the built image**, then HTTPS guest onboarding → note → time/place/natal → Tarot → Radar → profile/retention. Check guest A/B isolation, cancel/retry, cache/no-store, reduced motion and mobile layout.
- Rollback: first stop new admissions/rewriter and disable auth/generation exposure; use the verified compatible previous application image. Keep migrated schema and revoked-device state; do not downgrade/drop 0029–0036 or restore erased credentials/data to “repair” a rollback.
- Only enable paid rewrite with existing key/consent, USD 1/month cap and actual approved cost/provider gates. Do not infer authorization for charges from a passed local mock test.

Do not replace the historical recovery anchor below with this candidate until an actual deployment receipt exists.

## Known-good recovery anchor

| Item | Value verified on 2026-10-08 |
|---|---|
| Product URL | `https://la-lanh.2-28-136-44.sslip.io/welcome` |
| VPS | `2.28.136.44` |
| Local SSH key | `~/.ssh/la_lanh_hetzner_ed25519` |
| Public source | `https://github.com/honghanh153-creator/la-lanh` |
| Deployed release | commit `a7fadf7e45113e9a2be5cc9e2e7f7785bde56049` / image `la-lanh:a7fadf7e4511` |
| Image digest | `sha256:b2842068c3982ad8b7024b97a2f6ecc9a01fa796a59d8fde854580ce50398c1d` |
| Previous rollback image | `la-lanh:328c48e8906f`; pre-release anchor `la-lanh:3798652ed4a3` |
| Supabase | project `rlowapjpwsamjftpggen`, Frankfurt, session pooler `:5432` |
| Reverse proxy | Caddy `2.10.2`, Let's Encrypt certificate |

The database password and full connection URL exist only in `/opt/la-lanh/secrets/database_url` on
the VPS. Do not retrieve, print, log, or paste them into chat. A deployment should not need the
password unless that file is missing or the database password was rotated.

Release `9076c1b1e629` was verified on 2026-09-28 with the full repository gate, public smoke,
PostgreSQL TLS probe, Alembic head `20260927_0022`, private readiness and a synthetic public browser
journey. Acceptance covered the native own-birth time picker, exact time/place Natal unlock, Home
Natal CTA, full Natal reading, Radar `Không rõ giờ` with `time_precision=unknown`, precision
disclosure, Radar deletion and guest deletion. The content gate regression that previously rejected
one full-chart Daily/Natal candidate on length is covered by the full API suite. The prior healthy
release `b391e6610840` remains the immediate application rollback image.

Release `6e0e064cfb48` was verified and deployed on 2026-09-29 at 06:18 UTC. The repository gate
passed 135 web tests and 356 API tests plus Daily, Tarot, Radar and native-engine audits. Database
TLS, Alembic head `20260927_0022`, private readiness, public smoke, HTTPS/deep links and a fresh
synthetic browser journey passed. The browser journey exercised the question-first Home and the
recommended five-card Tarot flow, then permanently deleted its Tarot result and guest profile.
The app survived a controlled restart and `la-lanh:9076c1b1e629` passed the rollback dry run.
Retention timers installed by follow-up public commits `9396473` and `7d6241f` are active and their
first runs succeeded without emitting personal payloads. The running application source remains
the public historical commit `6e0e064cfb4803eb64126e8af56647e36da7ddf2`.

Release `ac96aa627aad` was deployed on 2026-09-29 at 14:03 UTC. The production image itself passed
the mandatory ten-persona reviewer (20 readings) before migration. Alembic remained at
`20260927_0022`; app/Caddy health, private readiness, public smoke and browser checks for Welcome,
Home and Tarot passed without console errors. Its corresponding source is the public commit
`ac96aa627aade967d4f1206406e276308afd2c13`; `la-lanh:6e0e064cfb48` is the immediate rollback image.

Release `db1dab4c77f3` was deployed on 2026-09-30 at 07:25 UTC. It includes the independent content
quality engine and optional Studio review surface from `b6b65893f145`, then removes the remaining
user-facing abstract `pattern` language in `db1dab4c77f3`. The release passed 396 API tests, 136 web
tests, Daily/Tarot/Radar content audits, the ten-persona reviewer, database TLS, Alembic head
`20260930_0023`, private readiness, public HTTPS smoke, and browser checks for Welcome, Home, Tarot,
and Privacy. The public Studio API remains disabled (`404`) while bundled approved content continues
to serve without CMS availability. Both retention jobs and timers passed. The previous healthy image
`la-lanh:b6b65893f145` remains the immediate rollback anchor.

Release `3798652ed4a3` was deployed and verified on 2026-09-30. It removes the generic Daily scene
and the fabricated fallback experiment from date-only Vibe readings, reduces Home/detail/share-card
headline scale, and keeps the disclaimer in its own accessible notice. The release passed 137 web
tests, 396 API tests, Daily/Tarot/Radar content audits, the ten-persona reviewer, PostgreSQL TLS,
Alembic head `20260930_0023`, private readiness, public HTTPS/deep-link smoke and live browser
acceptance for Home, Daily Note and share card. The app container is healthy, Caddy is serving the
release, and the correctly named `la-lanh-guest-cleanup.timer` and
`la-lanh-expired-cleanup.timer` units are active. The previous healthy image
`la-lanh:db1dab4c77f3` remains the immediate rollback anchor.

## What “successful” means

Release `a7fadf7e4511` was deployed and verified on 2026-10-08. It includes direct Daily content,
context-bound share, Ultraviolet Paper UI/planet texture, optional onboarding birth details and
looping motion with pause. Full check: 192 web + 520 API tests; reviewer: ten synthetic personas,
30 readings, no critical/high, 36 medium Tarot repetition follow-ups. Live synthetic acceptance
passed guest/date-only Note, Work share/revoke, exact-time Aura activation, Western/Jyotish/Natal/Sky,
Tarot 1/3/5 and Radar exact/unknown, plus private result denial and deletion of all QA-owned data.
Database head is `20261008_0028`; RLS/client-grant isolation passes. Both browser roles were denied
zero-row queries to private tables. Current pointer is `/opt/la-lanh/releases/a7fadf7e4511/source`;
both cleanup timers are active. Generation and worker remain false. Browser live 390px Home,
Note, Welcome/pause and optional birth form passed with no page overflow. See
`docs/reviews/production-release-2026-10-08/receipt.md` for scope and limitations.

A release is successful only when all of these are true:

- the selected commit is available in the public repository before it serves users;
- the app container is healthy and `/v1/ready` confirms PostgreSQL and Swiss Ephemeris readiness;
- Caddy serves a trusted HTTPS certificate and HTTP redirects to HTTPS;
- browser deep links load rather than showing a blank SPA;
- security/privacy headers remain present and ports other than 22, 80, and 443 are not public;
- no secret or sensitive request path appears in Git, build output, `docker inspect`, or logs;
- smoke and browser acceptance pass;
- the release evidence and unresolved operations are recorded in the deployment plan.

## Non-negotiable safety rules

- Never paste a password, full database URL, cryptographic key, cookie, receipt token, or share token
  into chat, Git, shell arguments, screenshots, issues, or logs.
- Never expose port `8080`; only Caddy publishes `80/443`.
- Never enable Caddy or Uvicorn request access logs while capability tokens can appear in URLs.
- Never run an automatic Alembic downgrade in production.
- Never restore an old database directly into service. Restore in isolation and reconcile user
  deletions made after the restore point first.
- Use only synthetic identities for production acceptance. Delete the generated test data and revoke
  test capabilities afterward.
- AI generation remains disabled unless the separate Luna governance gate, current owner spend
  approval, synthetic paid probe and least-privilege worker checklist all pass.

## Server and network contract

```text
Browser -> HTTPS :443 -> Caddy -> app:8080 on private Compose network
                                   -> Supabase session pooler :5432 over TLS
```

```text
/opt/la-lanh/current/        active committed source snapshot
/opt/la-lanh/releases/       immutable release snapshots and evidence
/opt/la-lanh/secrets/        root-managed runtime secret files
```

Required baseline secret files are `database_url`, `guest_hash_key`, and `guest_encryption_key`.
When generation is enabled, `openai_api_key` is additionally required and is mounted only into the
isolated rewrite worker. The secrets directory is mode `0700`. Each file is mode `0600`, owned by
runtime UID/GID `65532:65532`, so the non-root process can read the Compose-mounted secret.

Network policy:

- Hetzner Cloud firewall: ICMP, TCP 22, TCP 80, and TCP 443 only.
- Host UFW: TCP 22, 80/443 and UDP 443 publicly reachable. Since 2026-11-28 (owner decision BQ2)
  SSH is no longer tied to the operator IP: sshd is key-only (`PasswordAuthentication no`,
  `KbdInteractiveAuthentication no`, `PermitRootLogin prohibit-password`) and fail2ban's `sshd`
  jail bans repeated failures (`/etc/fail2ban/jail.d/la-lanh-sshd.local`: 5 tries / 10 min,
  1 h ban, increasing to 1 week).
- TCP 8080 and PostgreSQL ports are never opened publicly.

## Phase 0 — resume and preflight

### Required session/privacy regression before the next beta release

Local remediation dated 2026-10-09 is **not deployed** by this checklist update. Its evidence is
`docs/reviews/2026-10-09-session-personalization-fix-receipt.md`. Before changing the live pointer:

- [ ] Run web `sessionIsolation.test.ts` and `SessionBoundary.test.tsx`, then the full web suite.
- [ ] Run API `tests/guest/test_session_isolation.py`, Radar invitation/ownership, matching and
      Lá Chứng suites, then the full API suite. New guest B with owner A must return 401 on private
      owner GETs; separate cookie jars must deny foreign note read/write in both directions.
- [ ] Browser: A Home → create B in another tab → A hides private content and warns. A Back/direct
      `/home` must not silently display B. Verify a same-session return and offline verification.
- [ ] Verify delayed responses and queued private writes cannot re-enter after a guest change.
      Fresh invitation onboarding must still retain its explicitly opened public capability;
      an idempotent same-guest retry must retain its owner binding.
- [ ] Review privacy copy and native cookie/storage behavior separately. Web evidence does not
      certify iOS/Android isolation or an exhaustive security scan.
- [ ] Pair this with the semantic-personalization gate below; different prose is never evidence
      of correct ownership, and identical prose alone is never proof of data leakage.
- [ ] Record source commit, executed tests, skipped environment checks, rollback image and live
      verification. Do not ship a dirty working directory as an unreviewed combined patch.
- [ ] Keep generation/worker disabled unless the separate paid governance gate is authorized
      and passes. This patch does not grant permission for paid evaluations or alter spending caps.

Run locally from `/Users/phamhanh/Documents/New project/la-lanh`:

```sh
git status --short
git fetch origin
git branch --show-current
git log -5 --oneline
git rev-parse HEAD
gh repo view honghanh153-creator/la-lanh --json visibility,url,defaultBranchRef
pnpm check
bash -n infra/hetzner/*.sh
```

Stop before deployment if the worktree has unexplained changes, checks fail, the chosen commit is not
in the public repository, or repository visibility is not `PUBLIC`. This product uses the authorized
AGPL release posture, so deployed corresponding source must remain available.

Verify SSH without weakening the firewall:

```sh
ssh -i ~/.ssh/la_lanh_hetzner_ed25519 root@2.28.136.44
```

SSH works from any network with the operator key. If it times out, check the Hetzner Cloud firewall,
host UFW and `fail2ban-client status sshd` (an operator address can be banned after repeated failed
logins; `fail2ban-client set sshd unbanip <ip>` from the Hetzner web console). Never enable password
SSH, and keep the fail2ban jail active whenever TCP 22 is public.

On the VPS, inspect non-secret state:

```sh
docker version
docker compose version
systemctl is-active docker
systemctl --failed
ufw status verbose
fail2ban-client status sshd
sshd -T | grep -Ei '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin)'
find /opt/la-lanh/secrets -maxdepth 1 -type f -printf '%f %m %u:%g\n'
```

Do not run commands that print secret file contents.

## Phase 1 — choose and publish an immutable release

Before choosing the release commit, complete the content release gate in
`docs/operations/content-matrix-release-gate.md`:

```sh
pnpm content:audit
pnpm tarot:audit
pnpm content:review
pnpm experience:audit
```

For a normal release, record the reviewed content improvement and its regression fixture. An urgent
security or availability hotfix may use the documented waiver; do not add filler copy to force a
content delta.

`content:review` is blocking: it renders Daily and Tarot output for ten synthetic personas (twenty
readings total), including date-only/full-chart Daily and one/three/five-card Tarot. It checks
concrete scenes/actions, evidence validation, registered provenance, duplicates and disclaimer
separation, and prints only persona/surface/rule metadata. Never replace these fixtures with
production birth data, Tarot questions or reading prose. `infra/hetzner/deploy.sh` runs this reviewer
again inside the newly built app image before any migration or public container replacement.

The same command then runs the plain-language clarity ratchet (spec layer A,
`docs/research/2026-11-01-content-clarity-gate.md`): `app/domains/readings/clarity_lint.py` counts
jargon, coined labels, engine metaphors, meta talk, near-duplicate and shared sentences, hedges,
long sentences, English words, placeholders and past actions stated as fact on synthetic Daily (64),
Tarot (240, `playful_grounded` and `roast`), Radar (96, four contexts) and Khám phá overview (88,
Western and Jyotish) readings. It fails when any count rises above
`apps/api/scripts/content_clarity_baseline.json` or sample coverage drops; a rule at 0 is therefore
a hard block. After an intended content change, rewrite the baseline with
`uv run --directory apps/api python -m scripts.review_content_release --update-baseline` and
explain the new numbers in the PR. Only rule ids, counts and surface names are printed.

For a release containing Lá Hỏi, also complete both spread sizes from `/tarot`, refresh the private
session route, verify an unsafe question receives a reframe, delete the result, and follow one Daily
Note and one owner-only Radar prompt into Tarot. Public/recipient Radar must not show the private
Tarot bridge. Confirm the cleanup output includes `Tarot session(s)` and that no question or reading
text appears in application/proxy logs.

The release ID is the 12-character Git commit SHA. Commit and push the intended release to public
`main` before transferring it to the server. Record the full SHA locally:

```sh
git rev-parse HEAD
git rev-parse --short=12 HEAD
git branch -r --contains HEAD
```

If `origin/main` is not listed by the last command, merge or push through the project's normal
review workflow first. Do not deploy an uncommitted worktree or a source tree that is unavailable to
users under the AGPL posture.

Create a clean archive locally, replacing `<RELEASE_ID>` with the printed 12-character SHA:

```sh
git archive --format=tar -o /private/tmp/la-lanh-<RELEASE_ID>.tar <RELEASE_ID>
shasum -a 256 /private/tmp/la-lanh-<RELEASE_ID>.tar
scp -i ~/.ssh/la_lanh_hetzner_ed25519 /private/tmp/la-lanh-<RELEASE_ID>.tar root@2.28.136.44:/opt/la-lanh/releases/
```

On the VPS, extract it without copying `.git`, local databases, `.env`, caches, or dependencies:

```sh
install -d -m 0755 /opt/la-lanh/releases/<RELEASE_ID>/source
tar -xf /opt/la-lanh/releases/la-lanh-<RELEASE_ID>.tar -C /opt/la-lanh/releases/<RELEASE_ID>/source
```

Copy only the non-secret server configuration from the last release, or initialize it from the
example on the first release:

```sh
cp /opt/la-lanh/current/infra/hetzner/app.env /opt/la-lanh/releases/<RELEASE_ID>/source/infra/hetzner/app.env
chmod 0600 /opt/la-lanh/releases/<RELEASE_ID>/source/infra/hetzner/app.env
# Server-only staging site: Caddy mounts sites/ from the active release.
cp /opt/la-lanh/current/infra/hetzner/sites/staging.caddy /opt/la-lanh/releases/<RELEASE_ID>/source/infra/hetzner/sites/staging.caddy
```

Review the file without changing the established contract:

- exact origin: `https://la-lanh.2-28-136-44.sslip.io`;
- secure guest cookies enabled;
- generation disabled unless the Luna shadow checklist is the explicit purpose of this release;
- required web distribution enabled;
- Swiss Ephemeris license mode `agpl`.

`app.env` contains no secret values, but keep it server-only to avoid accidental environment drift.

## Phase 2 — secrets and database readiness

**Verified database TLS (from release `3e89cba6c052`+, 2026-10-11).** The app verifies PostgreSQL
identity on every connection. Supabase's pooler chains to the private "Supabase Root 2021 CA", which
is committed at `infra/hetzner/certs/supabase-root-2021-ca.pem` (see that folder's README for source
and fingerprint) and mounted at `/etc/la-lanh/database-ca.pem`. The server-only `database_url` must
carry `sslrootcert=/etc/la-lanh/database-ca.pem`; add it in place without printing the URL. Keep the
previous file as `database_url.pre-ca` (0600) while a pre-`3e89cba6c052` image is the rollback
target: those images pass unknown query parameters to asyncpg and fail with this URL, so a rollback
must restore `database_url.pre-ca` first.

Backups: `infra/hetzner/backup-database.sh` (root-only custom dump of `public`, checksum, 14-day
retention, `sslmode=verify-full`). Rehearse every schema change with
`infra/hetzner/rehearse-migration.sh` (restores the newest backup into a disposable TLS-enabled
PostgreSQL, runs the release image's migrations, privacy check, Tarot cursor rehearsal and readiness as a
least-privileged NOSUPERUSER backend role that owns the restored tables, then destroys it; since 2026-10-18).
Daily backup timer, freshness check, hourly deletion-journal copy, failure marker, restore probe and the
deletion-reconciliation procedure (option A, journal FIXED_LOCAL):
[backup-restore-and-deletion-reconciliation.md](backup-restore-and-deletion-reconciliation.md)
(prepared 2026-10-22; timers installed on production 2026-10-26). Until the journal is reviewed, deployed, its hourly copy is running
and the disposable PostgreSQL restore probe (interleaved dump) has replayed it, **do not restore a backup into service**; restore only into a
disposable copy.
Staging: `infra/hetzner/staging/up.sh` (own empty database and keys; auth/generation off).

### Staging database TLS renewal

Staging's own PostgreSQL uses a private CA and server pair from `make-db-tls.sh`, valid 30 days. On
2026-11-10 the pair expired unnoticed and staging was down for about 44 hours.

- `la-lanh-staging-db-tls.timer` runs daily at 03:40 UTC (`Persistent=true`) and starts
  `infra/hetzner/staging/renew-db-tls.sh` from `/opt/la-lanh/staging/source`.
- With more than 10 days left (`LA_LANH_STAGING_TLS_RENEW_DAYS`) and the app's `db_ca.pem` equal to the
  CA, it only logs the expiry date.
- Otherwise it makes and verifies a new pair, keeps one previous pair as `tls.prev-<UTC stamp>` (older
  ones are deleted; they hold a private key), writes the new files in place (owners and modes kept),
  restarts `la-lanh-staging-db-1`, then `la-lanh-staging-staging-app-1`, then the generation worker
  `la-lanh-staging-staging-rewrite-worker-1` only if it is running (it is never started here), and waits
  for each to be healthy. A pair that fails to build or verify leaves the current one untouched.
- The verified new pair is first moved to `tls.staged` (one rename) and stays there until every restart
  is healthy. If a run stops while writing the files or a restart fails, the next run writes every file
  again from `tls.staged` and finishes the restarts, instead of restarting on a half-written pair or
  reporting the fresh files as OK. Run the script by hand to retry sooner. If `tls.staged` itself is not
  a complete pair the run fails and alerts; restore `tls/` from `tls.prev-<UTC stamp>` by hand.
- Any failure triggers `la-lanh-alert@`, whose marker `la-lanh-ops-watch` reports as an `ops-alert` issue.
- It reads certificate dates only and never prints keys, passwords or certificate contents. Production
  is not affected: it verifies Supabase's CA and has no pair of its own.
- Install once, as root, after refreshing `/opt/la-lanh/staging/source/infra` from the release:
  `/opt/la-lanh/staging/source/infra/hetzner/staging/install-db-tls-timer.sh`. Later infra refreshes keep
  the timer working because it runs the script from that same path.
- Tests: `apps/api/tests/scripts/test_staging_db_tls_renewal.py` (real OpenSSL pairs, stubbed `docker`).

Normally, keep the existing secret files. Recreate the database URL only after a password rotation or
if the file is missing. From an interactive VPS terminal:

```sh
cd /opt/la-lanh/releases/<RELEASE_ID>/source
infra/hetzner/configure-database.sh rlowapjpwsamjftpggen <SESSION_POOLER_HOST>
```

The helper asks for the password with hidden input, percent-encodes reserved characters, requires TLS,
and writes the file without putting the credential into shell history.

If application keys are missing, generate fresh base64-encoded 32-byte values directly into the
secret files. Rotating existing keys is a separate migration because it can invalidate or make
existing encrypted guest data unreadable; do not rotate them casually.

Verify permissions, never contents:

```sh
chmod 0700 /opt/la-lanh/secrets
chmod 0600 /opt/la-lanh/secrets/database_url /opt/la-lanh/secrets/guest_hash_key /opt/la-lanh/secrets/guest_encryption_key
chown 65532:65532 /opt/la-lanh/secrets/database_url /opt/la-lanh/secrets/guest_hash_key /opt/la-lanh/secrets/guest_encryption_key
```

For an approved Luna shadow release, write the OpenAI key through an interactive hidden-input step;
never paste it into chat or pass it as a shell argument. Then apply and verify permissions without
printing the value:

```sh
chmod 0600 /opt/la-lanh/secrets/openai_api_key
chown 65532:65532 /opt/la-lanh/secrets/openai_api_key
test -s /opt/la-lanh/secrets/openai_api_key
```

## Phase 3 — build, probe, migrate, and start privately

From the new release directory on the VPS, use the committed deployment script as the single source
of truth. It validates secrets and licensing, selects the `generation` profile only when explicitly
enabled, builds the image once, reruns the content review, migrates, and waits for health:

```sh
cd /opt/la-lanh/releases/<RELEASE_ID>/source
export APP_HOSTNAME=la-lanh.2-28-136-44.sslip.io
export LA_LANH_RELEASE_ID=<RELEASE_ID>
export LA_LANH_SECRETS_DIR=/opt/la-lanh/secrets
infra/hetzner/deploy.sh
source infra/hetzner/compose-files.sh
select_compose_files "$PWD/infra/hetzner"
docker compose "${COMPOSE_ARGS[@]}" run --rm --no-deps app alembic current
docker compose "${COMPOSE_ARGS[@]}" ps
```

When generation is enabled, `ps` must show `rewrite-worker` healthy with no public port. Confirm the
API container does not mount `/run/secrets/openai_api_key`. The worker has the guest hash/encryption
keys needed by source-authority checks, but has no public port and no Supabase admin key. Do not
use `docker inspect` formats that print environment values.

### Google activation and provider identity erasure (10 October 2026)

- Backend auth defaults off. Public auth cannot start without an independently mounted
  `supabase_admin_key` (`sb_secret_…`), mode 0600, owner 65532:65532. Never put it in `app.env`,
  the browser, Git, or the content worker. Deploy and retention use the same `compose-files.sh`
  selector. It mounts the app-only admin overlay whenever the protected credential exists,
  even after disabling new sign-in, so pending identity erasure still works. Enabled Auth without
  that credential blocks startup. The worker explicitly overrides all three Auth flags to false.
  Use the selector in manual compose commands too. Every root deployment refreshes the installed
  retention runner; after changing the active source pointer, verify both cleanup jobs again.
- Google Web OAuth Client Secret stays only in Supabase's Google provider configuration. App
  callback: `https://la-lanh.2-28-136-44.sslip.io/auth/callback`. Google provider callback:
  `https://rlowapjpwsamjftpggen.supabase.co/auth/v1/callback`.
- Verify two real identities, two devices, explicit restore, cancellation, replay and account
  deletion before enabling login. An offline Google response is not this acceptance test.
- Account erasure commits DELETING, invalidates app access, drains admitted disclosures, then
  hard-deletes the verified provider subject. Local account/device cascades occur only after
  provider 200/204 or idempotent 404. Failure returns a generic pending error, preserves the
  linked subject for cleanup retry, and must not be reported as completed erasure. Cleanup
  also performs this sequence for expired linked accounts. It does not delete the Google account.
- Monitor DELETING backlog separately; do not silently accept a nonzero backlog. Provider-owned
  Storage objects can prevent deletion and need a separate reviewed lifecycle before adding uploads.
- Candidate schema head is `20261010_0035`, not the current live head: 0034 adds RLS-protected pseudonymous send fences without
  cascading FKs; 0035 pins append-only trigger search paths. Check real migration role and old-image
  compatibility. Do not downgrade them during rollback.
- Provider I/O no longer holds owner-row locks. Admission and publication use separate short
  authority transactions, with captured durable sends drained before erasure/withdrawal ACK.
  A killed worker retains its nonrefundable budget reservation and bounded send fence; do not
  retry an ambiguous request to make content appear sooner.

- Ordinary status/private responses do not write profile cookies, including expired status errors.
  The browser renews through explicit CSRF-protected `/session/renew`. Web Locks order cookie
  writers with login/restore/logout through body consumption and local adoption. Canceled cookie
  transports drain before admitting a new identity. A transport that never settles keeps the
  fence; do not remove it to force a login. Webviews/browsers without Web Locks remain an unverified
  release target, not a claim of native acceptance. Fresh visibility/BFCache checks hide private
  content until the same owner is verified again.
- History cleanup uses live disclosure-fence expiry, not an indefinitely leased crashed rewrite.
  Deleting one Tarot result captures only that result's owned rewrite jobs, never unrelated sends.
- Existing app ceiling remains USD 1/month. No OpenAI file currently exists on the inspected VPS;
  configure the previously authorized key through protected input, not a new key or a budget increase.

The TLS probe intentionally checks the configured TLS policy plus a real query. `pg_stat_ssl` may not
give useful results through Supavisor and is not the release gate.

Since 2026-10-08, migration `20261008_0028` also isolates backend tables from Supabase Data API:
RLS enabled, `PUBLIC`/`anon`/`authenticated` table grants revoked, and current migration-owner
default table grants revoked. `deploy.sh` runs `scripts.check_database_privacy` after migration
and **before** replacing the app. Any public table missing RLS or retaining client grants is No-Go.
Keep the existing backend DB role for this release; a lower-privilege backend role is a separate
migration with retention and deployment rehearsal. Never restore browser grants during rollback.
This changes access control, not rows, credentials or keys. The guard needs rerunning if tables
are later created by a different migration owner. See [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

Verify readiness from inside the private app container:

```sh
docker compose -f infra/hetzner/compose.yaml exec -T app python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8080/v1/ready', timeout=5).status)"
```

Do not start or restart public Caddy if migration or private readiness fails. Fix the release or return
to the known-good app image first.

## Phase 4 — firewall, Caddy, and certificate

For a first deployment, open host UFW and Hetzner Cloud firewall only after private readiness passes.
For an ordinary update these rules should already exist.

In the Hetzner UI, create **separate** inbound rules for TCP 80 and TCP 443. The port field does not
accept `80,443`. Keep 8080 closed. UDP 443 is optional for HTTP/3 but is already allowed in the known-
good host configuration.

Start the full stack:

```sh
docker compose -f infra/hetzner/compose.yaml up -d --remove-orphans --wait
docker compose -f infra/hetzner/compose.yaml ps
docker compose -f infra/hetzner/compose.yaml logs --since 10m caddy
```

On a first certificate issuance, a brief TLS alert can occur before Caddy finishes the ACME flow.
Wait and confirm `certificate obtained successfully` in Caddy logs instead of weakening TLS or
reconfiguring the proxy.

After the public stack is healthy, update the active pointer:

```sh
ln -sfn /opt/la-lanh/releases/<RELEASE_ID>/source /opt/la-lanh/current.next
mv -Tf /opt/la-lanh/current.next /opt/la-lanh/current
```

If `/opt/la-lanh/current` is still a real directory from the first deployment rather than a symlink,
preserve it as a legacy release before performing this one-time conversion. Never delete the active
tree while containers or rollback evidence depend on it.

## Phase 5 — public smoke and browser acceptance

From a trusted **local checkout of the latest main**, with Node 24, run the core-flow acceptance
script after read-only HTTPS smoke, with an explicit
synthetic-only write acknowledgement. It creates a new cookie jar (never reads a user's session),
tests date-only/Aura/charts, context-bound share/revoke, Tarot 1/3/5 and Radar exact/unknown,
then deletes only its own guest and records. It does not call a paid model when generation is off.
Failure is No-Go; fix the cause, rerun and record the evidence, not just the landing-page status.

```sh
LA_LANH_SMOKE_WRITE_CONSENT=synthetic-only node scripts/qa-public-smoke.mjs https://la-lanh.2-28-136-44.sslip.io
```

Do not print cookies, CSRF tokens, DB URL, private result IDs or share capabilities during QA.

Run from either the VPS release directory or a trusted local checkout:

```sh
infra/hetzner/smoke.sh https://la-lanh.2-28-136-44.sslip.io
```

The smoke script deliberately sends `Accept: text/html` for SPA routes. A default curl request with
`Accept: */*` may receive `404` on a deep link by design and does not prove the browser route is broken.

Browser acceptance, in a fresh/private session:

- `/welcome` renders, has the expected title, and has no console errors;
- direct navigation to `/home`, `/radar`, and `/privacy` renders without a blank page;
- `/privacy` names the current processors and links to public source and `LICENSE`;
- mobile-width layout has no clipped critical text or controls;
- network responses include HSTS, `no-referrer`, `noindex`, `no-store`, CSP, COOP,
  Permissions-Policy, and `X-Frame-Options`;
- cookies created by the flow are `Secure` and host-only;
- a mutation without a CSRF token is rejected.

Then complete a synthetic data-writing test:

1. welcome -> consent -> synthetic birth date -> reveal -> home -> daily note;
2. add synthetic time/place and verify the richer profile survives refresh;
3. complete Radar private input, reload the result, and verify share controls;
4. delete the synthetic result/profile and verify revoked capability URLs are no longer readable.

Do not use real birth or relationship data for this operator test.

### Product journey review (required since 2026-11-13)

The scripts above prove the API contract. They do not show what a person sees. On 2026-11-13 a
release passed every technical check, but nobody had used the product on a phone afterwards, and
the owner had to ask for it. From that release on, a release is not finished until all four steps
below are done and recorded in the receipt.

1. From a trusted local checkout of the released commit, with web dependencies installed:

   ```sh
   LA_LANH_SMOKE_WRITE_CONSENT=synthetic-only pnpm qa:journey https://la-lanh.2-28-136-44.sslip.io <out-dir>
   ```

   Headless Chromium at 390 px goes through: welcome → consent → synthetic date, time and place →
   reveal → home → full note → share link → revoke → mood → overview (Western, Jyotish) → current sky
   → Aura → birth card → Tarot (one card drawn) → Radar → saved → profile → delete via
   "Xóa Lá và dữ liệu". It writes `journey.json` (routes with IDs redacted, ready time, horizontal
   overflow, controls under 44 px, console and 5xx errors), one screenshot and one text file per step.
   Since 14.11.2026 (L03) it also records a content verdict for the Khám phá overview: the
   Western synthesis (hook, thesis, manifestation, micro action) must be in the API answer and in
   the synthesis block on screen, and no temporary text (lorem, TODO, template braces, `undefined`)
   may show. The verdict is reported (`journey.json` → `content`); `LA_LANH_QA_CONTENT=enforce`
   makes a content finding fail the run. `pnpm qa:test` runs the same check on the local API in CI.
   It never writes cookies, tokens, share links or IDs. Exit 0 needs every required step to pass and
   the guest to be deleted. Keep `<out-dir>` outside git; it holds screenshots of synthetic data only.
2. **Claude review:** look at every screenshot. Score each flow on working, clarity, feel (calm,
   joyful, "feel understood"), speed and phone layout, and list copy that is poetic, explains
   mechanism or mixes English.
3. **Codex review:** `codex exec -s read-only` in `<out-dir>`, with the same criteria and the
   released source tree for reference. Codex works from the files; it needs no network.
4. **Owner report:** one plain Vietnamese report in chat and a push: verdict, scores, top problems
   with the fix order, and what works. A GitHub comment alone does not count.

Record it in the receipt under `## Product journey` with the line
`required failed: 0; guest deleted: true` and the bullets `- Claude review: …`,
`- Codex review: …` and `- Owner report: …`. `scripts/qa-journey-lib.test.mjs` (part of
`pnpm collab:test`, so of CI) fails for any receipt dated 2026-11-13 or later without them.
Problems found become issues; P0/P1 block the next release.

## Phase 6 — operations gates

Run both retention jobs once, record aggregate counts only, and then schedule them at least every six
hours:

```sh
docker compose -f infra/hetzner/compose.yaml run --rm --no-deps app python -m scripts.cleanup_guests --batch-size 500
docker compose -f infra/hetzner/compose.yaml run --rm --no-deps app python -m scripts.cleanup_expired --batch-size 500
```

Install or refresh the committed systemd timers after the active release pointer has been updated:

```sh
cd /opt/la-lanh/current
infra/hetzner/install-retention-timers.sh
systemctl list-timers --all 'la-lanh-*-cleanup.timer'
```

The installer immediately runs both services once, then schedules guest cleanup at `00/06/12/18:25`
and bounded-data cleanup at `00/06/12/18:40`, with a small randomized delay. Each service resolves
the immutable image tag from the healthy production container, starts a short-lived non-root app
container through the standard secret-file entrypoint, and never prints personal payloads.

Before inviting external testers, record the actual backup/restore capability of the active Supabase
plan. Do not claim point-in-time recovery or automated backups unless the dashboard and plan confirm
them. A restore rehearsal must happen in an isolated project/database and must account for deletions
made after the restore point.

The current production closed beta passed availability checks, a full synthetic data-writing E2E,
the controlled restart and rollback dry run on 2026-09-29. Cleanup timers are active and verified.
The Supabase backup capability record and isolated restore rehearsal remain open until the companion
checklist says otherwise.

## Phase 7 — release evidence and handoff

Append or update the “Known-good deployed release” table in the deployment plan with:

- UTC deployment date/time;
- full commit and 12-character image tag;
- image digest from `docker image inspect`;
- public URL and certificate issuer/status;
- migration head;
- smoke/browser results;
- current and previous image tags;
- unresolved checklist items and exact next action.

Then add the release to the top of [lich-su-phat-hanh.md](lich-su-phat-hanh.md) (release history, newest first) and
move its PRs out of that file's "Chưa phát hành" section. Since 28.11.2026 every release and hotfix runs in the single
release thread, which keeps that file current.

## Optional-account release gate — 2026-10-10 local change only

The owner has authorized the consolidated production release. This checklist does not certify
that deployment happened. Use [Account IAM and retention](../architecture/account-iam-and-retention.md)
and the [current follow-up receipt](../reviews/2026-10-10-production-followup-fixes.md), not a previous frontend-only smoke result.

- [ ] Back up and rehearse migrations from live `20261008_0028` through candidate `20261010_0035`; verify account/device/challenge/quota/history-policy/send-fence tables are not readable by PUBLIC/anon/authenticated. Verify preserved spend ledgers, Google PKCE columns, the legacy mood writer timestamp default and the actual backend role, not only a test superuser.
- [ ] Preserve existing owner IDs; after first link, old anonymous/replay/legacy-owner credentials must fail. Restore existing account needs explicit confirmation and cannot copy another guest's consent/history.
- [ ] Test two accounts and two devices through core APIs, cross-account device ID, wrong CSRF/Origin, current-device logout/revoke, revoke others, expiry, erase/restore races and ordinary-account denial at Content Studio.
- [ ] Confirm guest/browser 30-day inactivity renewal, account 365-day inactivity disclosure, separate creation-based history TTL, legacy opt-in/grace and preservation of current chart/current note/Saved.
- [ ] Confirm backend history-clear ACK and retry for active provider marker; cancellation/offline must not remove data. Drain all cleanup batches; fail/alert on remaining backlog. Check six-hour timers and backup expiry.
- [ ] Run the actual owner-lock revocation barrier: a private reader blocked behind a revoker must reject after revocation commits. Test unsent pending/retry/leased history cancellation and visible busy backlog before enabling account retention; see `docs/reviews/2026-10-10-optional-account-iam-verification.md`. Do not rely only on sequential logout tests.
- [ ] Finish managed-provider identity/email erasure and user-facing disclosure before public login. Local profile delete alone does not satisfy provider erasure.
- [ ] For Google: configure provider credentials, exact callback allowlist and anti-abuse; test real Google sign-in and provider deletion. Google does not require SMTP. Keep email OTP delivery off unless separately approved and tested. Physical native storage remains a separate release gate. This work does not purchase email service or enable paid generation.
- [ ] Keep `LA_LANH_AUTH_ENABLED=false` and `LA_LANH_AUTH_DELIVERY_APPROVED=false` until all gates are verified. A disabled-provider UI is not production-login acceptance.

Use this handoff template for the next session:

```text
Public URL:
Current release commit/image:
Previous release commit/image:
Image digest:
Migration head:
Smoke result and timestamp:
Browser E2E result and timestamp:
Retention timer status:
Backup capability/restore drill status:
Unresolved blockers:
Secrets: remain only on VPS; not copied or displayed.
```

## Rollback

Rollback changes the application image/source only. It does not downgrade the live database.

1. Record failing and previous release IDs.
2. Confirm the previous app is compatible with the current, already-migrated schema.
3. From the previous release source directory, export the previous immutable
   `LA_LANH_RELEASE_ID`, the same `APP_HOSTNAME`, and the secrets directory.
4. Run Compose without `build` and wait for health.
5. Restore `/opt/la-lanh/current` to the previous source pointer only after health passes.
6. Run public smoke and browser deep-link checks again.
7. Preserve the failed image and logs until the incident is understood; never include secret values
   or capability URLs in the incident record.

If the previous image was pruned, rebuild it only from the matching public Git commit. If schema
compatibility is uncertain, stop traffic and diagnose rather than guessing or downgrading.

### Rollback limit: kept lighter Daily actions (#627, not released)

Applies from the first release that both serves an approved `lighter.action.*` sentence and ships
the web switch (#627 PR B). From then on a person can keep the lighter action, and that held
experiment row stores the lighter sentence in its encrypted payload. An image older than the #627
API change cannot read such a row (`docs/decisions/2026-11-17-viec-nhe-hon-daily.md`, "Lùi bản").
Saved notes are not affected. Before rolling back past that release, prefer a forward fix; if a
rollback is unavoidable, the held experiments created since that release must first expire or be
removed (the payload is encrypted, so rows with a lighter action cannot be told apart by a query);
that removal is the owner's decision. Until a lighter sentence is
approved no such row can exist and this limit does not apply.

## Incident triage

```sh
docker compose -f /opt/la-lanh/current/infra/hetzner/compose.yaml ps
docker compose -f /opt/la-lanh/current/infra/hetzner/compose.yaml logs --since 15m app rewrite-worker caddy
curl --fail https://la-lanh.2-28-136-44.sslip.io/v1/ready
systemctl --failed
ufw status verbose
```

Redact or avoid any URL containing a share/capability token before saving diagnostic output.

## Known pitfalls and their proven fixes

1. **Reserved characters in the Supabase password:** always use `configure-database.sh`; manual URLs
   can break parsing. Alembic also needs encoded percent signs escaped for its configuration layer.
2. **Secret permission failures:** parent directory is `0700`; files are `0600` and owned by
   `65532:65532`.
3. **Wrong Supabase mode:** use the IPv4 Supavisor **session** pooler on `5432` with verified TLS,
   not transaction mode or a browser-side key.
4. **Misleading TLS introspection:** Supavisor may hide `pg_stat_ssl`; use the shipped TLS probe and
   successful query.
5. **Buildx warning:** a non-fatal output/import warning is not a deployment failure if the tagged
   image exists and Compose starts it.
6. **Early TLS alert:** normal while Caddy is obtaining the first certificate; inspect Caddy logs and
   wait for issuance.
7. **SPA curl 404:** send `Accept: text/html`; the smoke script already does this.
8. **Hetzner port syntax:** add TCP 80 and TCP 443 as separate firewall rules.
9. **Privacy leaks in logs:** keep both proxy and app access logs disabled because tokens can occur in
   paths.
10. **Secret exposure during debugging:** inspect file metadata and health status, never `cat` secret
    files or run `docker inspect` output through a public transcript without redaction.

## Official references

- Docker on Ubuntu: https://docs.docker.com/engine/install/ubuntu/
- Docker Compose plugin: https://docs.docker.com/compose/install/linux/
- Caddy automatic HTTPS: https://caddyserver.com/docs/automatic-https
- Supabase database connections: https://supabase.com/docs/guides/database/connecting-to-postgres
- Supabase product security: https://supabase.com/docs/guides/security/product-security
- Hetzner firewalls: https://docs.hetzner.com/cloud/firewalls/
- Hetzner backups: https://docs.hetzner.com/cloud/servers/backups-snapshots/overview
