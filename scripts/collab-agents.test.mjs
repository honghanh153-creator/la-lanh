// Three-agent dispatch 28.11.2026, parts A and B: availability, one coordinator lease, sole agent.
import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { acquireLease, stopProof, agentOrder, agentStatus, availableAgents, callOutput, cancelCall, coordinatorFor, decideLease, leaseMs, limitOf, markAvailable, markLimited, mayApprove, mayCall, nextAgentState, noteCallResult, noteProbe, parseResetAt, probeEveryMs, processHost, readAgents, readMachineId, recordStop, releaseLease, reserveCall, reviewPlan, partitionFixes, antiHostBlocked, tickJobId, tickLease, updateAgents, waitIndependent } from './collab-agents.mjs';
import { readJson, writeJson } from './collab-trust.mjs';
import { applyOnce } from './collab-writer.mjs';

const T0 = Date.UTC(2026, 10, 28, 3, 0);
const subsets = [['claude'], ['codex'], ['anti'], ['claude', 'codex'], ['claude', 'anti'], ['codex', 'anti'], ['claude', 'codex', 'anti']];
const stateFor = set => Object.fromEntries(agentOrder.map(a => [a, set.includes(a) ? { status: 'available' } : { status: 'limited', untilMs: T0 + 3600000 }]));
const dir = () => mkdtempSync(join(tmpdir(), 'agents-'));

test('agents: the Codex message gives the reset time, read as Vietnam time', () => {
  const text = 'ERROR: You’ve hit your usage limit. Visit https://chatgpt.com/settings/usage to purchase more credits or try again at Dec 4th, 2026 7:35 AM.';
  assert.equal(new Date(parseResetAt(text)).toISOString(), '2026-12-04T00:35:00.000Z');
  assert.equal(new Date(parseResetAt('try again at Nov 30th, 2026 11:05 PM')).toISOString(), '2026-11-30T16:05:00.000Z');
  assert.equal(parseResetAt('rate limit, no time given'), null);
});

test('agents: all 7 combinations: coordinator order, who approves, a sole agent never approves', () => {
  for (const set of subsets) {
    const state = stateFor(set);
    const available = availableAgents(state, T0);
    assert.deepEqual(available, set, `available ${set}`);
    assert.equal(coordinatorFor(available), agentOrder.find(a => set.includes(a)), `coordinator for ${set}`);
    for (const author of ['claude', 'codex']) {
      const plan = reviewPlan({ author, available });
      const expected = set.includes('codex') && author !== 'codex';
      assert.equal(plan.status, expected ? 'review' : 'wait', `${author} PR with ${set}`);
      if (expected) assert.equal(plan.approver, 'codex');
      else assert.equal(plan.reason, waitIndependent);
      if (set.length === 1) {
        assert.equal(plan.soleAgent ?? set[0], set[0]);
        assert.ok(plan.status === 'wait' || plan.approver !== author, 'a sole agent never approves its own work');
      }
    }
    assert.equal(reviewPlan({ author: 'anti', available }).status, set.includes('codex') ? 'review' : 'wait');
  }
  assert.equal(mayApprove('codex', 'codex'), false);
  assert.equal(mayApprove('anti', 'claude'), false, 'Anti is review-only (part F)');
  assert.equal(mayApprove('claude', 'codex'), false, 'R1: Codex approves');
  assert.deepEqual(reviewPlan({ author: 'claude', available: ['claude'] }).mayWork, ['claude'], 'alone, Claude may still do, test and push');
  assert.deepEqual(reviewPlan({ author: 'claude', available: ['anti'] }).mayWork, [], 'Anti alone writes nothing');
});

test('agents: no probe before the reset; one probe after it; a new limit sets a new reset', () => {
  const until = T0 + 6 * 24 * 3600000;
  let s = markLimited({}, 'codex', { reason: 'try again at Dec 4th, 2026 7:35 AM', nowMs: T0 });
  assert.equal(s.codex.untilMs, parseResetAt('try again at Dec 4th, 2026 7:35 AM'));
  for (const t of [T0, T0 + 600000, T0 + 24 * 3600000, s.codex.untilMs - 1]) assert.equal(mayCall(s, 'codex', t), false, 'no call before the reset');
  const after = s.codex.untilMs + 1;
  assert.equal(agentStatus(s, 'codex', after), 'probe');
  s = noteProbe(s, 'codex', after);
  assert.equal(agentStatus(s, 'codex', after + 600000), 'limited', 'one probe, then wait probeEveryMs');
  assert.equal(agentStatus(s, 'codex', after + probeEveryMs), 'probe');
  s = markLimited(s, 'codex', { reason: 'usage limit', nowMs: after });
  assert.equal(s.codex.untilMs, after + probeEveryMs, 'no readable reset: wait one probe interval');
  s = markAvailable(s, 'codex', after + 2 * probeEveryMs);
  assert.equal(agentStatus(s, 'codex', after + 2 * probeEveryMs), 'available', 'an agent comes back after its limit');
  assert.equal(agentStatus({ codex: { status: 'limited', untilMs: until } }, 'codex', T0), 'limited');
  assert.equal(agentStatus({ anti: { status: 'off' } }, 'anti', T0), 'off');
});

