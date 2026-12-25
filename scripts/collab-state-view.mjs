#!/usr/bin/env node
// One current-state view of the coordination loop (shadow track, owner 01.12.2026: "sửa riêng, kiểm
// ổn mới đổi hẳn"). Read-only: it reads GitHub, the shared task folder, PR claims, the support queue
// and the decisions file, and writes only its own files under <stateDir>/shadow/. It never claims,
// merges, labels, assigns or edits a source; a flag is a finding for a person or a later step.
//
// What it flags (tonight's gap list, 01.12.2026):
// - stale: a source whose own timestamp (not the file mtime) is older than its limit;
// - contradiction: a directive still marked "not acknowledged" while an ACK file names it;
// - doneInPlan: an execution-next item that names a PR already merged or closed and no open one;
// - ownerLabelGap: an open `needs-owner` PR the decisions file never mentions;
// - supportOpen: a support item acknowledged long ago and never resolved;
// - wake: the latest execution-next section with no receipt after the wake limit, and the measured
//   section → receipt latency of every past receipt (WAKE-1 evidence; see wakeRounds).
// - claims: a claim on a PR that is no longer open.
//
// Private paths (the shared folder, the decisions file) come from <stateDir>/shadow/config.json or
// flags, never from this public file.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { isMain } from './is-main.mjs';
import { readClaims } from './collab-pr-claim.mjs';
import { clean, readJson, repo, stateDir, vnNow, writeJson } from './collab-trust.mjs';

export const shadowDir = () => join(stateDir, 'shadow');
export const hour = 3600000;
// Limits per source, by its own timestamp. A status file older than half a day no longer says what
// an agent is doing; the plan file is rewritten every round, so 6 hours without a rewrite is stale.
export const staleLimits = { executionNext: 6 * hour, claudeStatus: 12 * hour, codexStatus: 12 * hour, board: 12 * hour, decisions: 24 * hour, progress: 3 * hour };
// The hourly autopilot reads execution-next at :48; one missed hour plus slack is the wake limit.
export const wakeLimitMs = 70 * 60000;
export const supportOpenLimitMs = 12 * hour;

