// Three agents in parallel with fallback (three-agent dispatch, 28.11.2026, parts A and B).
// - Availability: Claude, Codex and Anti each have a state on the host (`state/agents.json`). An agent
//   out of quota is "limited" until the reset time its own error message gives; before that time the
//   loop does not call it again (28.11: the tick called Codex every 10 minutes for six days of a known
//   limit). After the reset one probe call is allowed; a new limit sets a new reset time, and with no
//   readable reset time the next probe waits probeEveryMs.
// - One coordinator lease (`state/coordinator-lease.json`): the first available agent in the order
//   Claude → Codex → Anti coordinates. A lease passes to another agent only with proof that the old
//   job stopped: the holder released it, its process is gone, or a stop record names its job. An
//   expired lease without that proof is not taken over: the loop raises an alert instead (two
//   coordinators writing the same queue is worse than one stalled coordinator). Every acquire raises
//   the epoch; state writers check it (collab-writer.mjs), so a holder that lost the lease cannot write.
// - Hand back: when a higher agent comes back, it asks; the holder releases at its next renew.
// - A sole agent (B) may do, test and push work, never approve it. R1: Codex approves; Anti reviews
//   only (part F) and never approves. K7 (26.12): a Codex-written PR is approved by a Claude session
//   other than its author. With no independent approver available the PR waits.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hostname } from 'node:os';
import { clean, readJson, stateDir, writeJson } from './collab-trust.mjs';
import { probePid, withFileLock } from './collab-lock.mjs';

export const agentOrder = ['claude', 'codex', 'anti'];
// R1: Codex approves. Anti is review-only (part F). K7 (owner 26.12.2026): a PR Codex wrote has no
// independent Codex approver (#975 held one review slot for good), so a Claude session other than its
// author approves it, through scripts/claude-review.mjs. Claude approves nothing else.
export const approvers = ['codex', 'claude'];
export const probeEveryMs = 60 * 60000;
export const leaseMs = 20 * 60000;
export const waitIndependent = 'chờ review độc lập';
export const agentsPath = () => join(stateDir, 'state', 'agents.json');
export const leasePath = () => join(stateDir, 'state', 'coordinator-lease.json');

const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// "try again at Dec 4th, 2026 7:35 AM" (Codex CLI). The owner's machine runs on Vietnam time (+07:00).
export function parseResetAt(text, { offsetMinutes = 7 * 60 } = {}) {
  const m = /try again at\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(String(text ?? ''));
  if (!m) return null;
  const month = months[m[1].toLowerCase()];
  if (month === undefined) return null;
  let hour = Number(m[4]) % (m[6] ? 12 : 24);
  if (m[6]?.toUpperCase() === 'PM') hour += 12;
  const ms = Date.UTC(Number(m[3]), month, Number(m[2]), hour, Number(m[5])) - offsetMinutes * 60000;
  return Number.isFinite(ms) ? ms : null;
}

// 'available' | 'probe' (reset passed: one call allowed) | 'limited' | 'off' (not set up on this host).
export function agentStatus(state, agent, nowMs = Date.now()) {
  const s = state?.[agent];
  if (!agentOrder.includes(agent)) return 'off';
  if (!s || s.status === 'available') return 'available';
  if (s.status === 'off') return 'off';
  if (s.status !== 'limited') return 'available';
  const until = Number(s.untilMs) || 0;
  if (nowMs < until) return 'limited';
  if (s.probedAtMs && nowMs - s.probedAtMs < probeEveryMs) return 'limited';
  return 'probe';
}
export const mayCall = (state, agent, nowMs = Date.now()) => ['available', 'probe'].includes(agentStatus(state, agent, nowMs));
export const availableAgents = (state, nowMs = Date.now()) => agentOrder.filter(a => mayCall(state, a, nowMs));

