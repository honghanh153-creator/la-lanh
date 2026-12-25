// Merge train prep (#983): hard OFF, and the algorithm on fake adapters only. No real git, gh, network,
// state file, key or provider: every adapter below is an in-memory fake, and the module imports nothing.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as train from './collab-merge-train.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const base = 'e'.repeat(40);
const head = n => String(n).repeat(40);
const fail = (code, message) => Object.assign(new Error(message), { code });

// A fake world: a commit graph, a remote branch, an in-memory pending record and call counters.
function world(cfg = {}) {
  let clock = Date.parse(cfg.start ?? '2026-11-29T03:00:00Z'), current = base, remote = base, serial = 10, published = false;
  const graph = new Map([[base, new Set([base])]]);
  const calls = { git: [], push: [], checks: 0, open: 0, landed: 0, owner: 0, reads: 0, writes: 0, comments: [], finish: [], signed: [], bound: [], logs: [] };
  const prs = [1, 2, 3].map(n => {
    graph.set(head(n), new Set([base, head(n)]));
    return { number: n, headRefName: `agent/claude/fixture${n}`, headRefOid: head(n), baseTipOid: base, createdAt: '2026-11-28T00:00:00Z', files: [{ path: `docs/reviews/fixture${n}.md` }] };
  });
  const store = new Map();
  const said = { held: false, dropped: cfg.dropped ?? [] };
  const w = { cfg, prs, calls, said, store, setClock: t => { clock = t; }, get clock() { return clock; }, get remote() { return remote; }, get published() { return published; } };
  const git = (dir, a, { timeoutMs } = {}) => {
    assert.equal(dir, '/fake/work');
    assert.ok(timeoutMs > 0, 'every git call is bounded');
    calls.git.push([...a]);
    if (a[0] === 'fetch' || a[0] === 'clean') return '';
    if (a[0] === 'status') return cfg.dirty ? ' M scripts/x.mjs' : '';
    if (a[0] === 'checkout') { current = base; return ''; }
    if (a[0] === 'rev-parse') return a[1] === 'HEAD' ? current : head(Number(a[1].split('/').at(-1)));
    if (a.includes('merge') && a[0] !== 'merge-base') {
      const next = (++serial).toString(16).padStart(40, 'a');
      graph.set(next, new Set([...graph.get(current), ...(graph.get(a.at(-1)) ?? []), next]));
      current = next;
      return '';
    }
    if (a[0] === 'merge-base') { if (cfg.ancestorError || !graph.get(a[3])?.has(a[2])) throw new Error('synthetic ancestry error'); return ''; }
    if (a[0] === 'push') {
      const target = a.at(-1).split(':')[0], lease = a.find(x => x.startsWith('--force-with-lease='));
      assert.equal(lease, `--force-with-lease=refs/heads/collab/integration:${base}`);
      assert.ok(graph.get(target)?.has(base), 'pushed commit descends from the tested base');
      if (cfg.advanceAtPush) remote = head(1);
      calls.push.push({ target, lease });
      if (remote !== base || cfg.pushReject) throw new Error('synthetic lease refusal');
      remote = target; published = true;
      if (cfg.descendAfterPush) { const later = 'd'.repeat(40); graph.set(later, new Set([...graph.get(target), later])); remote = later; }
      cfg.afterPush?.(w);
      if (cfg.ackLost) throw new Error('synthetic lost response');
      return '';
    }
    if (a[0] === 'ls-remote') { if (cfg.remoteReadError) throw new Error('synthetic remote unreadable'); return `${remote}\trefs/heads/collab/integration`; }
    throw new Error(`unexpected git ${JSON.stringify(a)}`);
  };
  w.io = {
    now: () => clock,
    landed: (sha, b) => { calls.landed++; assert.equal(b, base); if (cfg.landedError || cfg.remoteReadError) throw new Error('synthetic landing unknown'); if ('landedValue' in cfg) return cfg.landedValue; return Boolean(graph.get(remote)?.has(sha)); },
    git,
    owner: () => { calls.owner++; if (cfg.ownerError) throw new Error('synthetic plan unreadable'); return structuredClone(said); },
    gh: {
      openPrs: () => { calls.open++; return structuredClone(prs); },
      pr: n => { if ((cfg.prNull ?? []).includes(n)) return null; if (published && (cfg.readFailures ?? []).includes(n)) throw new Error('synthetic PR unreadable'); const p = prs.find(x => x.number === n); return p ? structuredClone(p) : null; },
      comment: (kind, n, body) => { calls.comments.push({ kind, n, body }); cfg.afterPost?.(w); return `https://example.invalid/pull/${n}#c${calls.comments.length}`; },
      finish: (pr, info) => { if (cfg.finishFailure) throw new Error('synthetic finish error'); calls.finish.push({ n: pr.number, ...info }); },
    },
    state: {
      read: key => { calls.reads++; assert.equal(key, 'train-pending'); if (cfg.pendingDir) throw fail('EISDIR', 'synthetic EISDIR'); if (cfg.readFailure) throw fail('EACCES', 'synthetic EACCES'); return store.has(key) ? store.get(key) : null; },
      // Atomic like tmp + rename: a failed write leaves the previous record as it was.
      write: (key, text) => { calls.writes++; if (cfg.writeFailure?.(JSON.parse(text), w)) throw fail('ENOSPC', 'synthetic ENOSPC'); store.set(key, text); },
      log: r => calls.logs.push(r),
      reserved: () => Boolean(cfg.reserved),
      mergeLock: fn => fn(),
    },
    check: {
      budget: () => cfg.budgetMs ?? 3600000,
      busy: () => null,
      lock: fn => fn(),
      waitGuard: () => null,
      prepare: () => '/fake/work',
      run: (dir, sha, { timeoutMs } = {}) => {
        assert.ok(timeoutMs > 0);
        calls.checks++;
        cfg.afterCheck?.(w);
        const red = cfg.failAll || (cfg.breaks && graph.get(sha)?.has(head(cfg.breaks)));
        return { ok: !red, exitCode: red ? 1 : 0, seconds: 1, details: [] };
      },
      renderFail: args => `Author check: FAIL @ ${args.head}\n${args.details.join('\n')}`,
    },
    receipt: {
      sign: x => { calls.signed.push(x); return `r${calls.signed.length}`; },
      bind: x => calls.bound.push(x),
      trainSeal: x => `<!-- seal ${x.head} ${x.tested} ${x.cars} ${x.receipt} -->`,
    },
    gate: { pass: pr => !(cfg.blocked ?? []).includes(pr.number), order: list => [...list].sort((a, b) => a.number - b.number) },
  };
  return w;
}
const run = w => train.trainCore(w.io);
const stored = w => JSON.parse(w.store.get('train-pending') ?? 'null');
const touched = c => c.git.length + c.open + c.checks + c.landed + c.owner + c.reads + c.writes + c.comments.length + c.finish.length + c.signed.length + c.logs.length;

