// Merge train (#977 AC4). Off unless LA_LANH_MERGE_TRAIN=1. Every merge used to void the other PRs'
// author checks (a PASS counts only on the live tip), so each PR was synced, checked and often reviewed
// again. The train takes the approved PRs, stacks them on the tip in a trial merge and runs the full
// `pnpm check` once (one heavy job, R10: it holds the check lock). Green: integration is moved to the
// exact tested commit in one fast-forward push leased on the tested base (a moved tip rejects it), and each PR gets a
// signed `train` PASS receipt for its head on that base, which the merge audit accepts. Red: prefixes
// are bisected, the first car that turns the stack red gets a signed author-check FAIL (back to its
// writer, claude-fix) and a green prefix still ships; the rest ride the next train. The bare tip is
// tested before bisecting: a red tip proves nothing about the cars, so nobody is blamed (inconclusive).
// The owner's `Giữ` / `Bỏ #N` on today's plan (the same drop set prTurn uses) is read at the input and
// again with the PR heads right before the push, at any hour; any change since the input stops the train.
// After the push the publication is saved first, so a failed finish (merge log, retarget) is retried.
// Known limit: cars are kept apart by file and shared parts, not by imports; the full check covers
// behaviour. The train runs PR code on this Mac, so it stays off in CI mode (collab-cron.sh) until a
// CI tester exists. Usage: LA_LANH_MERGE_TRAIN=1 node scripts/collab-merge-train.mjs [--dry-run]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { activeReservation, withMergeLock } from './collab-reservation.mjs';
import { afterMerge, mergeGate } from './collab-merge.mjs';
import { checkBudgetMs, checkSource, prepareAuthorClone, runGroup, withCheckLock, withSystemPath, machineBusy, renderCheck } from './collab-check.mjs';
import { checkSteps, failDetails, openCheckLog, waitForGuard } from './collab-check-log.mjs';
import { ownerReplies, readPlanStatus } from './collab-plan.mjs';
import { dropSet } from './collab-turn.mjs';
import { bindReceipt, boundedTimeout, dayStatePath, integration, isSha, makeGh, readJson, repo, signReceipt, sortByPriority, stateDir, trainManifest, trainResult, trainSeal, vnNow, writeJson } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const trainOn = (env = process.env) => env.LA_LANH_MERGE_TRAIN === '1';
export const maxCars = 5;
const ident = ['-c', 'user.name=la-lanh-agent', '-c', 'user.email=la-lanh-agent@users.noreply.github.com'];
const short = sha => String(sha).slice(0, 12);
// Shared parts: at most one car per train touches them, so a failing train points at fewer suspects.
// Only a train ordering rule; approvals do not rely on it (#982 BT1: only unchanged trees keep one).
export const sharedPatterns = [
  /^packages\/contracts\//, /^apps\/api\/migrations\//, /(^|\/)package\.json$/, /(^|\/)pnpm-lock\.yaml$/,
  /^pnpm-workspace\.yaml$/, /^apps\/api\/(pyproject\.toml|uv\.lock)$/, /^AGENTS\.md$/,
  /^docs\/operations\/(luat-dang-hieu-luc|codex-review-prompt)\.md$/,
  /^scripts\/(codex-review|collab-review-policy|collab-carry|collab-trust)\.mjs$/, /^scripts\/codex-review-schema\.json$/,
];
export const isShared = path => sharedPatterns.some(re => re.test(path));
const pathsOf = pr => (pr.files ?? []).map(f => f?.path ?? f).filter(p => typeof p === 'string');

// Cars in queue order: each passes the merge gate in train mode, shares no file with an earlier car,
// and at most one car touches shared parts (contracts, migrations, lockfiles, review rules).
export function trainCars(prs, { baseFiles, disputes } = {}) {
  const cars = [];
  const taken = new Set();
  let shared = false;
  for (const pr of sortByPriority(prs)) {
    if (cars.length >= maxCars) break;
    if (!mergeGate(pr, { baseFiles, disputes, train: true }).ok) continue;
    const mine = pathsOf(pr);
    const touchesShared = mine.some(isShared);
    if (!mine.length || mine.some(p => taken.has(p)) || (shared && touchesShared)) continue;
    mine.forEach(p => taken.add(p));
    shared ||= touchesShared;
    cars.push(pr);
  }
  return cars;
}