// #949 r2 (A2): a fresh limit starts a new generation. The previous probe's time is dropped, so a
// short reset (5 minutes) is not held for the rest of the old probe's hour.
// #949 r6 (result generation): every change of status (limited or available) raises `gen`. A call
// carries the gen it was reserved under (reserveCall), so a late result from an older call can tell
// that the state moved on after it started.
export const genOf = s => (Number.isInteger(s?.gen) ? s.gen : 0);
export function markLimited(state, agent, { reason = '', nowMs = Date.now(), untilMs = parseResetAt(reason) } = {}) {
  const until = Number.isFinite(untilMs) && untilMs > nowMs ? untilMs : nowMs + probeEveryMs;
  return { ...state, [agent]: { status: 'limited', untilMs: until, until: new Date(until).toISOString(), reason: clean(reason, 300), atMs: nowMs, probedAtMs: null, gen: genOf(state?.[agent]) + 1 } };
}
export const markAvailable = (state, agent, nowMs = Date.now()) => ({ ...state, [agent]: { status: 'available', atMs: nowMs, gen: genOf(state?.[agent]) + 1 } });
export const noteProbe = (state, agent, nowMs = Date.now(), probeId = null) => (state?.[agent]?.status === 'limited' ? { ...state, [agent]: { ...state[agent], probedAtMs: nowMs, ...(probeId ? { probeId } : {}) } } : state);

// #949 r6 (Codex auto-3): the lease and agents-state locks, like the host writer, are reclaimed only
// from a dead owner. A live holder paused past any age keeps its lock, so a second tick cannot take
// the lease lock and publish the same epoch, and no availability write overwrites a newer limit or
// probe. An owner whose PID cannot be read is waited for (§5.1 of collab-auto-loop-plan.md).
const stateLock = (waitMs = 5000) => ({ staleMs: Infinity, waitMs });

// The host keeps one agents file; every change is a read-modify-write under its lock.
export function updateAgents(change, { path = agentsPath(), lockWaitMs } = {}) {
  return withFileLock(`${path}.lock`, { ...stateLock(lockWaitMs), busy: null }, () => {
    const next = change(readJson(path, {}));
    writeJson(path, next);
    return next;
  });
}
export const readAgents = ({ path = agentsPath() } = {}) => readJson(path, {});

export const coordinatorFor = available => agentOrder.find(a => available.includes(a)) ?? null;
const rank = agent => agentOrder.indexOf(agent);

// 01.12 incident (tick stalled 00:21–08:56): the Mac's name changed in the middle of a round. Every
// default read hostname() again at call time, so the round that acquired as "A" tried to release as
// "B", sameProcess said no, and the lease stayed held; the next rounds ran as "B" and a dead PID on
// "A" was no proof. So a process reads its host once, at start, and keeps it; and the lease also
// carries a hashed machine id, so a dead PID on this same machine under an older name is proof.
export const processHost = hostname();
// A stable id for this machine, hashed (the raw hardware id never leaves this process). macOS: the
// platform UUID; elsewhere /etc/machine-id. Null when unreadable: then only the host name counts.
export function readMachineId({ platform = process.platform, run = execFileSync, read = readFileSync } = {}) {
  try {
    const raw = platform === 'darwin'
      ? /"IOPlatformUUID"\s*=\s*"([0-9A-Fa-f-]{36})"/.exec(run('/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8', timeout: 2000 }))?.[1]
      : String(read('/etc/machine-id', 'utf8')).trim();
    return raw ? createHash('sha256').update(`la-lanh-lease:${raw}`).digest('hex').slice(0, 16) : null;
  } catch { return null; }
}
export const processMachine = readMachineId();

// Proof that the holder's job stopped. `alive` checks a PID on this machine only (same host name, or
// the same machine id under another name); a lease from another machine needs a release or a stop record.
// L105 (LEASE-1): the probe has three answers (probePid): running, confirmed gone (ESRCH) and unknown.
// Only `false` is proof; an out-of-range PID or a probe error is `null` and moves nothing.
export function stopProof(lease, { alive = probePid, host = processHost, machine = processMachine } = {}) {
  if (!lease) return 'no-lease';
  if (lease.released) return 'released';
  if ((lease.stops ?? []).includes(lease.jobId)) return 'stop-record';
  const thisMachine = lease.host === host || (Boolean(machine) && lease.machine === machine);
  let state = null;
  if (thisMachine && Number.isInteger(lease.pid)) { try { state = alive(lease.pid); } catch { state = null; } }
  if (state === false) return 'pid-gone';
  return null;
}