test('agents: the host file keeps the limit across processes', () => {
  const path = join(dir(), 'agents.json');
  updateAgents(s => markLimited(s, 'codex', { reason: 'try again at Dec 4th, 2026 7:35 AM', nowMs: T0 }), { path });
  assert.equal(mayCall(readAgents({ path }), 'codex', T0 + 3600000), false);
});

test('lease: first available agent takes it; others wait; renew keeps the epoch', () => {
  const all = ['claude', 'codex', 'anti'];
  const a = decideLease({ lease: null, me: 'claude', jobId: 'j1', pid: 11, host: 'h', available: all, nowMs: T0, alive: () => true });
  assert.equal(a.action, 'acquire');
  assert.equal(a.lease.epoch, 1);
  assert.equal(decideLease({ lease: a.lease, me: 'codex', jobId: 'j2', pid: 12, host: 'h', available: all, nowMs: T0, alive: () => true }).action, 'wait');
  const r = decideLease({ lease: a.lease, me: 'claude', jobId: 'j1', pid: 11, host: 'h', available: all, nowMs: T0 + 60000, alive: () => true });
  assert.equal(r.action, 'renew');
  assert.equal(r.lease.epoch, 1);
  assert.equal(r.lease.expiresAtMs, T0 + 60000 + leaseMs);
});

test('lease: handover only with proof the old job stopped; expired without proof raises an alert', () => {
  const lease = decideLease({ lease: null, me: 'claude', jobId: 'j1', pid: 11, host: 'h', available: ['claude', 'codex'], nowMs: T0, alive: () => true }).lease;
  const later = T0 + 2 * leaseMs;
  const noProof = decideLease({ lease, me: 'codex', jobId: 'j2', pid: 12, host: 'h', available: ['codex'], nowMs: later, alive: () => true });
  assert.equal(noProof.action, 'wait');
  assert.match(noProof.alert, /chưa có bằng chứng/);
  assert.equal(noProof.lease, null, 'nothing is written');
  for (const [proof, old] of [['pid-gone', lease], ['released', { ...lease, released: true }], ['stop-record', { ...lease, stops: ['j1'] }]]) {
    const t = decideLease({ lease: old, me: 'codex', jobId: 'j2', pid: 12, host: 'h', available: ['codex'], nowMs: later, alive: () => proof !== 'pid-gone' });
    assert.equal(t.action, 'takeover', proof);
    assert.equal(t.reason, proof);
    assert.equal(t.lease.epoch, 2, 'every acquire raises the epoch');
  }
  const otherHost = decideLease({ lease, me: 'codex', jobId: 'j2', pid: 12, host: 'other', machine: 'another-machine', available: ['codex'], nowMs: later, alive: () => false });
  assert.equal(otherHost.action, 'wait', 'a PID on another host proves nothing');
});

test('lease: a higher agent back after its limit asks; the holder hands back at its next renew', () => {
  const held = decideLease({ lease: null, me: 'codex', jobId: 'c1', pid: 21, host: 'h', available: ['codex', 'anti'], nowMs: T0, alive: () => true }).lease;
  const ask = decideLease({ lease: held, me: 'claude', jobId: 'k1', pid: 22, host: 'h', available: agentOrder, nowMs: T0 + 1000, alive: () => true });
  assert.equal(ask.action, 'wait');
  assert.equal(ask.lease.handback, 'claude');
  const back = decideLease({ lease: ask.lease, me: 'codex', jobId: 'c1', pid: 21, host: 'h', available: agentOrder, nowMs: T0 + 2000, alive: () => true });
  assert.equal(back.action, 'release');
  const take = decideLease({ lease: back.lease, me: 'claude', jobId: 'k1', pid: 22, host: 'h', available: agentOrder, nowMs: T0 + 3000, alive: () => true });
  assert.equal(take.action, 'takeover');
  assert.equal(take.lease.epoch, 2);
});