// --- Hard OFF -------------------------------------------------------------------------------------

test('OFF: runTrain stays off with deny-all adapters, any env or flag, and calls nothing', () => {
  const calls = [];
  const deny = name => (...args) => { calls.push(name); throw new Error(`forbidden adapter: ${name}`); };
  const io = Object.fromEntries(['landed', 'git', 'gh', 'provider', 'process', 'network', 'stateRead', 'stateWrite', 'receiptRead', 'receiptWrite', 'check', 'scheduler', 'nowMs', 'run', 'group', 'prepare', 'busy', 'budget', 'waitGuard'].map(n => [n, deny(n)]));
  const saved = { ...process.env };
  try {
    for (const env of [{}, { LA_LANH_MERGE_TRAIN: '1' }, { LA_LANH_MERGE_TRAIN: '1', LA_LANH_CHECK_SOURCE: 'ci' }]) {
      Object.assign(process.env, env);
      assert.equal(train.runTrain().status, 'off');
      assert.equal(train.runTrain({ ...io, env }).status, 'off');
      assert.equal(train.runTrain({ ...io, env, io }).status, 'off');
    }
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
  assert.deepEqual(calls, []);
  assert.equal(train.trainEnabled, false);
});

test('OFF: trainCore with no adapters, or any one missing, is off before any call', () => {
  for (const io of [undefined, null, {}, { git: () => { throw new Error('forbidden'); } }]) {
    const r = train.trainCore(io);
    assert.equal(r.status, 'off');
    assert.match(r.reason, /thiếu adapter/);
  }
  const paths = Object.entries(train.adapterShape).flatMap(([name, fns]) => fns ? fns.map(fn => [name, fn]) : [[name]]);
  assert.equal(paths.length, 4 + 4 + 5 + 7 + 3 + 2);
  for (const [name, fn] of paths) {
    const w = world();
    if (fn) w.io[name] = { ...w.io[name], [fn]: undefined }; else w.io[name] = undefined;
    const r = run(w);
    assert.equal(r.status, 'off', `${name}${fn ? `.${fn}` : ''}`);
    assert.match(r.reason, new RegExp(`${name}${fn ? `\\.${fn}` : ''}`));
    assert.equal(touched(w.calls), 0, `missing ${name}${fn ? `.${fn}` : ''} touched an adapter`);
  }
});

test('OFF: the module source imports nothing and reads no env, argv, clock or global', () => {
  const source = readFileSync(join(here, 'collab-merge-train.mjs'), 'utf8');
  const code = source.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  for (const re of [/^\s*import\b/m, /\bimport\s*\(/, /\brequire\s*\(/, /\bprocess\b/, /\bglobalThis\b/, /\bDate\.now\b/, /\bfetch\s*\(/, /\beval\b/, /\bFunction\s*\(/]) {
    assert.doesNotMatch(code, re);
  }
  assert.match(code, /export function runTrain\(\) \{\n\s+return \{ status: 'off'/);
});

test('OFF: nothing calls the train (no CLI, tick, turn, scheduler or workflow path)', () => {
  const hits = [];
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.git') continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!/\.(m?js|cjs|ts|json|ya?ml|sh|plist)$/.test(name)) continue;
      if (readFileSync(path, 'utf8').includes('collab-merge-train')) hits.push(relative(repo, path));
    }
  };
  for (const dir of ['scripts', '.github', 'ops'].map(d => join(repo, d))) { try { walk(dir); } catch (error) { if (error.code !== 'ENOENT') throw error; } }
  for (const file of ['package.json']) if (readFileSync(join(repo, file), 'utf8').includes('collab-merge-train')) hits.push(file);
  assert.deepEqual(hits.sort(), ['package.json', 'scripts/collab-merge-train.test.mjs']);
  const pkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  const users = Object.entries(pkg.scripts).filter(([, cmd]) => cmd.includes('collab-merge-train')).map(([k, cmd]) => [k, cmd.match(/scripts\/collab-merge-train[^ ]*/g)]);
  assert.deepEqual(users, [['collab:test', ['scripts/collab-merge-train.test.mjs']]]);
});

// --- Algorithm on fakes (ported from the 17 pending cases + the shared-car case) --------------------

test('late owner hold after the check stops the push', () => {
  const w = world({ budgetMs: 28 * 60000, afterCheck: w => { w.said.held = true; w.setClock(w.clock + 10 * 60000); } });
  const r = run(w);
  assert.equal(r.status, 'held');
  assert.equal(w.calls.push.length, 0);
  assert.equal(w.calls.comments.length, 0);
});

test('owner word changed during the check (new drop) stops the push', () => {
  const w = world({ afterCheck: w => { w.said.dropped = [2]; } });
  assert.equal(run(w).status, 'held');
  assert.equal(w.calls.push.length, 0);
});

test('a dropped item keeps the other cars (item drop and persisted drop reach the core the same way)', () => {
  const w = world({ dropped: [1] });
  const r = run(w);
  assert.equal(r.status, 'merged');
  assert.deepEqual(r.merged, [2, 3]);
  assert.equal(w.calls.push.length, 1);
  assert.equal(r.manifest, `2@${head(2)},3@${head(3)}`);
});

test('exact-base lease is always preceded by an ancestry proof; receipts and seals bind the tested commit', () => {
  const w = world();
  const r = run(w);
  assert.equal(r.status, 'merged');
  assert.equal(w.remote, r.sha);
  assert.equal(r.tested, r.sha);
  const i = w.calls.git.findIndex(a => a[0] === 'push');
  assert.deepEqual(w.calls.git[i - 1], ['merge-base', '--is-ancestor', base, r.sha]);
  assert.equal(w.calls.push[0].target, r.tested);
  const manifest = [1, 2, 3].map(n => `${n}@${head(n)}`).join(',');
  assert.deepEqual(w.calls.signed.map(s => [s.kind, s.pr, s.head, s.base, s.result]), [1, 2, 3].map(n => ['train', n, head(n), base, `PASS:${r.sha}:${manifest}`]));
  assert.deepEqual(w.calls.bound.map(b => [b.kind, b.pr, b.id]), [1, 2, 3].map(n => ['train', n, `r${n}`]));
  assert.match(w.calls.comments[0].body, new RegExp(`^Merge train: PASS @ ${head(1)}`));
  assert.match(w.calls.comments[0].body, /cùng #2, #3/);
  assert.deepEqual(w.calls.finish.map(f => [f.n, f.base, f.train]), [1, 2, 3].map(n => [n, base, r.sha]));
  assert.equal(stored(w), null);
  assert.equal(w.calls.logs.length, 1);
});

test('remote tip moved to an included ancestor in the push window: the exact lease refuses', () => {
  const w = world({ advanceAtPush: true });
  const r = run(w);
  assert.equal(r.status, 'stale');
  assert.equal(w.remote, head(1));
  assert.equal(w.published, false);
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.landed, 1);
  assert.equal(stored(w), null);
  assert.equal(w.calls.finish.length, 0);
});

test('ancestry, push or remote-read errors publish nothing unproven', () => {
  for (const cfg of [{ ancestorError: true }, { pushReject: true }]) {
    const w = world(cfg);
    const r = run(w);
    assert.equal(r.status, 'stale', JSON.stringify(cfg));
    assert.equal(w.published, false);
    assert.equal(w.remote, base);
    assert.equal(w.calls.finish.length, 0);
    assert.equal(stored(w), null);
    if (cfg.ancestorError) { assert.equal(w.calls.push.length, 0); assert.equal(w.calls.writes, 0); }
  }
});

test('lost push acknowledgement counts only when landed() proves the tested commit is on integration', () => {
  const w = world({ ackLost: true });
  const r = run(w);
  assert.equal(r.status, 'merged');
  assert.equal(w.remote, r.sha);
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.landed, 1);
  assert.equal(stored(w), null);
});

test('lost acknowledgement while integration already moved to a later commit holding the tested one: finished, not cleared', () => {
  const w = world({ ackLost: true, descendAfterPush: true });
  const r = run(w);
  assert.equal(r.status, 'merged');
  assert.notEqual(w.remote, r.sha);
  assert.deepEqual(w.calls.finish.map(f => f.n), [1, 2, 3]);
  assert.equal(stored(w), null);
});

test('landed() answering neither true nor false after a failed push keeps the intent until a proved answer', () => {
  for (const value of [null, undefined, 'yes']) {
    const cfg = { ackLost: true, landedValue: value }, w = world(cfg);
    const r = run(w);
    assert.equal(r.status, 'refused', String(value));
    assert.equal(stored(w).phase, 'intent');
    assert.equal(w.calls.finish.length, 0);
    cfg.ackLost = false;
    const unknown = run(w);
    assert.equal(unknown.status, 'refused');
    assert.equal(stored(w).phase, 'intent');
    delete cfg.landedValue;
    const again = run(w);
    assert.equal(again.status, 'finalized');
    assert.deepEqual(w.calls.finish.map(f => f.n), [1, 2, 3]);
    assert.equal(w.calls.checks, 1);
    assert.equal(w.calls.push.length, 1);
    assert.equal(stored(w), null);
  }
});

test('push lands, its answer is lost and the remote cannot be read: the intent stays; the retry finishes with no new check or push', () => {
  const cfg = { ackLost: true, remoteReadError: true }, w = world(cfg);
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.equal(w.published, true);
  assert.equal(stored(w).phase, 'intent');
  assert.equal(stored(w).sha, w.remote);
  assert.equal(w.calls.finish.length, 0);
  cfg.ackLost = false;
  const unknown = run(w);
  assert.equal(unknown.status, 'refused');
  assert.equal(stored(w).phase, 'intent');
  assert.equal(w.calls.finish.length, 0);
  cfg.remoteReadError = false;
  const again = run(w);
  assert.equal(again.status, 'finalized');
  assert.deepEqual(w.calls.finish.map(f => f.n), [1, 2, 3]);
  assert.equal(w.calls.checks, 1);
  assert.equal(w.calls.push.length, 1);
  assert.equal(stored(w), null);
});

test('a rejected push with an unreadable remote keeps the intent; the retry clears it only after landing reads false', () => {
  const cfg = { pushReject: true, remoteReadError: true }, w = world(cfg);
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.equal(w.published, false);
  const kept = stored(w);
  assert.equal(kept.phase, 'intent');
  assert.equal(w.calls.finish.length, 0);
  cfg.pushReject = false; cfg.remoteReadError = false;
  const again = run(w);
  assert.equal(w.calls.landed, 2, 'one unproven answer after the reject, one false answer on the retry');
  assert.equal(again.status, 'merged');
  assert.notEqual(again.sha, kept.sha);
  assert.equal(stored(w), null);
});

test('a PR that reads as null during the recheck stops the train before any post or push', () => {
  const w = world({ prNull: [2] });
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.equal(w.calls.comments.length, 0);
  assert.equal(w.calls.push.length, 0);
  assert.equal(w.published, false);
});

test('unreadable PR metadata after the push stays pending; the retry finishes with no new check or push', () => {
  const cfg = { readFailures: [3] }, w = world(cfg);
  const r = run(w);
  assert.equal(r.status, 'finalization-pending');
  assert.deepEqual(r.merged, [1, 2]);
  assert.deepEqual(r.pending, [3]);
  assert.equal(r.movedAfterPush, undefined);
  assert.equal(stored(w).sha, r.sha);
  assert.deepEqual(stored(w).cars.map(c => c.number), [3]);
  cfg.readFailures = [];
  const again = run(w);
  assert.equal(again.status, 'finalized');
  assert.deepEqual(again.merged, [3]);
  assert.equal(w.calls.checks, 1);
  assert.equal(w.calls.push.length, 1);
  assert.equal(stored(w), null);
});

test('finish failure past the deadline keeps the publication and finishes later', () => {
  const cfg = { finishFailure: true, afterPush: w => w.setClock(w.clock + 3600001) }, w = world(cfg);
  const r = run(w);
  assert.equal(r.status, 'finalization-pending');
  assert.deepEqual(r.pending, [1, 2, 3]);
  assert.equal(stored(w).sha, r.sha);
  cfg.finishFailure = false;
  const again = run(w);
  assert.equal(again.status, 'finalized');
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.checks, 1);
});

test('a pending record that is a directory refuses new work before any PR read', () => {
  const w = world({ pendingDir: true });
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.match(r.reason, /EISDIR/);
  assert.equal(w.calls.open, 0);
  assert.equal(w.calls.push.length, 0);
});

test('malformed pending JSON refuses instead of starting a new train', () => {
  const w = world();
  w.store.set('train-pending', '{not JSON');
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.equal(w.calls.open, 0);
  assert.equal(w.calls.push.length, 0);
});

test('intent write failure refuses before publication', () => {
  const w = world({ writeFailure: () => true });
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.equal(w.calls.push.length, 0);
  assert.equal(w.remote, base);
});

test('save failure after the push keeps the intent; the retry never checks or pushes again', () => {
  const cfg = { writeFailure: (v, w) => w.published }, w = world(cfg);
  const r = run(w);
  assert.equal(r.status, 'unrecorded-publication');
  const kept = stored(w);
  assert.equal(kept.phase, 'intent');
  assert.equal(kept.sha, w.remote);
  assert.equal(kept.base, base);
  assert.deepEqual(kept.cars.map(c => c.number), [1, 2, 3]);
  assert.equal(r.sha, kept.sha);
  assert.equal(r.manifest, kept.manifest);
  cfg.writeFailure = null;
  w.prs.length = 0;
  const retry = run(w);
  assert.equal(retry.status, 'finalization-pending');
  assert.deepEqual(retry.pending, [1, 2, 3]);
  assert.equal(w.calls.checks, 1);
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.landed, 1);
  assert.equal(w.calls.open, 1);
});

test('an unreadable (EACCES) or badly shaped pending record is never "no pending work"', () => {
  const cfg = {}, w = world(cfg);
  w.store.set('train-pending', JSON.stringify({ sha: 'a'.repeat(40), base, cars: [{ number: 1, head: head(1) }] }));
  cfg.readFailure = true;
  const r = run(w);
  assert.equal(r.status, 'refused');
  assert.equal(w.calls.open, 0);
  assert.match(train.readPending(w.io.state).error, /EACCES/);
  cfg.readFailure = false;
  w.store.set('train-pending', JSON.stringify({ sha: 'invalid', base, cars: [] }));
  assert.equal(train.readPending(w.io.state).error, 'sai dạng');
  w.store.set('train-pending', 'null');
  assert.deepEqual(train.readPending(w.io.state), { record: null });
});

test('finalize save failure is explicit and keeps the whole prior record; recovery completes', () => {
  const cfg = { readFailures: [3] }, w = world(cfg);
  assert.equal(run(w).status, 'finalization-pending');
  const record = stored(w);
  cfg.writeFailure = () => true;
  const r = train.finalizeTrain(record, { gh: w.io.gh, state: w.io.state });
  assert.equal(r.status, 'unrecorded-publication');
  assert.deepEqual(r.pending, [3]);
  assert.deepEqual(r.cars, record.cars);
  assert.equal(r.sha, record.sha);
  assert.deepEqual(stored(w), record);
  cfg.writeFailure = null;
  cfg.readFailures = [];
  const retry = run(w);
  assert.equal(retry.status, 'finalized');
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.checks, 1);
  assert.deepEqual(train.readPending(w.io.state), { record: null });
});

test('atomic save failing after the push (rename) keeps the intent; normal recovery completes', () => {
  const cfg = { writeFailure: (v, w) => w.published && v?.phase === 'pushed' }, w = world(cfg);
  const first = run(w);
  assert.equal(first.status, 'unrecorded-publication');
  assert.equal(stored(w).phase, 'intent');
  assert.equal(stored(w).sha, w.remote);
  cfg.writeFailure = null;
  const retry = run(w);
  assert.equal(retry.status, 'finalized');
  assert.deepEqual(retry.merged, [1, 2, 3]);
  assert.deepEqual(train.readPending(w.io.state), { record: null });
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.checks, 1);
  assert.equal(w.calls.landed, 1);
});

