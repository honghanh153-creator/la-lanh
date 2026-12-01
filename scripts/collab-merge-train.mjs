// Merge train (#977 AC4), prep version: HARD OFF. Only the train algorithm, driven by injected adapters.
// Why a train: every merge voids the other PRs' author checks (a PASS counts only on the live tip). The
// train stacks the approved PRs on the tip, runs the full check once, and moves integration to the exact
// tested commit with one push leased on the tested base (a moved tip rejects it). Red: prefixes are
// bisected, the first car that turns the stack red gets a check FAIL and a green prefix still ships; a red
// bare tip blames nobody. The owner's `Giữ` / `Bỏ #N` is read at the input and again right before the push.
//
// Hard OFF (plan 29.11, #983 prep): `runTrain` always returns `off` and touches nothing; no env, flag or
// argument turns it on. Nothing calls this module (no CLI, tick, turn or scheduler path) and it imports
// nothing. `trainCore` runs the algorithm only with every adapter injected; a missing one means `off`
// before any call. There is no production adapter here. The train-mode merge gate, the `train` receipt
// and its audit, owner-reply reading and the scheduler wiring come later in one reviewed change under R1.
//
// Adapters (all required):
//   now() -> ms                       landed(sha, base) -> bool (throws when unknown)
//   git(dir, args, {timeoutMs}) -> stdout (throws on a non-zero exit)
//   owner(prs) -> {held, dropped: [PR numbers]}
//   gh: openPrs(), pr(n), comment(kind, n, body) -> url, finish(pr, {head, base, train})
//   state: read(key) -> text | null (throws when unreadable), write(key, text) (throws), log(result),
//          reserved(ms) -> bool, mergeLock(fn)
//   check: budget() -> ms, busy() -> why | null, lock(fn), waitGuard({limitMs}) -> pid | null,
//          prepare(n, tip, {deadlineMs}) -> dir, run(dir, sha, {timeoutMs}) -> {ok, exitCode, seconds, details},
//          renderFail({head, status, exitCode, seconds, date, details, base, receipt}) -> body
//   receipt: sign({kind, pr, head, base, result}) -> id, bind({kind, pr, id, url}), trainSeal({...}) -> line
//   gate: pass(pr) -> bool (merge gate in train mode), order(prs) -> prs (queue order)

export const trainEnabled = false;
export const maxCars = 5;
const integration = 'collab/integration';
const pendingKey = 'train-pending';
const ident = ['-c', 'user.name=la-lanh-agent', '-c', 'user.email=la-lanh-agent@users.noreply.github.com'];
const short = sha => String(sha).slice(0, 12);
const isSha = value => /^[0-9a-f]{40}$/.test(String(value ?? ''));
const reason = error => String(error?.message ?? error).slice(0, 160);

export const adapterShape = {
  now: null, landed: null, git: null, owner: null,
  gh: ['openPrs', 'pr', 'comment', 'finish'],
  state: ['read', 'write', 'log', 'reserved', 'mergeLock'],
  check: ['budget', 'busy', 'lock', 'waitGuard', 'prepare', 'run', 'renderFail'],
  receipt: ['sign', 'bind', 'trainSeal'],
  gate: ['pass', 'order'],
};
// Names of the adapters that are missing or not functions. Reads properties only, never calls one.
export function missingAdapters(io) {
  const missing = [];
  for (const [name, fns] of Object.entries(adapterShape)) {
    if (!fns) { if (typeof io?.[name] !== 'function') missing.push(name); continue; }
    for (const fn of fns) if (typeof io?.[name]?.[fn] !== 'function') missing.push(`${name}.${fn}`);
  }
  return missing;
}