// #949 r5 (P1 lease identity): one id per running process. A PID alone can be reused by the OS; the
// token tells this process from a later one that got the same PID.
export const processToken = randomUUID();
// The lease belongs to one running process: the same holder, job, host, PID and token.
export const sameProcess = (lease, { me, jobId, pid, host, token }) => Boolean(lease) && !lease.released
  && lease.holder === me && lease.jobId === jobId && lease.host === host && lease.pid === pid && lease.token === token;

// Pure decision. Returns { action, lease, reason, alert? }; action is one of acquire, renew,
// takeover, release, wait. The caller writes `lease` when it is not null.
// #949 r5: only the process that holds the lease renews it and keeps its epoch. Another process
// with the same holder and job (the next tick round) is a new owner. Since #949 r6 a round releases
// its own lease on every way out (collab-turn.mjs tick, releaseOwnLease), so the next round finds it
// released and acquires at once. A round that did not release (killed, still running) is waited for
// while its process lives and taken over with a new epoch once it is proven stopped; from then on
// the old process's fenced writes and its release are refused.
export function decideLease({ lease, me, jobId, pid = process.pid, host = processHost, machine = processMachine, token = processToken, available, nowMs = Date.now(), alive = probePid }) {
  const top = coordinatorFor(available);
  const fresh = epoch => ({ holder: me, epoch, jobId, pid, host, machine: machine ?? null, token, acquiredAtMs: nowMs, renewedAtMs: nowMs, expiresAtMs: nowMs + leaseMs, released: false, stops: [] });
  if (!available.includes(me)) return { action: 'wait', lease: null, reason: `${me} không sẵn sàng` };
  if (sameProcess(lease, { me, jobId, pid, host, token })) {
    // Hand back: a higher agent asked and is available again.
    if (lease.handback && rank(lease.handback) < rank(me) && available.includes(lease.handback)) {
      return { action: 'release', lease: { ...lease, released: true, releasedAtMs: nowMs, releaseReason: `trả lại cho ${lease.handback}` }, reason: `trả lại cho ${lease.handback}` };
    }
    return { action: 'renew', lease: { ...lease, renewedAtMs: nowMs, expiresAtMs: nowMs + leaseMs }, reason: 'gia hạn' };
  }
  if (top !== me) return { action: 'wait', lease: null, reason: `${top} đứng trước ${me}` };
  const epoch = (lease?.epoch ?? 0) + 1;
  const proof = stopProof(lease, { alive, host, machine });
  if (proof) return { action: lease ? 'takeover' : 'acquire', lease: fresh(epoch), reason: proof };
  // The holder is still running. Nobody takes over without stop proof; an expired lease raises the
  // alert on every branch (#949 r2 A3), including while a lower holder is asked to hand back.
  const expired = nowMs > (lease.expiresAtMs ?? 0);
  const alert = expired ? `Lease điều phối của ${lease.holder} (job ${lease.jobId}) đã hết hạn nhưng chưa có bằng chứng việc cũ đã dừng; không ai nhận thay.` : undefined;
  if (rank(lease.holder) > rank(me)) {
    const asked = lease.handback === me ? null : { ...lease, handback: me };
    return { action: 'wait', lease: asked, reason: expired ? `đã xin ${lease.holder} trả lại; lease hết hạn nhưng chưa có bằng chứng việc cũ đã dừng` : `đã xin ${lease.holder} trả lại`, alert };
  }
  const own = lease.holder === me && lease.jobId === jobId;
  const held = own ? `lượt trước của ${me} (pid ${lease.pid}) vẫn đang chạy` : `${lease.holder} đang giữ`;
  return { action: 'wait', lease: null, reason: expired ? 'hết hạn nhưng chưa có bằng chứng việc cũ đã dừng' : held, alert };
}