test('lease: the file round trip (acquire, release, stop record) on the host', () => {
  const path = join(dir(), 'lease.json');
  assert.equal(acquireLease({ me: 'claude', jobId: 'j1', available: ['claude'], path, nowMs: T0 }).action, 'acquire');
  assert.equal(acquireLease({ me: 'claude', jobId: 'j1', available: ['claude'], path, nowMs: T0 + 1 }).action, 'renew');
  assert.equal(releaseLease({ me: 'codex', jobId: 'j1', epoch: 1, path }), false, 'only the holder releases');
  assert.equal(acquireLease({ me: 'codex', jobId: 'j2', available: ['codex'], path, nowMs: T0 + 2 * leaseMs }).action, 'wait', 'this process is alive: no proof');
  assert.equal(recordStop({ jobId: 'j1', epoch: 2, path }), false, 'a stop record names the epoch it saw');
  assert.ok(recordStop({ jobId: 'j1', epoch: 1, path }));
  const t = acquireLease({ me: 'codex', jobId: 'j2', available: ['codex'], path, nowMs: T0 + 2 * leaseMs });
  assert.equal(t.action, 'takeover');
  assert.equal(readJson(path).holder, 'codex');
  assert.equal(releaseLease({ me: 'codex', jobId: 'j2', path }), false, 'a release without the epoch is refused');
  assert.ok(releaseLease({ me: 'codex', jobId: 'j2', epoch: 2, path }));
  assert.equal(readJson(path).released, true);
});

test('tick lease (#948 b, #949 r5): the next round takes over with a new epoch after the old round ended; a new coordinator too', () => {
  const path = join(dir(), 'lease.json');
  const live = new Set([101]);
  const alive = pid => live.has(pid);
  const round = (pid, available, nowMs) => tickLease({ available, nowMs, path, alive, host: 'h', pid });
  const first = round(101, ['claude', 'codex'], T0);
  assert.equal(first.action, 'acquire');
  assert.equal(first.lease.jobId, tickJobId('h'));
  live.delete(101); live.add(102);
  const second = round(102, ['claude', 'codex'], T0 + 600000);
  assert.equal(second.action, 'takeover', 'the same job in a new process is a new owner, not a renew');
  assert.equal(second.reason, 'pid-gone');
  assert.equal(readJson(path).pid, 102, 'the lease records the running round');
  assert.equal(readJson(path).epoch, 2, 'a new process gets a new epoch');
  // Claude is limited while round 102 is still running: Codex waits (no proof yet).
  assert.equal(round(103, ['codex'], T0 + 700000).action, 'wait');
  live.delete(102);
  const handover = round(103, ['codex'], T0 + 1200000);
  assert.equal(handover.action, 'takeover');
  assert.equal(handover.reason, 'pid-gone');
  assert.equal(readJson(path).holder, 'codex');
  assert.equal(readJson(path).epoch, 3);
  assert.equal(round(104, [], T0 + 1300000).action, 'wait', 'no agent available: nobody coordinates');
});

// #949 r5 (Codex R1 P1, 30.11): renew matched only holder and jobId, then wrote the new PID over
// the old one. Two live tick processes (a tick lock reclaimed after 90 minutes) kept epoch 1 and
// both passed the writer fence; the old one could also release the new lease.
test('lease identity (#949 r5): same process renews; another live process waits; a dead one is replaced with a new epoch; the old context cannot release or write', () => {
  const path = join(dir(), 'lease.json');
  const writes = join(dir(), 'day.json');
  const live = new Set([101, 102]);
  const alive = pid => live.has(pid);
  const ask = (pid, token, nowMs) => tickLease({ available: ['claude', 'codex'], nowMs, path, alive, host: 'h', pid, token });
  const first = ask(101, 'tok-a', T0);
  assert.equal(first.action, 'acquire');
  assert.equal(first.lease.epoch, 1);
  // Control 1: the same process renews and keeps its epoch.
  const again = ask(101, 'tok-a', T0 + 60000);
  assert.equal(again.action, 'renew');
  assert.equal(readJson(path).epoch, 1);
  // Control 2: a different live process with the same holder and job waits; nothing is written.
  const overlap = ask(102, 'tok-b', T0 + 120000);
  assert.equal(overlap.action, 'wait');
  assert.match(overlap.reason, /vẫn đang chạy/);
  assert.deepEqual({ pid: readJson(path).pid, epoch: readJson(path).epoch }, { pid: 101, epoch: 1 });
  // A reused PID with another token is another process too.
  assert.equal(ask(101, 'tok-c', T0 + 130000).action, 'wait');
  // Control 3: once the old process is gone, the next one takes over with a new epoch.
  live.delete(101);
  const next = ask(102, 'tok-b', T0 + 180000);
  assert.deepEqual({ action: next.action, reason: next.reason, epoch: next.lease.epoch }, { action: 'takeover', reason: 'pid-gone', epoch: 2 });
  // Control 4: the old context's release, stop record and fenced write are refused.
  const old = { me: 'claude', jobId: tickJobId('h'), path, pid: 101, host: 'h', token: 'tok-a' };
  assert.equal(releaseLease({ ...old, epoch: 1 }), false, 'old epoch');
  assert.equal(releaseLease({ ...old, epoch: 2 }), false, 'new epoch, old process');
  assert.equal(recordStop({ jobId: tickJobId('h'), epoch: 1, path }), false);
  const writerLock = join(dir(), 'writer.lock');
  assert.equal(applyOnce(writes, 'old-round', d => ({ ...d, n: 1 }), { epoch: 1, lease: path, lock: writerLock }).status, 'fenced');
  assert.equal(applyOnce(writes, 'new-round', d => ({ ...d, n: 2 }), { epoch: 2, lease: path, lock: writerLock }).status, 'applied');
  assert.equal(readJson(writes).n, 2);
  assert.equal(readJson(path).released, false);
  assert.ok(releaseLease({ me: 'claude', jobId: tickJobId('h'), path, pid: 102, host: 'h', token: 'tok-b', epoch: 2 }), 'the holder releases its own epoch');
});