// Timestamps in the shared files come as ISO with or without a colon in the offset ("+0700").
export function parseTime(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim().replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

// The newest own timestamp of a JSON source: the first of the usual fields, then any `*At` field at
// the top level. A file with none is "unknown", not fresh.
export function ownTime(doc) {
  if (!doc || typeof doc !== 'object') return null;
  for (const key of ['updatedAt', 'at', 'generatedAt', 'capNhat', 'luc', 'lastUpdated']) {
    const ms = parseTime(doc[key]);
    if (ms !== null) return ms;
  }
  const meta = doc.meta && typeof doc.meta === 'object' ? ownTime(doc.meta) : null;
  if (meta !== null) return meta;
  return null;
}

const prRefs = text => [...new Set([...String(text ?? '').matchAll(/(?<![\w/])#(\d{2,5})\b/g)].map(m => Number(m[1])))];

// execution-next.md: a header "… cập nhật <iso>" and numbered items.
export function parseExecutionNext(text) {
  const lines = String(text ?? '').split('\n');
  const header = lines.find(l => /^#\s/.test(l)) ?? '';
  const at = parseTime(/(\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)/.exec(header)?.[1]);
  const items = [];
  for (const line of lines) {
    const m = /^(\d+)\.\s+(.*)$/.exec(line);
    if (m) items.push({ n: Number(m[1]), text: m[2] });
    else if (items.length && line.trim() && !/^#/.test(line)) items.at(-1).text += ` ${line.trim()}`;
  }
  return { at, items };
}

const isoAt = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:[+-]\d{2}:?\d{2})?)/;
// A time without an offset is Vietnam time, as the plan writer and the receipts print it.
const vnTime = raw => parseTime(/[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw}+07:00`);

// One line of a receipt's `covers`: which execution-next section it read, when, and by whom.
// "execution-next.md section 2026-12-01T22:38:30 (…) - read by la-lanh-autopilot 2026-12-01T22:52+07:00".
export function parseCover(line, fallbackReadAt = null) {
  const text = String(line ?? '');
  const sectionRaw = new RegExp(`execution-next\\.md[^\\d]{0,40}?${isoAt.source}`).exec(text)?.[1];
  if (!sectionRaw) return null;
  const reader = /read (?:again )?by ([\w-]+)/.exec(text)?.[1] ?? null;
  const readRaw = new RegExp(`read (?:again )?by [\\w-]+[^\\d]{0,30}?${isoAt.source}`).exec(text)?.[1];
  const readAt = readRaw ? vnTime(readRaw) : fallbackReadAt;
  return { section: vnTime(sectionRaw), readAt, reader, again: /read again|unchanged/.test(text) };
}

// Past wake rounds: the first read of each section, with its latency and whether the hourly task
// (not a person-driven session) read it. A re-read of an unchanged section is not a new round.
export function wakeRounds(status) {
  const receipts = [...(Array.isArray(status?.handoffReceiptHistory) ? status.handoffReceiptHistory : []), ...(status?.handoffReceipt ? [status.handoffReceipt] : [])];
  const first = new Map();
  for (const r of receipts) {
    const fallback = parseTime(r?.readAt);
    for (const line of Array.isArray(r?.covers) ? r.covers : [r?.covers]) {
      const c = parseCover(line, fallback);
      if (!c || c.section === null || c.readAt === null || c.again) continue;
      const prev = first.get(c.section);
      if (!prev || c.readAt < prev.readAt) first.set(c.section, c);
    }
  }
  return [...first.values()].map(c => ({ section: c.section, readAt: c.readAt, latencyMs: c.readAt - c.section, reader: c.reader, unattended: c.reader === 'la-lanh-autopilot' }))
    .sort((a, b) => a.section - b.section);
}

// The whole analysis is pure: sources in, findings out, so the tests can pin every flag.
export function buildView(src, { now = Date.now() } = {}) {
  const findings = [];
  const add = (kind, severity, text, detail = {}) => findings.push({ kind, severity, text: clean(text, 500), ...detail });
  const sources = [];
  const fresh = (name, ms, limit) => {
    const age = ms === null ? null : now - ms;
    const state = ms === null ? 'unknown' : age > limit ? 'stale' : 'fresh';
    sources.push({ name, at: ms === null ? null : new Date(ms).toISOString(), ageHours: age === null ? null : Math.round(age / 36e5 * 10) / 10, state });
    if (state === 'stale') add('stale', 'warn', `${name} cũ ${Math.round(age / 36e5)} giờ (giới hạn ${Math.round(limit / 36e5)} giờ)`, { source: name });
    if (state === 'unknown' && src.present?.[name]) add('stale', 'info', `${name} không ghi giờ cập nhật`, { source: name });
  };

  const prs = Array.isArray(src.openPrs) ? src.openPrs : null;
  if (!prs) add('source', 'warn', 'không đọc được danh sách PR mở trên GitHub');
  const open = new Set((prs ?? []).map(p => Number(p.number)));
  const states = src.prStates ?? {};
  const plan = src.executionNext ? parseExecutionNext(src.executionNext) : null;

  fresh('execution-next.md', plan?.at ?? null, staleLimits.executionNext);
  fresh('claude-status.json', ownTime(src.claudeStatus), staleLimits.claudeStatus);
  fresh('codex-status.json', ownTime(src.codexStatus), staleLimits.codexStatus);
  fresh('plan-b/bang-viec.json', ownTime(src.board), staleLimits.board);
  fresh('viec-cho-chi-duyet.md', src.decisionsAt ?? null, staleLimits.decisions);
  for (const p of src.progress ?? []) fresh(`progress/${p.key}`, parseTime(p.updatedAt ?? p.at), staleLimits.progress);

  // A directive still waiting for an ACK while an ACK file names it.
  for (const d of src.directives ?? []) {
    if (!/not_yet_acknowledged|chua_nhan|chưa nhận/i.test(String(d.doc?.status ?? ''))) continue;
    const ack = (src.acks ?? []).find(a => JSON.stringify(a.doc?.acknowledges ?? '').includes(d.name));
    if (ack) add('contradiction', 'warn', `${d.name} vẫn ghi "${clean(d.doc.status, 80)}" nhưng ${ack.name} đã nhận lúc ${ack.doc?.at ?? '?'}`, { files: [d.name, ack.name] });
  }

  // An execution-next item whose PRs are all closed or merged.
  if (plan && prs) {
    for (const item of plan.items) {
      const refs = prRefs(item.text);
      if (!refs.length || refs.some(n => open.has(n))) continue;
      const closed = refs.filter(n => ['MERGED', 'CLOSED'].includes(states[n]));
      if (closed.length === refs.length) add('doneInPlan', 'info', `execution-next mục ${item.n} chỉ nói về PR đã ${closed.map(n => `#${n} ${states[n] === 'MERGED' ? 'merge' : 'đóng'}`).join(', ')}`, { item: item.n, prs: closed });
    }
  }

  // needs-owner on GitHub with no word about it in the decisions file.
  const ownerPrs = (prs ?? []).filter(p => (p.labels ?? []).some(l => (l?.name ?? l) === 'needs-owner')).map(p => Number(p.number));
  if (src.decisions === null || src.decisions === undefined) { if (ownerPrs.length) add('source', 'warn', 'không đọc được file việc chờ duyệt'); }
  else {
    const named = new Set(prRefs(src.decisions));
    const missing = ownerPrs.filter(n => !named.has(n));
    if (missing.length) add('ownerLabelGap', 'warn', `${missing.length} PR mang needs-owner mà file việc chờ duyệt không nhắc: ${missing.map(n => `#${n}`).join(', ')}`, { prs: missing });
  }

  // Support items acknowledged but never resolved.
  const support = src.supportQueue?.items && typeof src.supportQueue.items === 'object' ? src.supportQueue.items : {};
  for (const [id, item] of Object.entries(support)) {
    if (item?.status !== 'ack' || item.resolvedAt) continue;
    const ackAt = parseTime(item.ackAt);
    if (ackAt !== null && now - ackAt > supportOpenLimitMs) add('supportOpen', 'warn', `hàng chờ hỗ trợ: ${clean(id, 80)} đã nhận ${Math.round((now - ackAt) / 36e5)} giờ trước, chưa đóng`, { id });
  }

  // Claims on PRs that are not open any more. CLAIM-UNKNOWN: only a clean read (an object, even an
  // empty one) says which PRs are claimed; anything else is unknown, never "no claims".
  const claimsRead = src.claims !== null && typeof src.claims === 'object' && !Array.isArray(src.claims) && !src.claimsError;
  const claims = claimsRead ? src.claims : {};
  if (!claimsRead) add('source', 'warn', `không đọc được claim PR${src.claimsError ? ` (${clean(src.claimsError, 80)})` : ''}: không biết PR nào đang có phiên giữ`);
  for (const [n, c] of Object.entries(claims)) {
    if (c?.unreadable) add('claims', 'warn', `claim #${n} không đọc được: coi như PR đang có phiên giữ`, { pr: Number(n) });
    else if (prs && !open.has(Number(n))) add('claims', 'info', `claim #${n} (${clean(c?.session ?? '?', 64)}) trên PR không còn mở`, { pr: Number(n) });
  }

  // Wake path (WAKE-1): the newest plan section needs a receipt within the wake limit.
  const rounds = wakeRounds(src.claudeStatus);
  let wake = { latest: null, rounds: rounds.map(r => ({ section: new Date(r.section).toISOString(), readAt: new Date(r.readAt).toISOString(), latencyMinutes: Math.round(r.latencyMs / 60000), reader: r.reader, unattended: r.unattended })) };
  if (plan?.at) {
    const receipt = rounds.find(r => Math.abs(r.section - plan.at) < 1000);
    const waited = now - plan.at;
    wake.latest = { section: new Date(plan.at).toISOString(), receipt: receipt ? new Date(receipt.readAt).toISOString() : null, waitedMinutes: Math.round(waited / 60000) };
    if (!receipt && waited > wakeLimitMs) add('wake', 'warn', `execution-next ${vnStamp(new Date(plan.at).toISOString())} chưa có biên nhận sau ${Math.round(waited / 60000)} phút`);
  }
  const unattended = rounds.filter(r => r.unattended && r.latencyMs >= 0 && r.latencyMs <= wakeLimitMs);
  wake.unattendedWithinLimit = unattended.length;

  const order = { warn: 0, info: 1 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  return {
    generatedAt: new Date(now).toISOString(),
    readOnly: true,
    openPrs: prs ? prs.length : null,
    needsOwner: ownerPrs,
    claims: claimsRead ? Object.keys(claims).map(Number) : null,
    sources,
    wake,
    findings,
  };
}

// "01.12 23:29" in Vietnam time, for the human view.
export function vnStamp(iso) {
  const ms = parseTime(iso);
  if (ms === null) return '?';
  const v = vnNow(new Date(ms));
  return `${v.date.slice(8, 10)}.${v.date.slice(5, 7)} ${String(v.hour).padStart(2, '0')}:${String(v.minute).padStart(2, '0')}`;
}

export function renderView(view) {
  const vn = vnNow(new Date(view.generatedAt));
  const lines = [
    `# Bảng tình trạng (chỉ đọc), ${vn.date} ${String(vn.hour).padStart(2, '0')}:${String(vn.minute).padStart(2, '0')}`,
    '',
    `PR mở: ${view.openPrs ?? '?'} · needs-owner: ${view.needsOwner.map(n => `#${n}`).join(', ') || 'không'} · claim: ${view.claims === null ? 'không rõ (không đọc được)' : view.claims.map(n => `#${n}`).join(', ') || 'không'}`,
    '',
    '## Nguồn',
    ...view.sources.map(s => `- ${s.name}: ${s.state === 'fresh' ? 'mới' : s.state === 'stale' ? 'CŨ' : 'không rõ giờ'}${s.ageHours !== null ? ` (${s.ageHours} giờ)` : ''}`),
    '',
    '## Cần xem',
    ...(view.findings.length ? view.findings.map(f => `- [${f.severity === 'warn' ? '!' : 'i'}] ${f.text}`) : ['- Không có.']),
    '',
    '## Đường báo tới Claude',
    view.wake.latest ? `- Mục mới nhất ${vnStamp(view.wake.latest.section)}: ${view.wake.latest.receipt ? `đã nhận ${vnStamp(view.wake.latest.receipt)}` : `chưa nhận (${view.wake.latest.waitedMinutes} phút)`}` : '- Không đọc được execution-next.',
    `- Lượt tự động nhận trong ${wakeLimitMs / 60000} phút: ${view.wake.unattendedWithinLimit}`,
    ...view.wake.rounds.slice(-5).map(r => `- ${vnStamp(r.section)} → ${vnStamp(r.readAt)}: ${r.latencyMinutes} phút, ${r.unattended ? 'tác vụ hằng giờ' : r.reader ?? 'không rõ ai đọc'}`),
    '',
  ];
  return lines.join('\n');
}

const readText = path => { try { return readFileSync(path, 'utf8'); } catch { return null; } };
const listJson = (dir, pattern) => { try { return readdirSync(dir).filter(f => pattern.test(f)).map(f => ({ name: f, doc: readJson(join(dir, f), null) })).filter(x => x.doc); } catch { return []; } };

// Reads every source. `gh(args)` returns parsed JSON or throws; a failed read leaves the source null.
export function collect({ shared, auditDirs = [], decisionsFile = null, gh = defaultGh, claims = readClaims, progressDir = join(stateDir, 'state', 'progress') } = {}) {
  let openPrs = null;
  let prStates = {};
  try { openPrs = gh(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '200', '--json', 'number,title,labels,headRefOid,mergeable,updatedAt']); } catch {}
  try { prStates = Object.fromEntries(gh(['pr', 'list', '--repo', repo, '--state', 'all', '--limit', '400', '--json', 'number,state']).map(p => [Number(p.number), p.state])); } catch {}
  const s = shared ?? '';
  const present = {};
  const doc = (name, path) => { const d = readJson(path, null); present[name] = d !== null; return d; };
  let decisionsAt = null;
  const decisions = decisionsFile ? readText(decisionsFile) : null;
  if (decisions) {
    // "cập nhật 01.12.2026 (23:26)" in the file's first lines; else the file time.
    const m = /(\d{2})\.(\d{2})\.(\d{4})\s*\((\d{2}):(\d{2})\)/.exec(decisions.slice(0, 400));
    decisionsAt = m ? parseTime(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00+07:00`) : (() => { try { return statSync(decisionsFile).mtimeMs; } catch { return null; } })();
  }
  // CLAIM-UNKNOWN: `claims()` answers { ok, claims } or { ok: false, error }; a throw is an error too.
  let claimRead;
  try { claimRead = claims(); } catch (error) { claimRead = { ok: false, error: String(error?.code ?? 'error') }; }
  const claimsOk = claimRead?.ok === true && claimRead.claims !== null && typeof claimRead.claims === 'object';
  const progress = [];
  try { for (const f of readdirSync(progressDir).filter(f => f.endsWith('.json'))) { const p = readJson(join(progressDir, f), null); if (p) progress.push({ key: basename(f, '.json'), ...p }); } } catch {}
  return {
    openPrs, prStates, present,
    executionNext: s ? readText(join(s, 'execution-next.md')) : null,
    claudeStatus: s ? doc('claude-status.json', join(s, 'claude-status.json')) : null,
    codexStatus: s ? doc('codex-status.json', join(s, 'codex-status.json')) : null,
    board: s ? doc('plan-b/bang-viec.json', join(s, 'plan-b', 'bang-viec.json')) : null,
    supportQueue: s ? readJson(join(s, 'claude-support-queue.json'), null) : null,
    directives: s ? listJson(s, /directive.*\.json$/) : [],
    acks: [s, ...auditDirs].filter(Boolean).flatMap(d => listJson(d, /ack.*\.json$/)),
    decisions, decisionsAt,
    claims: claimsOk ? claimRead.claims : null,
    claimsError: claimsOk ? null : String(claimRead?.error ?? 'unreadable'),
    progress,
  };
}

function defaultGh(args) {
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 60000 }));
}

export function loadConfig(path = join(shadowDir(), 'config.json')) {
  return readJson(path, {});
}

// Writes the view and appends one history line per run (for the daily shadow comparison).
export function publish(view, dir = shadowDir()) {
  mkdirSync(join(dir, 'history'), { recursive: true });
  writeJson(join(dir, 'state-view.json'), view);
  writeTextAtomic(join(dir, 'state-view.md'), renderView(view));
  const day = vnNow(new Date(view.generatedAt)).date;
  appendFileSync(join(dir, 'history', `${day}.jsonl`), `${JSON.stringify({ at: view.generatedAt, findings: view.findings.map(f => ({ kind: f.kind, severity: f.severity, text: f.text })) })}\n`);
  return { json: join(dir, 'state-view.json'), md: join(dir, 'state-view.md') };
}

function writeTextAtomic(path, text) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, path);
}

export function parseArgs(argv) {
  const out = { auditDirs: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--shared') out.shared = argv[++i];
    else if (a === '--audit-dir') out.auditDirs.push(argv[++i]);
    else if (a === '--decisions') out.decisions = argv[++i];
    else if (a === '--print') out.print = true;
    else if (a === '--json') out.json = true;
    else throw new Error(`không hiểu tham số: ${a}`);
  }
  return out;
}

if (isMain(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const config = loadConfig();
  const shared = args.shared ?? config.sharedDir ?? null;
  const auditDirs = args.auditDirs.length ? args.auditDirs : (config.auditDirs ?? []);
  const decisionsFile = args.decisions ?? config.decisionsFile ?? null;
  if (!shared || !existsSync(shared)) { console.error('Thiếu thư mục hồ sơ chung: --shared DIR hoặc shadow/config.json "sharedDir".'); process.exit(2); }
  const view = buildView(collect({ shared, auditDirs, decisionsFile }));
  const out = publish(view);
  if (args.json) console.log(JSON.stringify(view, null, 2));
  else if (args.print) console.log(renderView(view));
  else console.log(`Đã ghi ${out.md} (${view.findings.length} điểm cần xem).`);
}