export function acquireLease({ me, jobId, available, path = leasePath(), nowMs = Date.now(), alive = probePid, host = processHost, machine = processMachine, pid = process.pid, token = processToken, lockWaitMs }) {
  // A fresh host has no state folder yet; the tick asks for the lease before anything else writes there.
  mkdirSync(dirname(path), { recursive: true });
  return withFileLock(`${path}.lock`, { ...stateLock(lockWaitMs), busy: { action: 'wait', reason: 'lease đang được ghi' } }, () => {
    const decision = decideLease({ lease: readJson(path, null), me, jobId, pid, host, machine, token, available, nowMs, alive });
    if (decision.lease) writeJson(path, decision.lease);
    return decision;
  });
}

// #948 (b): the tick asks for the lease on every round; the coordinator is the first available agent
// in agentOrder. Its job id is stable per host, but each round is its own process (#949 r5). A round
// releases its lease when it ends (#949 r6), so the next round takes over at once with a new epoch.
// A round that ended without releasing is taken over once its process is gone, and waited for while
// it still runs (a tick lock reclaimed after 90 minutes does not make two coordinators).
export const tickJobId = (host = processHost) => `collab-tick@${host}`;
export function tickLease({ available, nowMs = Date.now(), path = leasePath(), alive = probePid, host = processHost, machine = processMachine, pid = process.pid, token = processToken } = {}) {
  const me = coordinatorFor(available);
  if (!me) return { action: 'wait', lease: null, reason: 'không agent nào sẵn sàng' };
  return acquireLease({ me, jobId: tickJobId(host), available, path, nowMs, alive, host, machine, pid, token });
}

// The holder's clean exit, and a stop record written by whoever confirmed the job ended. Both name
// the epoch they saw (#949 r5): a process whose lease was taken over cannot release or mark the new one.
export function releaseLease({ me, jobId, epoch, path = leasePath(), nowMs = Date.now(), pid = process.pid, host = processHost, token = processToken, lockWaitMs }) {
  return withFileLock(`${path}.lock`, { ...stateLock(lockWaitMs), busy: false }, () => {
    const lease = readJson(path, null);
    if (!Number.isInteger(epoch) || lease?.epoch !== epoch || !sameProcess(lease, { me, jobId, pid, host, token })) return false;
    writeJson(path, { ...lease, released: true, releasedAtMs: nowMs });
    return true;
  });
}
export function recordStop({ jobId, epoch, path = leasePath(), lockWaitMs }) {
  return withFileLock(`${path}.lock`, { ...stateLock(lockWaitMs), busy: false }, () => {
    const lease = readJson(path, null);
    if (!lease || !Number.isInteger(epoch) || lease.epoch !== epoch || lease.jobId !== jobId) return false;
    writeJson(path, { ...lease, stops: [...new Set([...(lease.stops ?? []), jobId])] });
    return true;
  });
}

// B: who may approve a PR. The approver must be available and not the author.
export const mayApprove = (agent, author) => approvers.includes(agent) && agent !== author && (agent === 'codex' || author === 'codex');
// Anti review B (05.12): `mayWork` follows the admitted tasks (the queue's writer partition), not a
// static rule on Anti's name. With `admitted` given, an available agent may work exactly when it
// holds an admitted task; without it the legacy rule stands (Anti alone writes nothing). Approval
// stays independent either way: the author never approves its own PR. No tick caller reads
// mayWork today; this keeps the one rule for when one does.
export function reviewPlan({ author, available, admitted }) {
  const approver = approvers.find(a => available.includes(a) && mayApprove(a, author));
  if (approver) return { status: 'review', approver };
  const soleAgent = available.length === 1 ? available[0] : null;
  const mayWork = Array.isArray(admitted) ? available.filter(a => admitted.includes(a)) : available.filter(a => a !== 'anti');
  return { status: 'wait', reason: waitIndependent, soleAgent, mayWork };
}