test('agents r2 (A1): only a usable answer brings an agent back; a failed probe keeps its backoff; off stays off', () => {
  const after = T0 + 2 * 3600000;
  let s = noteProbe(markLimited({}, 'codex', { reason: 'usage limit', nowMs: T0 }), 'codex', after);
  for (const failure of [{}, { reason: 'network error' }, { reason: 'ETIMEDOUT' }, { ok: false }]) {
    const next = nextAgentState(s, 'codex', { ...failure, nowMs: after + 1000 });
    assert.deepEqual(next, s, 'a failure that is not a limit leaves the state');
    assert.equal(agentStatus(next, 'codex', after + 600000), 'limited', 'the probe hour still holds');
  }
  // #949 r6: the success is the probe's own (same gen and probe id as its reservation).
  const owned = { ok: true, gen: s.codex.gen, reservation: { agent: 'codex', id: 'p-1', atMs: after } };
  const probed = { ...s, codex: { ...s.codex, probeId: 'p-1' } };
  assert.equal(agentStatus(nextAgentState(probed, 'codex', { ok: true, slot: owned, nowMs: after + 1000 }), 'codex', after + 1000), 'available');
  assert.equal(agentStatus(nextAgentState(probed, 'codex', { ok: true, nowMs: after + 1000 }), 'codex', after + 1000), 'limited', 'a success with no slot owns nothing');
  const off = { anti: { status: 'off' } };
  assert.deepEqual(nextAgentState(off, 'anti', { ok: true, slot: { ok: true, gen: 0, reservation: null }, nowMs: T0 }), off, 'an agent switched off is never re-enabled');
  // Through the host file, as the callers write it: reserve the probe, fail, then a later probe recovers.
  const path = join(dir(), 'agents.json');
  updateAgents(() => markLimited({}, 'codex', { reason: 'usage limit', nowMs: T0 }), { path });
  const first = reserveCall('codex', { path, nowMs: after });
  assert.ok(first.reservation, 'the reset probe is reserved');
  noteCallResult('codex', { reason: 'connect ECONNREFUSED', slot: first, path, nowMs: after + 1000 });
  assert.equal(agentStatus(readAgents({ path }), 'codex', after + 600000), 'limited', 'a failed probe keeps its hour');
  const second = reserveCall('codex', { path, nowMs: after + probeEveryMs + 1 });
  assert.ok(second.reservation);
  noteCallResult('codex', { ok: true, slot: second, path, nowMs: after + probeEveryMs + 2000 });
  assert.equal(agentStatus(readAgents({ path }), 'codex', after + probeEveryMs + 2000), 'available');
});

test('agents r2 (A2): a fresh short reset is not held by the previous probe hour', () => {
  let s = markLimited({}, 'codex', { reason: 'usage limit', nowMs: T0 });
  s = noteProbe(s, 'codex', T0 + probeEveryMs + 1);
  const t = T0 + probeEveryMs + 2;
  s = markLimited(s, 'codex', { reason: 'limit', untilMs: t + 5 * 60000, nowMs: t });
  assert.equal(s.codex.probedAtMs, null, 'a new limit generation');
  assert.equal(agentStatus(s, 'codex', t + 5 * 60000 - 1), 'limited');
  assert.equal(agentStatus(s, 'codex', t + 5 * 60000 + 1), 'probe', 'one probe right after the new 5-minute reset');
});

