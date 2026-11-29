// Merge train (#977 AC4). Off unless LA_LANH_MERGE_TRAIN=1. Every merge used to void the other PRs'
// author checks (a PASS counts only on the live tip), so each PR was synced, checked and often reviewed
// again. The train takes the approved PRs, stacks them on the tip in a trial merge and runs the full
// `pnpm check` once (one heavy job, R10: it holds the check lock). Green: integration is moved to the
// exact tested commit in one normal push (never force; a moved tip rejects it), and each PR gets a
// signed `train` PASS receipt for its head on that base, which the merge audit accepts. Red: prefixes
// are bisected, the first car that turns the stack red gets a signed author-check FAIL (back to its
// writer, claude-fix) and a green prefix still ships; the rest ride the next train. The bare tip is
// tested before bisecting: a red tip proves nothing about the cars, so nobody is blamed (inconclusive).
// The owner's `Giữ` / `Bỏ #N` on today's plan (the same drop set prTurn uses) is read at the input and
// again with the PR heads right before the push; any change since the input stops the train.
// Known limit: cars are kept apart by file and shared parts, not by imports; the full check covers
// behaviour. The train runs PR code on this Mac, so it stays off in CI mode (collab-cron.sh) until a
// CI tester exists. Usage: LA_LANH_MERGE_TRAIN=1 node scripts/collab-merge-train.mjs [--dry-run]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { activeReservation, withMergeLock } from './collab-reservation.mjs';
import { afterMerge, mergeGate } from './collab-merge.mjs';
import { checkBudgetMs, checkSource, prepareAuthorClone, runGroup, withCheckLock, withSystemPath, machineBusy, renderCheck } from './collab-check.mjs';
import { checkSteps, failDetails, openCheckLog, waitForGuard } from './collab-check-log.mjs';
import { readPlanStatus } from './collab-plan.mjs';
import { dropSet } from './collab-turn.mjs';
import { bindReceipt, boundedTimeout, dayStatePath, integration, isShared, makeGh, readJson, signReceipt, sortByPriority, stateDir, trainManifest, trainResult, trainSeal, vnNow, writeJson } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';

export const trainOn = (env = process.env) => env.LA_LANH_MERGE_TRAIN === '1';
export const maxCars = 5;
const ident = ['-c', 'user.name=la-lanh-agent', '-c', 'user.email=la-lanh-agent@users.noreply.github.com'];
const short = sha => String(sha).slice(0, 12);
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
export function ownerStops(gh, prs, now = vnNow()) {
  const plan = readPlanStatus(gh, now);
  return { held: plan.state === 'held', dropped: dropSet(plan, prs, null, readJson(dayStatePath(now.date), {})).prs.sort((a, b) => a - b) };
}

export function renderTrain({ head, base, tested, cars, others, receipt }) {
  return [
    `Merge train: PASS @ ${head}`,
    '',
    `Tàu merge: PR này${others.length ? ` cùng ${others.map(n => `#${n}`).join(', ')}` : ''} được xếp trên \`${integration}\` @ \`${short(base)}\` và qua \`pnpm check\` một lần ở \`${short(tested)}\`. Bản chung được đưa tới đúng bản đã kiểm bằng push thường, không force.`,
    `Base đã thử: \`${integration}\` @ \`${short(base)}\`.`,
    '',
    trainSeal({ head, base, tested, cars, receipt }),
  ].join('\n');
}

export function runTrain({ gh = makeGh(), env = process.env, dryRun = false, run = execFileSync, group = runGroup, busy = machineBusy, waitGuard = waitForGuard, prepare = prepareAuthorClone, nowMs = Date.now, budget = () => checkBudgetMs({ auto: true, nowMs }), disputes, owner = prs => ownerStops(gh, prs, vnNow(new Date(nowMs()))) } = {}) {
  if (!trainOn(env)) return { status: 'off' };
  if (checkSource(env) === 'ci') return { status: 'off', reason: 'chế độ CI: tàu merge chạy code PR trên máy, chưa có bản đọc CI' };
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
    const recheck = kept => {
      const fresh = kept.map(c => gh.pr(c.number));
      const now = stops(fresh);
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
      git(['push', '--quiet', 'origin', `${sha}:refs/heads/${integration}`], 120000);
      // A head that moved after the push stays open with its new commits; only unmoved cars count as merged.
      const after = kept.map(c => { try { return gh.pr(c.number); } catch { return null; } });
      const done = kept.filter((c, i) => after[i]?.headRefOid === c.headRefOid);
      for (const p of done) afterMerge(p, { head: p.headRefOid, base: tip }, { gh, extra: { train: sha } });
      return { status: 'merged', sha, merged: done.map(p => p.number), ...(done.length < kept.length ? { movedAfterPush: kept.filter(c => !done.includes(c)).map(c => c.number) } : {}) };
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
  process.exit(['merged', 'would-run', 'idle', 'off', 'held'].includes(result.status) ? 0 : 1);
}