test('an intent whose landing cannot be checked refuses and never starts another train', () => {
  const cfg = { writeFailure: (v, w) => w.published }, w = world(cfg);
  assert.equal(run(w).status, 'unrecorded-publication');
  cfg.writeFailure = null;
  cfg.landedError = true;
  const before = w.calls.open;
  const retry = run(w);
  assert.equal(retry.status, 'refused');
  assert.equal(w.calls.open, before);
  assert.equal(w.calls.push.length, 1);
  assert.equal(w.calls.checks, 1);
  assert.equal(train.readPending(w.io.state).record.phase, 'intent');
});

test('an intent that never landed is cleared and a new train may run', () => {
  const w = world();
  w.store.set('train-pending', JSON.stringify({ phase: 'intent', sha: 'b'.repeat(40), base, manifest: '', cars: [{ number: 1, head: head(1) }] }));
  const r = run(w);
  assert.equal(r.status, 'merged');
  assert.equal(w.calls.landed, 1);
});

// A pending record is only ever written as 'intent' (before the push) or 'pushed' (after it). Any other
// phase, or none, says nothing about whether the push landed: refuse, keep the record, call nothing.
const oddPhases = [['missing', undefined], ['null', null], ['unknown', 'corrupt'], ['near miss', 'pushed '], ['wrong type', 1]];
for (const [label, phase] of oddPhases) {
  test(`a pending record with a ${label} phase refuses before landing, finishing or a new train`, () => {
    const w = world();
    const record = { sha: 'b'.repeat(40), base, manifest: '', cars: [{ number: 1, head: head(1) }, { number: 2, head: head(2) }] };
    if (phase !== undefined) record.phase = phase;
    const text = JSON.stringify(record);
    w.store.set('train-pending', text);
    for (const opts of [{ dryRun: true }, {}]) {
      const r = train.trainCore(w.io, opts);
      assert.equal(r.status, 'refused', JSON.stringify(r));
      assert.match(r.reason, /bản ghi tàu dở/);
    }
    assert.match(train.readPending(w.io.state).error, /giai đoạn lạ/);
    assert.equal(w.calls.landed, 0);
    assert.equal(w.calls.finish.length, 0);
    assert.equal(w.calls.open, 0);
    assert.equal(w.calls.owner, 0);
    assert.equal(w.calls.checks, 0);
    assert.equal(w.calls.push.length, 0);
    assert.equal(w.calls.git.length, 0);
    assert.equal(w.calls.writes, 0);
    assert.equal(w.store.get('train-pending'), text, 'the record is kept for a person to check');
  });
}