test('agents r2 (N2): the reset is read from stderr even when the message says nothing', () => {
  const error = Object.assign(new Error('Command failed'), { stdout: '', stderr: 'ERROR: usage limit; try again at Dec 4th, 2026 7:35 AM' });
  const isLimit = text => /usage limit/i.test(text);
  assert.match(callOutput(error), /Dec 4th/);
  const seen = limitOf(error, isLimit);
  assert.equal(seen.limited, true);
  assert.equal(new Date(seen.untilMs).toISOString(), '2026-12-04T00:35:00.000Z');
  assert.equal(seen.reason, 'Command failed', 'the stored reason stays short');
  const path = join(dir(), 'agents.json');
  noteCallResult('codex', { ...seen, path, nowMs: T0 });
  assert.equal(readAgents({ path }).codex.until, '2026-12-04T00:35:00.000Z', 'not one hour from now');
  assert.deepEqual(limitOf(new Error('boom'), isLimit).limited, false);
});

test('lease r2 (A3): an expired lower holder asked to hand back still raises the alert; nobody takes over', () => {
  const held = decideLease({ lease: null, me: 'codex', jobId: 'c1', pid: 21, host: 'h', available: ['codex', 'anti'], nowMs: T0, alive: () => true }).lease;
  const late = T0 + leaseMs + 60000;
  const ask = decideLease({ lease: held, me: 'claude', jobId: 'k1', pid: 22, host: 'h', available: agentOrder, nowMs: late, alive: () => true });
  assert.equal(ask.action, 'wait');
  assert.equal(ask.lease.handback, 'claude', 'the handback request is kept');
  assert.match(ask.alert, /đã hết hạn nhưng chưa có bằng chứng/);
  const again = decideLease({ lease: ask.lease, me: 'claude', jobId: 'k1', pid: 22, host: 'h', available: agentOrder, nowMs: late + 600000, alive: () => true });
  assert.equal(again.action, 'wait');
  assert.equal(again.lease, null);
  assert.match(again.alert, /đã hết hạn/, 'every round while it stays expired');
  const fresh = decideLease({ lease: held, me: 'claude', jobId: 'k1', pid: 22, host: 'h', available: agentOrder, nowMs: T0 + 1000, alive: () => true });
  assert.equal(fresh.alert, undefined, 'no alert before the lease expires');
});

// #949 r4: a reset probe is an owned reservation. Giving it back touches only this caller's probe.
test('cancelCall gives back only its own probe; an available agent reserves nothing', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'agents-')), 'agents.json');
  const t = Date.parse('2026-11-29T08:00:00Z');
  writeJson(path, { codex: { status: 'limited', untilMs: t - 1000, probedAtMs: null } });
  const mine = reserveCall('codex', { path, nowMs: t });
  assert.equal(mine.ok, true);
  assert.equal(reserveCall('codex', { path, nowMs: t + 1 }).ok, false, 'one probe at a time');
  assert.deepEqual(cancelCall(mine, { path }), { cancelled: true });
  assert.equal(agentStatus(readJson(path, {}), 'codex', t + 2), 'probe');
  assert.equal(readJson(path, {}).codex.probeId, undefined);
  // Another caller now holds the probe; the old reservation cannot clear it.
  const other = reserveCall('codex', { path, nowMs: t + 3 });
  assert.equal(other.ok, true);
  assert.equal(cancelCall(mine, { path }).cancelled, false);
  assert.equal(readJson(path, {}).codex.probedAtMs, t + 3);
  // A newer limit is not undone by a stale reservation.
  writeJson(path, markLimited(readJson(path, {}), 'codex', { nowMs: t + 4 }));
  assert.equal(cancelCall(other, { path }).cancelled, false);
  assert.equal(readJson(path, {}).codex.probedAtMs, null);
  assert.equal(readJson(path, {}).codex.untilMs, t + 4 + probeEveryMs);
  // An available agent: no reservation, nothing to give back.
  writeJson(path, { codex: { status: 'available' } });
  const free = reserveCall('codex', { path, nowMs: t });
  assert.deepEqual([free.ok, free.reservation], [true, null]);
  assert.equal(cancelCall(free, { path }).cancelled, false);
});