// Shared parts: at most one car per train touches them, so a red train points at fewer suspects.
// A train ordering rule only; approvals do not rely on it.
export const sharedPatterns = [
  /^packages\/contracts\//, /^apps\/api\/migrations\//, /(^|\/)package\.json$/, /(^|\/)pnpm-lock\.yaml$/,
  /^pnpm-workspace\.yaml$/, /^apps\/api\/(pyproject\.toml|uv\.lock)$/, /^AGENTS\.md$/,
  /^docs\/operations\/(luat-dang-hieu-luc|codex-review-prompt)\.md$/,
  /^scripts\/(codex-review|collab-review-policy|collab-trust)\.mjs$/, /^scripts\/codex-review-schema\.json$/,
];
export const isShared = path => sharedPatterns.some(re => re.test(path));
const pathsOf = pr => (pr.files ?? []).map(f => f?.path ?? f).filter(p => typeof p === 'string');

// Cars in queue order: each passes the gate, shares no file with an earlier car, and at most one car
// touches shared parts.
export function trainCars(prs, gate) {
  const cars = [];
  const taken = new Set();
  let shared = false;
  for (const pr of gate.order(prs)) {
    if (cars.length >= maxCars) break;
    if (!gate.pass(pr)) continue;
    const mine = pathsOf(pr);
    const touchesShared = mine.some(isShared);
    if (!mine.length || mine.some(p => taken.has(p)) || (shared && touchesShared)) continue;
    mine.forEach(p => taken.add(p));
    shared ||= touchesShared;
    cars.push(pr);
  }
  return cars;
}

// Car manifest: every `PR@head` in the tested commit, by PR number; the receipt result binds it.
export const trainManifest = cars => [...cars].sort((a, b) => a.number - b.number).map(c => `${c.number}@${c.headRefOid}`).join(',');
export const trainResult = (tested, cars) => `PASS:${tested}:${cars}`;

// A train being published (phase 'intent', saved before the push) or pushed with PRs not all finished.
// A record that cannot be read or written is never "no pending work": the write before the push must
// succeed or nothing is pushed, a failed write after it is an explicit error, and an unreadable record
// blocks new trains until someone looks.
export function readPending(state) {
  let text;
  try { text = state.read(pendingKey); } catch (error) { return { error: reason(error) }; }
  if (text === null || text === undefined) return { record: null };
  let record;
  try { record = JSON.parse(text); } catch (error) { return { error: reason(error) }; }
  if (record === null) return { record: null };
  const shaped = isSha(record?.sha) && isSha(record?.base) && Array.isArray(record?.cars) && record.cars.every(c => Number.isInteger(c?.number) && isSha(c?.head));
  if (!shaped) return { error: 'sai dạng' };
  // Only the two phases this module writes. A missing or unknown phase proves nothing about the push,
  // so it is refused here, before landed(), finish or any new train.
  return pendingPhases.includes(record.phase) ? { record } : { error: `giai đoạn lạ (${JSON.stringify(record.phase ?? null).slice(0, 40)})` };
}
export const pendingPhases = Object.freeze(['intent', 'pushed']);
const savePending = (state, value) => { try { state.write(pendingKey, JSON.stringify(value)); return null; } catch (error) { return reason(error); } };

export function finalizeTrain(record, { gh, state }) {
  if (!pendingPhases.includes(record?.phase)) return { status: 'refused', reason: 'bản ghi tàu không ở giai đoạn intent/pushed; không kết thúc PR nào' };
  const merged = [], moved = [], pending = [];
  for (const car of record.cars) {
    let pr = null;
    try { pr = gh.pr(car.number); } catch {}
    // Unreadable is not moved: only a head that is known to differ stays out of the merged list.
    if (!pr?.headRefOid) { pending.push(car.number); continue; }
    if (pr.headRefOid !== car.head) { moved.push(car.number); continue; }
    try { gh.finish(pr, { head: car.head, base: record.base, train: record.sha }); merged.push(car.number); } catch { pending.push(car.number); }
  }
  const unsaved = savePending(state, pending.length ? { ...record, phase: 'pushed', cars: record.cars.filter(c => pending.includes(c.number)) } : null);
  return { status: unsaved ? 'unrecorded-publication' : pending.length ? 'finalization-pending' : 'merged', sha: record.sha, base: record.base, manifest: record.manifest, merged,
    ...(moved.length ? { movedAfterPush: moved } : {}), ...(pending.length ? { pending } : {}),
    ...(unsaved ? { cars: record.cars, reason: `không lưu được bản ghi tàu sau khi kết thúc PR (${unsaved}); lần sau có thể làm lại phần đã xong` } : {}) };
}