test('finalizeTrain itself refuses a record that is not intent/pushed and finishes no PR', () => {
  const w = world();
  for (const phase of [undefined, 'corrupt', 'done']) {
    const r = train.finalizeTrain({ phase, sha: 'b'.repeat(40), base, manifest: '', cars: [{ number: 1, head: head(1) }] }, { gh: w.io.gh, state: w.io.state });
    assert.equal(r.status, 'refused');
  }
  assert.equal(w.calls.finish.length, 0);
  assert.equal(w.calls.writes, 0);
  assert.deepEqual(train.pendingPhases, ['intent', 'pushed']);
});

test('control: valid pending phases still recover (pushed finishes without a landing check; landed intent finishes)', () => {
  const w = world();
  w.store.set('train-pending', JSON.stringify({ phase: 'pushed', sha: 'b'.repeat(40), base, manifest: '', cars: [{ number: 1, head: head(1) }, { number: 2, head: head(2) }] }));
  const pushed = run(w);
  assert.equal(pushed.status, 'finalized');
  assert.deepEqual(pushed.merged, [1, 2]);
  assert.equal(w.calls.landed, 0);
  assert.deepEqual(w.calls.finish.map(f => f.n), [1, 2]);
  assert.deepEqual(train.readPending(w.io.state), { record: null });
  assert.equal(w.calls.push.length + w.calls.checks + w.calls.open, 0);

  const cfg = { writeFailure: (v, x) => x.published && v?.phase === 'pushed' }, v = world(cfg);
  assert.equal(run(v).status, 'unrecorded-publication');
  assert.equal(stored(v).phase, 'intent');
  cfg.writeFailure = null;
  const intent = run(v);
  assert.equal(intent.status, 'finalized');
  assert.deepEqual(intent.merged, [1, 2, 3]);
  assert.equal(v.calls.landed, 1);
  assert.equal(v.calls.push.length, 1);
  assert.equal(v.calls.checks, 1);
  assert.deepEqual(train.readPending(v.io.state), { record: null });
});