// #949 r6 (result generation): a result belongs to the state its call was reserved under.
test('agents r6: a late success never clears a newer limit, its reset or its probe; both orders; probe recovery', () => {
  const path = join(dir(), 'agents.json');
  const reset = T0 + 5 * 3600000;
  // Two calls reserved while Codex is available: A (slow) and B (fast).
  const a = reserveCall('codex', { path, nowMs: T0 });
  const b = reserveCall('codex', { path, nowMs: T0 + 1 });
  assert.ok(a.ok && b.ok && a.gen === b.gen);
  // Order 1: B hits the limit, then A's older success arrives.
  noteCallResult('codex', { limited: true, reason: 'usage limit', untilMs: reset, slot: b, path, nowMs: T0 + 1000 });
  noteCallResult('codex', { ok: true, slot: a, path, nowMs: T0 + 2000 });
  let s = readAgents({ path }).codex;
  assert.equal(s.status, 'limited', 'the newer limit stays');
  assert.equal(s.untilMs, reset, 'its reset time stays');
  assert.equal(reserveCall('codex', { path, nowMs: reset - 1 }).status, 'limited', 'no model call before the reset');
  // Order 2: a newer limit lands after the older success: the limit stands as well.
  const path2 = join(dir(), 'agents.json');
  const c = reserveCall('codex', { path: path2, nowMs: T0 });
  const d = reserveCall('codex', { path: path2, nowMs: T0 + 1 });
  noteCallResult('codex', { ok: true, slot: c, path: path2, nowMs: T0 + 1000 });
  noteCallResult('codex', { limited: true, reason: 'usage limit', untilMs: reset, slot: d, path: path2, nowMs: T0 + 2000 });
  assert.equal(readAgents({ path: path2 }).codex.status, 'limited');
  assert.equal(readAgents({ path: path2 }).codex.untilMs, reset);
  // After the reset one probe is reserved. A stale success (from A) and a stale limit cannot take it.
  const probe = reserveCall('codex', { path, nowMs: reset + 1 });
  assert.ok(probe.reservation, 'one probe after the reset');
  assert.equal(reserveCall('codex', { path, nowMs: reset + 2 }).status, 'limited', 'one probe at a time');
  noteCallResult('codex', { ok: true, slot: a, path, nowMs: reset + 3 });
  noteCallResult('codex', { limited: true, reason: 'usage limit', untilMs: reset + 9e6, slot: b, path, nowMs: reset + 4 });
  s = readAgents({ path }).codex;
  assert.equal(s.status, 'limited');
  assert.equal(s.untilMs, reset, 'a stale limit does not move the reset');
  assert.equal(s.probeId, probe.reservation.id, 'the probe is still the probe caller\'s');
  // The probe's own success brings Codex back.
  noteCallResult('codex', { ok: true, slot: probe, path, nowMs: reset + 5000 });
  assert.equal(agentStatus(readAgents({ path }), 'codex', reset + 5000), 'available', 'normal probe recovery');
  assert.ok(reserveCall('codex', { path, nowMs: reset + 6000 }).ok);
});