// #949 r1 (C4): every model call reserves its slot first. The check and the probe note are one
// critical section, so two callers cannot both spend the one probe after a reset. Returns
// { ok: true, reservation, gen } or { ok: false, status: 'limited' | 'busy', reason, until }.
// The caller passes the whole slot to noteCallResult: its gen and probe id are what let the call's
// result change the state (#949 r6).
export function reserveCall(agent, { path = agentsPath(), nowMs = Date.now(), lockWaitMs } = {}) {
  mkdirSync(dirname(path), { recursive: true });
  return withFileLock(`${path}.lock`, { ...stateLock(lockWaitMs), busy: { ok: false, status: 'busy', reason: 'trạng thái agent đang được ghi' } }, () => {
    const state = readJson(path, {});
    if (!mayCall(state, agent, nowMs)) {
      const until = state?.[agent]?.until ?? null;
      return { ok: false, status: 'limited', reason: `${agent} chưa dùng được${until ? ` tới ${until}` : ''}`, until };
    }
    // #949 r4: a probe is an owned reservation. Its id lets the caller give back exactly this probe
    // when it then makes no call (cancelCall); an available agent reserves nothing.
    const gen = genOf(state?.[agent]);
    if (agentStatus(state, agent, nowMs) !== 'probe') return { ok: true, reservation: null, gen };
    const reservation = { agent, id: randomUUID(), atMs: nowMs, prevProbedAtMs: state[agent].probedAtMs ?? null };
    writeJson(path, noteProbe(state, agent, nowMs, reservation.id));
    return { ok: true, reservation, gen };
  });
}
// #949 r4: the caller reserved a probe but made no call (its accounting refused). The probe goes back
// only if it is still this caller's: same id and time, still limited. A probe another caller holds, a
// newer limit, or a recovery is left alone. A busy lock keeps the probe spent (the safe side: one
// probe at a time); the next reset hour then allows it again.
export function cancelCall(slot, { path = agentsPath(), lockWaitMs } = {}) {
  const r = slot?.reservation;
  if (!r) return { cancelled: false, reason: 'không có lượt thử để trả' };
  return withFileLock(`${path}.lock`, { ...stateLock(lockWaitMs), busy: { cancelled: false, reason: 'trạng thái agent đang được ghi' } }, () => {
    const state = readJson(path, {});
    const s = state?.[r.agent];
    if (s?.status !== 'limited' || s.probeId !== r.id || s.probedAtMs !== r.atMs) return { cancelled: false, reason: 'lượt thử không còn là của mình' };
    const { probeId, ...rest } = s;
    writeJson(path, { ...state, [r.agent]: { ...rest, probedAtMs: r.prevProbedAtMs } });
    return { cancelled: true };
  });
}
// The call's outcome (#949 r2 A1, N2). A limit keeps its reset time: the caller parses it from the
// whole captured output (`untilMs`) before the stored reason is cut short. Only a usable answer
// (`ok`) says the agent is back, and never for an agent switched off on this host. Any other failure
// (network, auth, timeout) leaves the state as it is, so a failed probe keeps its hour of backoff.
// #949 r6 (result generation): `slot` is what reserveCall returned for this call.
// - A success clears a limit only when the call owns the current state (ownsResult). An older call
//   that ends after a newer limit leaves that limit, its reset time and its probe alone.
// - A limit from an older call keeps a newer limit that is already there, with its probe. On an
//   available agent it still applies: a limit is the safe side.
export function nextAgentState(state, agent, { ok = false, limited = false, reason = '', untilMs, nowMs = Date.now(), slot = null } = {}) {
  const s = state?.[agent];
  if (limited) {
    if (s?.status === 'limited' && slot && !ownsResult(s, slot)) return state;
    return markLimited(state, agent, { reason, nowMs, untilMs: Number.isFinite(untilMs) ? untilMs : parseResetAt(reason) });
  }
  if (!ok || !ownsResult(s, slot)) return state;
  return s?.status && s.status !== 'available' && s.status !== 'off' ? markAvailable(state, agent, nowMs) : state;
}
// #949 r6: a result belongs to the state its call was reserved under: the same gen and, while the
// agent is limited, the probe this call holds. A result with no slot owns nothing.
export const ownsResult = (s, slot) => Boolean(slot?.ok) && Number.isInteger(slot.gen) && slot.gen === genOf(s)
  && (s?.status !== 'limited' || (Boolean(s.probeId) && s.probeId === slot.reservation?.id));