export function renderTrain({ head, base, tested, others, seal }) {
  return [
    `Merge train: PASS @ ${head}`,
    '',
    `Tàu merge: PR này${others.length ? ` cùng ${others.map(n => `#${n}`).join(', ')}` : ''} được xếp trên \`${integration}\` @ \`${short(base)}\` và qua \`pnpm check\` một lần ở \`${short(tested)}\`. Bản chung chỉ được đưa tới đúng bản đã kiểm khi vẫn còn ở base đã thử (push tiến thẳng, không ghi đè).`,
    `Base đã thử: \`${integration}\` @ \`${short(base)}\`.`,
    '',
    seal,
  ].join('\n');
}

// The only entry meant for callers. Hard OFF: it reads no argument, env, file, clock or adapter.
export function runTrain() {
  return { status: 'off', reason: 'bản chuẩn bị: tàu merge tắt cứng, chưa có adapter thật' };
}

// The algorithm, for tests with fake adapters and for the later reviewed wiring.
export function trainCore(io, { dryRun = false } = {}) {
  if (trainEnabled !== false && trainEnabled !== true) return { status: 'off' };
  const missing = missingAdapters(io);
  if (missing.length) return { status: 'off', reason: `thiếu adapter: ${missing.join(', ')}` };
  const { now, landed, git: gitIn, owner, gh, state, check, receipt, gate } = io;
  const saved = readPending(state);
  if (saved.error) return { status: 'refused', reason: `không đọc được bản ghi tàu dở (${saved.error}); không chạy tàu mới tới khi đối chiếu xong` };
  const unfinished = saved.record;
  if (unfinished) {
    if (dryRun) return { status: 'would-finalize', sha: unfinished.sha, phase: unfinished.phase, pending: unfinished.cars.map(c => c.number) };
    const done = state.mergeLock(() => {
      // Saved before the push: finish it only if the push landed; clear it if it did not.
      if (unfinished.phase === 'intent') {
        let on;
        try { on = landed(unfinished.sha, unfinished.base); } catch (error) { return { status: 'refused', reason: `không kiểm được tàu \`${short(unfinished.sha)}\` đã lên ${integration} chưa (${reason(error).slice(0, 120)})` }; }
        if (on === false) { const unsaved = savePending(state, null); return unsaved ? { status: 'refused', reason: `không xoá được bản ghi tàu chưa push (${unsaved})` } : null; }
        if (on !== true) return { status: 'refused', reason: `chưa rõ tàu \`${short(unfinished.sha)}\` đã lên ${integration} chưa; giữ bản ghi` };
      }
      return finalizeTrain(unfinished, { gh, state });
    });
    if (done) return { ...done, status: done.status === 'merged' ? 'finalized' : done.status };
  }
  if (state.reserved(now())) return { status: 'refused', reason: 'integration đang được giữ cho một PR' };
  const stops = prs => { try { const o = owner(prs); return Array.isArray(o?.dropped) ? o : null; } catch { return null; } };
  const open = gh.openPrs();
  const said = stops(open);
  if (!said) return { status: 'refused', reason: 'không đọc được lời owner trên plan hôm nay' };
  if (said.held) return { status: 'held', reason: 'owner đã nhắn Giữ' };
  const cars = trainCars(open.filter(p => !said.dropped.includes(p.number)), gate);
  if (cars.length < 2) return { status: 'idle', cars: cars.map(c => c.number) };
  const tip = cars[0].baseTipOid;
  if (dryRun) return { status: 'would-run', tip, cars: cars.map(c => c.number) };
  if (check.budget() <= 0) return { status: 'refused', reason: 'ngoài giờ chạy tự động' };
  const other = check.busy();
  if (other) return { status: 'busy', reason: `máy đang chạy việc nặng: ${String(other).slice(0, 120)}` };
  const deadlineMs = now() + check.budget();
  const left = () => deadlineMs - now();
  const bounded = cap => { const ms = Math.min(cap, left()); if (!(ms > 0)) throw new Error('hết giờ trước khi gọi lệnh'); return Math.ceil(ms); };
  return check.lock(() => {
    const guarded = check.waitGuard({ limitMs: Math.min(5 * 60000, Math.max(0, left())) });
    if (guarded) return { status: 'busy', reason: `test của agent đang chạy (pid ${guarded})` };
    const dir = check.prepare(cars[0].number, tip, { deadlineMs });
    const git = (args, cap = 300000) => String(gitIn(dir, args, { timeoutMs: bounded(cap) })).trim();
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
    // Green only if the check passed and left the tree clean at exactly the commit it was given.
    const test = sha => {
      const result = check.run(dir, sha, { timeoutMs: bounded(90 * 60000) }) ?? {};
      const ok = result.ok === true && result.exitCode === 0 && !git(['status', '--porcelain']) && git(['rev-parse', 'HEAD']) === sha;
      return { ...result, ok, details: Array.isArray(result.details) ? result.details : [] };
    };
    // Fresh PRs, or why the train must not move: owner words changed since the input, a car dropped,
    // a head or the tip moved, or a car no longer passes the gate. The drop set is read on the same PR
    // list as at the input, kept cars refreshed.
    const recheck = kept => {
      const fresh = kept.map(c => gh.pr(c.number));
      if (fresh.some(p => !isSha(p?.headRefOid))) return { stop: { status: 'refused', reason: 'không đọc được PR trong tàu' } };
      const later = stops(open.map(p => fresh.find(f => f.number === p.number) ?? p));
      if (!later) return { stop: { status: 'refused', reason: 'không đọc được lời owner trên plan hôm nay' } };
      if (later.held || String(later.dropped) !== String(said.dropped)) return { stop: { status: 'held', reason: 'lời owner trên plan đã đổi trong lúc kiểm' } };
      const moved = fresh.filter((p, i) => p.headRefOid !== kept[i].headRefOid || p.baseTipOid !== tip || !gate.pass(p));
      return moved.length ? { stop: { status: 'stale', reason: `PR hoặc bản chung đã đổi: ${moved.map(p => `#${p.number}`).join(', ')}` } } : { fresh };
    };
    const ship = ({ sha, kept }) => state.mergeLock(() => {
      if (state.reserved(now())) return { status: 'refused', reason: 'integration đang được giữ cho một PR' };
      const first = recheck(kept);
      if (first.stop) return first.stop;
      const manifest = trainManifest(kept);
      for (const p of first.fresh) {
        const id = receipt.sign({ kind: 'train', pr: p.number, head: p.headRefOid, base: tip, result: trainResult(sha, manifest) });
        const seal = receipt.trainSeal({ head: p.headRefOid, base: tip, tested: sha, cars: manifest, receipt: id });
        const url = gh.comment('pr', p.number, renderTrain({ head: p.headRefOid, base: tip, tested: sha, others: first.fresh.filter(o => o !== p).map(o => o.number), seal }));
        receipt.bind({ kind: 'train', pr: p.number, id, url });
      }
      // Receipts must be older than the merge for the audit, so the last read is after posting them.
      const last = recheck(kept);
      if (last.stop) return last.stop;
      // Compare-and-swap: the lease names the tested base, so the push lands only while integration is
      // still exactly `tip`; the stack is built on `tip` (proved below), so it is a fast-forward. A
      // failed push is decided only by landed(): true finishes, false clears, anything else keeps the intent.
      const record = { sha, base: tip, manifest, cars: kept.map(c => ({ number: c.number, head: c.headRefOid })), at: new Date(now()).toISOString() };
      // Ancestry is proved before the intent: a failure here pushed nothing and leaves no record.
      try { git(['merge-base', '--is-ancestor', tip, sha]); } catch { return { status: 'stale', reason: `tàu \`${short(sha)}\` không nằm trên \`${short(tip)}\`; không push` }; }
      // Durable before the push: a crash or a failed write after it still leaves this record to check.
      const noIntent = savePending(state, { ...record, phase: 'intent' });
      if (noIntent) return { status: 'refused', reason: `không ghi được bản ghi tàu trước khi push (${noIntent}); không push` };
      try {
        git(['push', '--quiet', `--force-with-lease=refs/heads/${integration}:${tip}`, 'origin', `${sha}:refs/heads/${integration}`], 120000);
      } catch {
        let on;
        try { on = landed(sha, tip); } catch { on = undefined; }
        // Unknown: the push may have landed (the tip may even be a later commit), so the intent stays.
        if (on !== true && on !== false) return { status: 'refused', reason: `push lỗi và chưa rõ tàu \`${short(sha)}\` đã lên ${integration} chưa; giữ bản ghi, lần sau đối chiếu` };
        if (on === false) {
          const unsaved = savePending(state, null);
          return { status: 'stale', reason: `${integration} không còn ở \`${short(tip)}\` lúc push, hoặc push lỗi${unsaved ? `; bản ghi tàu chưa xoá được (${unsaved}), lần sau đối chiếu lại` : ''}` };
        }
      }
      const unsaved = savePending(state, { ...record, phase: 'pushed' });
      if (unsaved) return { status: 'unrecorded-publication', ...record, reason: `đã push nhưng không lưu được bản ghi tàu (${unsaved}); bản ghi trước khi push còn lại, lần sau đối chiếu và kết thúc` };
      return finalizeTrain({ ...record, phase: 'pushed' }, { gh, state });
    });
    const log = result => { state.log({ tip, cars: cars.map(c => c.number), ...result, at: new Date(now()).toISOString() }); return result; };
    try {
      const full = stack(fetched);
      if (full.kept.length < 2) return log({ status: 'idle', cars: full.kept.map(c => c.number), reason: 'dưới 2 PR xếp được trên bản chung' });
      const first = test(full.sha);
      if (first.ok) return log({ ...ship(full), tested: full.sha });
      // Red: prefix lo passes, prefix hi fails; the car at hi - 1 is blamed. lo = 0 is the bare tip,
      // proved green first: a red tip blames nobody, posts no FAIL and ships nothing.
      const baseline = test(stack([]).sha);
      if (!baseline.ok) return log({ status: 'inconclusive', reason: `bản chung @ ${short(tip)} tự đỏ khi chưa xếp PR nào` });
      const list = full.kept;
      let lo = 0, hi = list.length, good = null, bad = first;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        const prefix = stack(list.slice(0, mid));
        const result = test(prefix.sha);
        if (result.ok) { lo = mid; good = prefix; } else { hi = mid; bad = result; }
      }
      const culprit = list[hi - 1];
      const before = list.slice(0, hi - 1).map(c => `#${c.number}`);
      const id = receipt.sign({ kind: 'check', pr: culprit.number, head: culprit.headRefOid, base: tip, result: 'FAIL' });
      const details = [`Tàu merge: \`pnpm check\` đỏ khi PR này được xếp trên \`${integration}\` @ \`${short(tip)}\`${before.length ? ` sau ${before.join(', ')}` : ''}.`, ...bad.details];
      const url = gh.comment('pr', culprit.number, check.renderFail({ head: culprit.headRefOid, status: 'FAIL', exitCode: bad.exitCode, seconds: bad.seconds, date: new Date(now()).toISOString(), details, base: tip, receipt: id }));
      receipt.bind({ kind: 'check', pr: culprit.number, id, url });
      const shipped = good ? { ...ship(good), tested: good.sha } : { status: 'red' };
      return log({ ...shipped, culprit: culprit.number });
    } catch (error) {
      // Out of time while testing: nobody is blamed and nothing ships; the cars ride the next train.
      if (left() <= 0) return log({ status: 'unfinished', reason: 'hết giờ khi đang chạy tàu' });
      throw error;
    }
  });
}