// #949 r6 (Codex auto-3): the lease and agents-state locks are taken over only from a dead owner.
// A live holder paused past any age keeps its lock: nobody else publishes an epoch or overwrites
// availability under it. The holder here is this live process; the lock file is aged two hours.
test('agents r6: a paused live owner of the lease or agents lock is never taken over by age', async () => {
  const { acquireLock } = await import('./collab-lock.mjs');
  const { utimesSync, readFileSync: read } = await import('node:fs');
  const old = new Date(Date.now() - 2 * 3600000);
  const base = dir();
  const lease = join(base, 'lease.json');
  const agents = join(base, 'agents.json');
  writeJson(agents, { codex: { status: 'limited', untilMs: T0 - 1000, probedAtMs: null } });
  const holdLease = acquireLock(`${lease}.lock`, { staleMs: Infinity });
  const holdAgents = acquireLock(`${agents}.lock`, { staleMs: Infinity });
  assert.ok(holdLease && holdAgents);
  utimesSync(`${lease}.lock`, old, old);
  utimesSync(`${agents}.lock`, old, old);
  const fast = { lockWaitMs: 50 };
  const second = acquireLease({ me: 'claude', jobId: 'k2', available: agentOrder, path: lease, nowMs: T0, pid: 99, host: 'h', token: 't2', ...fast });
  assert.equal(second.action, 'wait');
  assert.equal(readJson(lease, null), null, 'no epoch published while the live owner holds the lock');
  assert.equal(releaseLease({ me: 'claude', jobId: 'k2', epoch: 1, path: lease, ...fast }), false);
  assert.equal(recordStop({ jobId: 'k2', epoch: 1, path: lease, ...fast }), false);
  const before = read(agents, 'utf8');
  assert.equal(reserveCall('codex', { path: agents, nowMs: T0, ...fast }).status, 'busy');
  assert.equal(cancelCall({ ok: true, reservation: { agent: 'codex', id: 'x', atMs: T0, prevProbedAtMs: null } }, { path: agents, ...fast }).cancelled, false);
  assert.equal(updateAgents(state => ({ ...state, codex: { status: 'available' } }), { path: agents, ...fast }), null);
  assert.equal(read(agents, 'utf8'), before, 'availability untouched under the live owner');
  holdLease();
  holdAgents();
  const first = acquireLease({ me: 'claude', jobId: 'k2', available: agentOrder, path: lease, nowMs: T0, pid: 99, host: 'h', token: 't2', ...fast });
  assert.equal(first.lease?.epoch, 1, 'the lock released by its owner is taken at once');
  assert.equal(reserveCall('codex', { path: agents, nowMs: T0, ...fast }).ok, true);
  const source = read(new URL('./collab-agents.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /staleMs:\s*\d/, 'no age-based takeover of a state lock');
});

// 01.12 incident: the Mac's name changed in the middle of a tick round. The round acquired as one
// host and its release (host read again) was refused, so the lease stayed held from 00:21 to 08:56.
test('lease 01.12: a host rename mid-round does not strand the lease; the round still releases its own', () => {
  const home = dir();
  const preload = join(home, 'rename.cjs');
  writeFileSync(preload, "const os = require('node:os'); os.hostname = () => (globalThis.__renamed ? 'host-b' : 'host-a'); require('node:module').syncBuiltinESMExports();\n");
  const script = join(home, 'round.mjs');
  const agents = new URL('./collab-agents.mjs', import.meta.url).href;
  writeFileSync(script, `const { tickLease, releaseLease } = await import(${JSON.stringify(agents)});
const path = ${JSON.stringify(join(home, 'lease.json'))};
const held = tickLease({ available: ['claude'], path });
globalThis.__renamed = true;
const released = releaseLease({ me: held.lease.holder, jobId: held.lease.jobId, epoch: held.lease.epoch, path });
console.log(JSON.stringify({ action: held.action, released }));
`);
  const out = spawnSync(process.execPath, ['--require', preload, script], { encoding: 'utf8', env: { ...process.env, LA_LANH_COLLAB_HOME: home } });
  assert.equal(out.status, 0, out.stderr);
  assert.deepEqual(JSON.parse(out.stdout.trim().split('\n').pop()), { action: 'acquire', released: true });
  const source = readFileSync(new URL('./collab-agents.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source.replace('export const processHost = hostname();', ''), /=\s*hostname\(\)/, 'no default reads the host name again at call time');
});

test('lease 01.12: a dead PID on this same machine under an older name is proof; another machine is not', () => {
  const old = decideLease({ lease: null, me: 'claude', jobId: 'collab-tick@old', pid: 11, host: 'old', machine: 'm1', available: ['claude'], nowMs: T0, alive: () => true }).lease;
  assert.equal(old.machine, 'm1', 'the lease records the hashed machine id');
  const later = T0 + 2 * leaseMs;
  const same = decideLease({ lease: old, me: 'claude', jobId: 'collab-tick@new', pid: 12, host: 'new', machine: 'm1', available: ['claude'], nowMs: later, alive: () => false });
  assert.equal(same.action, 'takeover');
  assert.equal(same.reason, 'pid-gone');
  assert.equal(same.lease.epoch, 2);
  const alive = decideLease({ lease: old, me: 'claude', jobId: 'collab-tick@new', pid: 12, host: 'new', machine: 'm1', available: ['claude'], nowMs: later, alive: () => true });
  assert.equal(alive.action, 'wait', 'the old round still runs: no takeover');
  for (const machine of ['m2', null]) {
    const other = decideLease({ lease: old, me: 'claude', jobId: 'collab-tick@new', pid: 12, host: 'new', machine, available: ['claude'], nowMs: later, alive: () => false });
    assert.equal(other.action, 'wait', `machine ${machine}: a PID elsewhere proves nothing`);
  }
  const legacy = { ...old, machine: undefined };
  assert.equal(decideLease({ lease: legacy, me: 'claude', jobId: 'collab-tick@new', pid: 12, host: 'new', machine: null, available: ['claude'], nowMs: later, alive: () => false }).action, 'wait', 'two unknown ids are not the same machine');
});

test('lease 01.12: the machine id is read once, hashed, and null when unreadable', () => {
  const uuid = '12345678-ABCD-4EF0-9876-0123456789AB';
  const mac = readMachineId({ platform: 'darwin', run: () => `+-o J314sAP  <class IOPlatformExpertDevice>\n    "IOPlatformUUID" = "${uuid}"\n` });
  assert.match(mac, /^[0-9a-f]{16}$/);
  assert.ok(!mac.includes(uuid.slice(0, 8).toLowerCase()), 'the raw hardware id is not stored');
  assert.equal(readMachineId({ platform: 'darwin', run: () => `"IOPlatformUUID" = "${uuid}"` }), mac, 'stable');
  assert.match(readMachineId({ platform: 'linux', read: () => 'abc123\n' }), /^[0-9a-f]{16}$/);
  assert.equal(readMachineId({ platform: 'darwin', run: () => { throw new Error('no ioreg'); } }), null);
  assert.equal(readMachineId({ platform: 'linux', read: () => '' }), null);
  assert.equal(typeof processHost, 'string');
});

test('ANTI-A: fix items go to the real writer; unknown or conflicting writers are held, never defaulted to Claude', () => {
  const turns = [1, 2, 3, 4, 5].map(number => ({ number, turn: 'claude-fix' }));
  const prs = [
    { number: 1, headRefName: 'agent/claude/a', body: 'Agent thực hiện: Claude' },
    { number: 2, headRefName: 'agent/anti/950-x', body: 'Agent thực hiện: Antigravity (viết mã). Claude chỉ là host.' },
    { number: 3, headRefName: 'agent/claude/b', body: 'Agent thực hiện: Anti' },
    { number: 4, headRefName: 'feat/legacy', body: 'no implementer line' },
    { number: 5, headRefName: 'agent/codex/951', body: 'Agent thực hiện: Codex' },
  ];
  const parts = partitionFixes(turns, prs);
  assert.deepEqual(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.map(t => t.number)])), { claude: [1], anti: [2], codex: [5], unknown: [3, 4] });
  assert.ok(antiHostBlocked.includes('#950'));
});

test('ANTI-B: mayWork follows the admitted tasks when given; approval stays independent', () => {
  assert.deepEqual(reviewPlan({ author: 'anti', available: ['anti'], admitted: ['anti'] }).mayWork, ['anti'], 'Anti with an admitted task may work');
  assert.deepEqual(reviewPlan({ author: 'anti', available: ['anti'], admitted: [] }).mayWork, [], 'no admitted task: no work');
  assert.deepEqual(reviewPlan({ author: 'claude', available: ['claude', 'anti'], admitted: ['claude'] }).mayWork, ['claude']);
  assert.equal(reviewPlan({ author: 'anti', available: ['anti', 'claude'], admitted: ['anti'] }).status, 'wait', 'neither Anti nor Claude approves: still waits for Codex');
  assert.deepEqual(reviewPlan({ author: 'claude', available: ['anti'] }).mayWork, [], 'without admitted the legacy rule stands');
});

// L105 (LEASE-1, Codex review of #1315): the loop path must not treat "cannot tell" as "stopped". With
// the default PID check (no injected `alive`), a PID the probe cannot judge (out of range, bad value)
// is no proof; only a PID confirmed gone (ESRCH) is.
test('LEASE-1 loop: stopProof and decideLease with the default check take a PID only when it is confirmed gone', () => {
  const lease = decideLease({ lease: null, me: 'claude', jobId: 'j1', pid: 11, host: 'h', machine: 'm', available: ['claude', 'codex'], nowMs: T0, alive: () => true }).lease;
  const later = T0 + 2 * leaseMs;
  for (const pid of [2147483648, 2 ** 40, 0, -5, 1.5, null]) {
    const held = { ...lease, pid };
    assert.equal(stopProof(held, { host: 'h', machine: 'm' }), null, `pid ${pid}: no proof`);
    const d = decideLease({ lease: held, me: 'codex', jobId: 'j2', pid: 12, host: 'h', machine: 'm', available: ['codex'], nowMs: later });
    assert.equal(d.action, 'wait', `pid ${pid}: nobody takes over`);
    assert.match(d.alert, /chưa có bằng chứng/);
  }
  // A PID that really ended is proof (a child that already exited and was reaped).
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  assert.equal(stopProof({ ...lease, pid: dead }, { host: 'h', machine: 'm' }), 'pid-gone');
  // A live process is not proof.
  assert.equal(stopProof({ ...lease, pid: process.pid }, { host: 'h', machine: 'm' }), null);
});