export function noteCallResult(agent, { ok = false, limited = false, reason = '', untilMs, slot = null, path = agentsPath(), nowMs = Date.now() } = {}) {
  try {
    return updateAgents(state => nextAgentState(state, agent, { ok, limited, reason, untilMs, nowMs, slot }), { path });
  } catch { return null; }
}
// What a failed subprocess call said, for the limit check and the reset time (stdout, stderr, message).
export const callOutput = error => [error?.stdout, error?.stderr, error?.message].map(x => String(x ?? '')).join('\n');
export const limitOf = (error, isLimit) => { const full = callOutput(error); return { limited: Boolean(isLimit(full)), untilMs: parseResetAt(full), reason: clean(String(error?.message ?? ''), 200) }; };

// #949 r1 (C3): who implemented a PR. The PR template line "Agent thực hiện:" and the branch
// prefix must agree; a PR that names nobody, or two different agents, has no known author and
// no one may approve it.
const agentNames = { claude: 'claude', codex: 'codex', anti: 'anti', antigravity: 'anti' };
export function implementerOf(pr) {
  const line = /^\s*Agent thực hiện:\s*([A-Za-z]+)/mi.exec(String(pr?.body ?? ''))?.[1]?.toLowerCase();
  const fromBody = line ? agentNames[line] ?? null : null;
  const fromBranch = /^agent\/(claude|codex|anti)\//.exec(String(pr?.headRefName ?? ''))?.[1] ?? null;
  if (line && !fromBody) return null;
  if (fromBody && fromBranch && fromBody !== fromBranch) return null;
  return fromBody ?? fromBranch;
}

// Anti review A (05.12): a fix item goes to the agent that really wrote the PR (implementerOf: the
// body's "Agent thực hiện" line and the agent/<name>/ branch, which must agree). An unknown or
// conflicting writer is held (fail-closed), never defaulted to Claude. Claude's queue (`items`, read
// by the autopilot) holds only Claude's PRs; an Anti PR is never fixed by Claude in Anti's place.
export const antiHostBlocked = 'chưa có quyền đăng chung cho bản sửa của Anti (quyền riêng chỉ cho #950); host không sửa thay Anti';
export function partitionFixes(turns = [], prs = []) {
  const parts = { claude: [], anti: [], codex: [], unknown: [] };
  for (const t of turns) {
    const writer = implementerOf(prs.find(p => p.number === t.number) ?? t);
    (parts[writer] ?? parts.unknown).push({ ...t, writer: writer ?? null });
  }
  return parts;
}

// K7 (26.12.2026, #1414): the PRs a Claude session other than the author must review: Codex wrote them
// (so Codex may not approve) and Claude is available. They go to `claudeReview` in claude-queue.json and
// never take a Codex run; the review is posted by scripts/claude-review.mjs.
export const claudeReviewReason = 'tác giả Codex: một phiên Claude khác tác giả duyệt (K7), bằng scripts/claude-review.mjs';
export function claudeReviewItems(turns = [], prs = [], available = []) {
  const seen = new Set();
  return turns.flatMap(t => {
    if (seen.has(t.number)) return [];
    seen.add(t.number);
    const pr = prs.find(p => p.number === t.number) ?? t;
    const plan = reviewPlan({ author: implementerOf(pr), available });
    return plan.status === 'review' && plan.approver === 'claude'
      ? [{ number: t.number, head: t.head ?? pr.headRefOid ?? null, title: clean(pr.title ?? t.title ?? '', 120), reason: claudeReviewReason }]
      : [];
  });
}