// What the owner said on today's plan: held (`Giữ`) and the dropped PR numbers (`Bỏ #N`, by PR or item).
// Read at any hour (Codex on #983): a train that started before 23:35 still obeys a later `Giữ`.
export function ownerStops(gh, prs, now = vnNow()) {
  const words = ownerReplies(now, readPlanStatus(gh, now).comments);
  return { held: words.action === 'hold', dropped: dropSet(words, prs, null, readJson(dayStatePath(now.date), {})).prs.sort((a, b) => a - b) };
}

// A train being published (phase 'intent', saved before the push) or pushed with PRs not all finished
// (merge log, retargeted children). Codex on #983 @102afdc: a record that cannot be read or written is
// never "no pending work": the write before the push must succeed or nothing is pushed, a failed write
// after it is an explicit error, and an unreadable record blocks new trains until someone looks.
const pendingPath = () => join(stateDir, 'state', 'train-pending.json');
const savePending = value => { try { writeJson(pendingPath(), value); return null; } catch (error) { return String(error?.message ?? error).slice(0, 160); } };
export function readPending() {
  if (!existsSync(pendingPath())) return { record: null };
  let record;
  try { record = JSON.parse(readFileSync(pendingPath(), 'utf8')); } catch (error) { return { error: String(error?.message ?? error).slice(0, 160) }; }
  if (record === null) return { record: null };
  const shaped = isSha(record?.sha) && isSha(record?.base) && Array.isArray(record?.cars) && record.cars.every(c => Number.isInteger(c?.number) && isSha(c?.head));
  return shaped ? { record } : { error: 'sai dạng' };
}
// Is `sha` on integration? The public ref first; the compare API only when integration moved on.
// An error throws: the caller refuses rather than guess.
export function onIntegration(sha, base, run = execFileSync) {
  const tip = String(run('/usr/bin/git', ['ls-remote', `https://github.com/${repo}.git`, `refs/heads/${integration}`], { encoding: 'utf8', timeout: 60000 })).split(/\s/)[0];
  if (tip === sha) return true;
  if (tip === base) return false;
  const status = String(run('gh', ['api', `repos/${repo}/compare/${sha}...${tip}`, '--jq', '.status'], { encoding: 'utf8', timeout: 60000 })).trim();
  if (!['identical', 'ahead', 'behind', 'diverged'].includes(status)) throw new Error(`compare: ${status.slice(0, 40)}`);
  return status === 'identical' || status === 'ahead';
}
export function finalizeTrain(record, { gh }) {
  const merged = [], moved = [], pending = [];
  for (const car of record.cars) {
    let pr = null;
    try { pr = gh.pr(car.number); } catch {}
    // Unreadable is not moved: only a head that is known to differ stays out of the merged list.
    if (!pr?.headRefOid) { pending.push(car.number); continue; }
    if (pr.headRefOid !== car.head) { moved.push(car.number); continue; }
    try { afterMerge(pr, { head: car.head, base: record.base }, { gh, extra: { train: record.sha } }); merged.push(car.number); } catch { pending.push(car.number); }
  }
  const unsaved = savePending(pending.length ? { ...record, phase: 'pushed', cars: record.cars.filter(c => pending.includes(c.number)) } : null);
  return { status: unsaved ? 'unrecorded-publication' : pending.length ? 'finalization-pending' : 'merged', sha: record.sha, base: record.base, manifest: record.manifest, merged,
    ...(moved.length ? { movedAfterPush: moved } : {}), ...(pending.length ? { pending } : {}),
    ...(unsaved ? { cars: record.cars, reason: `không lưu được bản ghi tàu sau khi kết thúc PR (${unsaved}); lần sau có thể làm lại phần đã xong` } : {}) };
}

export function renderTrain({ head, base, tested, cars, others, receipt }) {
  return [
    `Merge train: PASS @ ${head}`,
    '',
    `Tàu merge: PR này${others.length ? ` cùng ${others.map(n => `#${n}`).join(', ')}` : ''} được xếp trên \`${integration}\` @ \`${short(base)}\` và qua \`pnpm check\` một lần ở \`${short(tested)}\`. Bản chung chỉ được đưa tới đúng bản đã kiểm khi vẫn còn ở base đã thử (push tiến thẳng, không ghi đè).`,
    `Base đã thử: \`${integration}\` @ \`${short(base)}\`.`,
    '',
    trainSeal({ head, base, tested, cars, receipt }),
  ].join('\n');
}