test('shared patterns keep at most one shared car per train', () => {
  const w = world();
  w.prs[0].files = [{ path: 'package.json' }];
  w.prs[1].files = [{ path: 'packages/contracts/example.json' }];
  w.prs[2].files = [{ path: 'docs/reviews/independent.md' }];
  assert.equal(train.isShared('package.json'), true);
  assert.equal(train.isShared('packages/contracts/example.json'), true);
  assert.equal(train.isShared('docs/reviews/independent.md'), false);
  assert.equal(train.isShared('scripts/collab-carry.mjs'), false);
  assert.deepEqual(train.trainCars(w.prs, w.io.gate).map(p => p.number), [1, 3]);
});

// --- Red path, bounds and refusals ----------------------------------------------------------------

test('a red car is found by bisection, gets a check FAIL, and the green prefix ships', () => {
  const w = world({ breaks: 3 });
  const r = run(w);
  assert.equal(r.status, 'merged');
  assert.equal(r.culprit, 3);
  assert.deepEqual(r.merged, [1, 2]);
  const fail = w.calls.signed.find(s => s.kind === 'check');
  assert.deepEqual([fail.pr, fail.head, fail.base, fail.result], [3, head(3), base, 'FAIL']);
  assert.ok(w.calls.comments.some(c => c.n === 3 && /^Author check: FAIL/.test(c.body) && /sau #1, #2/.test(c.body)));
  assert.equal(w.calls.push.length, 1);
});

test('a red bare tip blames nobody and ships nothing; a dirty tree after the check counts as red', () => {
  for (const cfg of [{ failAll: true }, { dirty: true }]) {
    const w = world(cfg);
    const r = run(w);
    assert.equal(r.status, 'inconclusive', JSON.stringify(cfg));
    assert.equal(w.calls.signed.length, 0);
    assert.equal(w.calls.comments.length, 0);
    assert.equal(w.calls.push.length, 0);
  }
});

test('refusals before any check: reservation, unreadable owner words, held, fewer than two cars, no budget', () => {
  for (const [cfg, status] of [[{ reserved: true }, 'refused'], [{ ownerError: true }, 'refused'], [{ blocked: [1, 2] }, 'idle'], [{ budgetMs: 0 }, 'refused']]) {
    const w = world(cfg);
    assert.equal(run(w).status, status, JSON.stringify(cfg));
    assert.equal(w.calls.checks, 0);
    assert.equal(w.calls.push.length, 0);
  }
  const w = world();
  w.said.held = true;
  assert.equal(run(w).status, 'held');
  assert.equal(w.calls.git.length, 0);
});

test('dry run reads but never checks, writes or pushes', () => {
  const w = world();
  assert.deepEqual(train.trainCore(w.io, { dryRun: true }), { status: 'would-run', tip: base, cars: [1, 2, 3] });
  assert.equal(w.calls.git.length + w.calls.checks + w.calls.writes + w.calls.push.length, 0);
});

test('out of time while testing: nobody is blamed and nothing ships', () => {
  const w = world({ budgetMs: 60000, afterCheck: w => w.setClock(w.clock + 120000) });
  const r = run(w);
  assert.equal(r.status, 'unfinished');
  assert.equal(w.calls.push.length, 0);
  assert.equal(w.calls.signed.length, 0);
});