export function runTrain({ gh = makeGh(), env = process.env, dryRun = false, run = execFileSync, group = runGroup, busy = machineBusy, waitGuard = waitForGuard, prepare = prepareAuthorClone, landed = onIntegration, nowMs = Date.now, budget = () => checkBudgetMs({ auto: true, nowMs }), disputes, owner = prs => ownerStops(gh, prs, vnNow(new Date(nowMs()))) } = {}) {
  if (!trainOn(env)) return { status: 'off' };
  if (checkSource(env) === 'ci') return { status: 'off', reason: 'chế độ CI: tàu merge chạy code PR trên máy, chưa có bản đọc CI' };
  const saved = readPending();
  if (saved.error) return { status: 'refused', reason: `không đọc được bản ghi tàu dở ở ${pendingPath()} (${saved.error}); không chạy tàu mới tới khi đối chiếu xong` };
  const unfinished = saved.record;
  if (unfinished) {
    if (dryRun) return { status: 'would-finalize', sha: unfinished.sha, phase: unfinished.phase, pending: unfinished.cars.map(c => c.number) };
    const done = withMergeLock(() => {
      // Saved before the push: finish it only if the push landed; clear it if it did not.
      if (unfinished.phase === 'intent') {
        let on;
        try { on = landed(unfinished.sha, unfinished.base); } catch (error) { return { status: 'refused', reason: `không kiểm được tàu \`${short(unfinished.sha)}\` đã lên ${integration} chưa (${String(error?.message ?? error).slice(0, 120)})` }; }
        if (!on) { const unsaved = savePending(null); return unsaved ? { status: 'refused', reason: `không xoá được bản ghi tàu chưa push (${unsaved})` } : null; }
      }
      return finalizeTrain(unfinished, { gh });
    });
    if (done) return { ...done, status: done.status === 'merged' ? 'finalized' : done.status };
  }
  if (activeReservation(nowMs())) return { status: 'refused', reason: 'integration đang được giữ cho một PR' };
  const stops = prs => { try { const o = owner(prs); return Array.isArray(o?.dropped) ? o : null; } catch { return null; } };
  const open = gh.openPrs();
  const said = stops(open);
  if (!said) return { status: 'refused', reason: 'không đọc được lời owner trên plan hôm nay' };
  if (said.held) return { status: 'held', reason: 'owner đã nhắn Giữ' };
  const cars = trainCars(open.filter(p => !said.dropped.includes(p.number)), { baseFiles: gh.compareFiles, disputes });
  if (cars.length < 2) return { status: 'idle', cars: cars.map(c => c.number) };
  const tip = cars[0].baseTipOid;
  if (dryRun) return { status: 'would-run', tip, cars: cars.map(c => c.number) };
  if (budget() <= 0) return { status: 'refused', reason: 'ngoài giờ chạy tự động' };
  const other = busy();
  if (other) return { status: 'busy', reason: `máy đang chạy việc nặng: ${String(other).slice(0, 120)}` };
  const deadlineMs = nowMs() + budget();
  const left = () => deadlineMs - nowMs();
  return withCheckLock(() => {
    const guarded = waitGuard({ limitMs: Math.min(5 * 60000, Math.max(0, left())) });
    if (guarded) return { status: 'busy', reason: `test của agent đang chạy (pid ${guarded})` };
    const dir = prepare(cars[0].number, tip, run, { deadlineMs, nowMs, group });
    const git = (args, cap = 300000) => String(run('/usr/bin/git', args, { cwd: dir, encoding: 'utf8', timeout: boundedTimeout(cap, left), maxBuffer: 64 * 1024 * 1024 })).trim();
    git(['fetch', '--quiet', '--force', 'origin', ...cars.map(c => `+refs/pull/${c.number}/head:refs/remotes/pr/${c.number}`)]);
    const fetched = cars.filter(c => { try { return git(['rev-parse', `refs/remotes/pr/${c.number}`]) === c.headRefOid; } catch { return false; } });
    const stack = list => {
      git(['checkout', '--quiet', '--force', '--detach', tip]);
      git(['clean', '-fdq']);
      const kept = [];
      for (const car of list) {
        try { git([...ident, 'merge', '--quiet', '--no-edit', '--no-ff', '-m', `Merge train: #${car.number} (${car.headRefName})`, car.headRefOid]); kept.push(car); }
        catch { try { git(['merge', '--abort'], 10000); } catch {} }
      }
      return { sha: git(['rev-parse', 'HEAD']), kept };
    };
    const test = sha => {
      const step = (cmd, args) => group(cmd, args, { cwd: dir, timeoutMs: boundedTimeout(900000, left), stdio: 'ignore' }).status === 0;
      const out = openCheckLog(0, sha); // logs/check-0-<sha12>.log: PR 0 = a train
      const started = nowMs();
      let exitCode = 1;
      try {
        const built = (step('pnpm', ['install', '--frozen-lockfile', '--offline']) || step('pnpm', ['install', '--frozen-lockfile'])) && step('make', ['-C', 'vendor/swisseph']);
        if (built) exitCode = group('pnpm', ['check'], { cwd: dir, timeoutMs: boundedTimeout(90 * 60000, left), stdio: ['ignore', out.fd, out.fd], env: { ...process.env, CI: '1', PATH: withSystemPath(process.env.PATH) } }).status ?? 1;
      } catch (error) { out.drop(); throw error; }
      const ok = exitCode === 0 && !git(['status', '--porcelain']) && git(['rev-parse', 'HEAD']) === sha;
      let steps = [];
      try { steps = checkSteps(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts?.check); } catch {}
      const output = ok ? '' : out.read();
      return { ok, exitCode, seconds: Math.round((nowMs() - started) / 1000), details: ok ? (out.drop(), []) : failDetails({ output, steps, logPath: out.keep() }) };
    };
    // Fresh PRs, or why the train must not move: owner words changed since the input, a car dropped,
    // a head or the tip moved, or a car no longer passes the gate.
    // The drop set is read on the same PR list as at the input, kept cars refreshed (Codex on #983: an
    // item drop that matched a car left out at the input must not read as a change).
    const recheck = kept => {
      const fresh = kept.map(c => gh.pr(c.number));
      const now = stops(open.map(p => fresh.find(f => f.number === p.number) ?? p));
      if (!now) return { stop: { status: 'refused', reason: 'không đọc được lời owner trên plan hôm nay' } };
      if (now.held || String(now.dropped) !== String(said.dropped)) return { stop: { status: 'held', reason: 'lời owner trên plan đã đổi trong lúc kiểm' } };
      const moved = fresh.filter((p, i) => p.headRefOid !== kept[i].headRefOid || p.baseTipOid !== tip || !mergeGate(p, { baseFiles: gh.compareFiles, disputes, train: true }).ok);
      return moved.length ? { stop: { status: 'stale', reason: `PR hoặc bản chung đã đổi: ${moved.map(p => `#${p.number}`).join(', ')}` } } : { fresh };
    };
    const ship = ({ sha, kept }) => withMergeLock(() => {
      if (activeReservation(nowMs())) return { status: 'refused', reason: 'integration đang được giữ cho một PR' };
      const first = recheck(kept);
      if (first.stop) return first.stop;
      const manifest = trainManifest(kept);
      for (const p of first.fresh) {
        const receipt = signReceipt({ kind: 'train', pr: p.number, head: p.headRefOid, base: tip, result: trainResult(sha, manifest) });
        const url = gh.comment('pr', p.number, renderTrain({ head: p.headRefOid, base: tip, tested: sha, cars: manifest, others: first.fresh.filter(o => o !== p).map(o => o.number), receipt }));
        bindReceipt({ kind: 'train', pr: p.number, id: receipt, url });
      }
      // Receipts must be older than the merge for the audit, so the last read is after posting them.
      const last = recheck(kept);
      if (last.stop) return last.stop;
      // Compare-and-swap (Codex on #983): the lease names the tested base, so the push lands only while
      // integration is still exactly `tip`. The stack is built on `tip` (checked below), so it is always a
      // fast-forward, never a rewrite. A rejected push is re-read: it counts only if the remote is `sha`.
      const remote = () => { try { return git(['ls-remote', 'origin', `refs/heads/${integration}`], 60000).split(/\s/)[0]; } catch { return null; } };
      const record = { sha, base: tip, manifest, cars: kept.map(c => ({ number: c.number, head: c.headRefOid })), at: new Date().toISOString() };
      // Durable before the push: a crash or a failed write after it still leaves this record to check.
      const noIntent = savePending({ ...record, phase: 'intent' });
      if (noIntent) return { status: 'refused', reason: `không ghi được bản ghi tàu trước khi push (${noIntent}); không push` };
      try {
        git(['merge-base', '--is-ancestor', tip, sha]);
        git(['push', '--quiet', `--force-with-lease=refs/heads/${integration}:${tip}`, 'origin', `${sha}:refs/heads/${integration}`], 120000);
      } catch {
        if (remote() !== sha) {
          const unsaved = savePending(null);
          return { status: 'stale', reason: `${integration} không còn ở \`${short(tip)}\` lúc push, hoặc push lỗi${unsaved ? `; bản ghi tàu chưa xoá được (${unsaved}), lần sau đối chiếu lại` : ''}` };
        }
      }
      const unsaved = savePending({ ...record, phase: 'pushed' });
      if (unsaved) return { status: 'unrecorded-publication', ...record, reason: `đã push nhưng không lưu được bản ghi tàu (${unsaved}); bản ghi trước khi push còn lại, lần sau đối chiếu và kết thúc` };
      return finalizeTrain({ ...record, phase: 'pushed' }, { gh });
    });
    const log = result => { writeJson(join(stateDir, 'logs', `train-${short(tip)}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), { tip, cars: cars.map(c => c.number), ...result, at: new Date().toISOString() }); return result; };
    try {
      const full = stack(fetched);
      if (full.kept.length < 2) return log({ status: 'idle', cars: full.kept.map(c => c.number), reason: 'dưới 2 PR xếp được trên bản chung' });
      const first = test(full.sha);
      if (first.ok) return log({ ...ship(full), tested: full.sha });
      // Red: prefix lo passes, prefix hi fails; the car at hi - 1 is blamed. lo = 0 is the bare tip,
      // proved green first: a red tip blames nobody, posts no FAIL and ships nothing.
      const baseline = test(stack([]).sha);
      if (!baseline.ok) return log({ status: 'inconclusive', reason: `bản chung @ ${short(tip)} tự đỏ khi chưa xếp PR nào` });
      const cars2 = full.kept;
      let lo = 0, hi = cars2.length, good = null, bad = first;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        const prefix = stack(cars2.slice(0, mid));
        const result = test(prefix.sha);
        if (result.ok) { lo = mid; good = prefix; } else { hi = mid; bad = result; }
      }
      const culprit = cars2[hi - 1];
      const before = cars2.slice(0, hi - 1).map(c => `#${c.number}`);
      const receipt = signReceipt({ kind: 'check', pr: culprit.number, head: culprit.headRefOid, base: tip, result: 'FAIL' });
      const details = [`Tàu merge: \`pnpm check\` đỏ khi PR này được xếp trên \`${integration}\` @ \`${short(tip)}\`${before.length ? ` sau ${before.join(', ')}` : ''}.`, ...bad.details];
      const url = gh.comment('pr', culprit.number, renderCheck({ head: culprit.headRefOid, status: 'FAIL', exitCode: bad.exitCode, seconds: bad.seconds, date: new Date().toISOString(), details, base: tip, receipt }));
      bindReceipt({ kind: 'check', pr: culprit.number, id: receipt, url });
      const shipped = good ? { ...ship(good), tested: good.sha } : { status: 'red' };
      return log({ ...shipped, culprit: culprit.number });
    } catch (error) {
      // Out of time while testing: nobody is blamed and nothing ships; the cars ride the next train.
      if (left() <= 0) return log({ status: 'unfinished', reason: 'hết giờ khi đang chạy tàu' });
      throw error;
    }
  });
}

if (isMain(import.meta.url)) {
  const result = runTrain({ dryRun: process.argv.includes('--dry-run') });
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exit(['merged', 'finalized', 'would-run', 'idle', 'off', 'held'].includes(result.status) ? 0 : 1);
}
