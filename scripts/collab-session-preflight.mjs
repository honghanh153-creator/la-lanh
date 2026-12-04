// Session-start preflight (shadow track, owner 01.12.2026). Answers, before a deadline, whether a
// separate Claude session (a driver that writes, or a critic that reviews) can be started in a
// folder, and records the answer. On 30.11–01.12 three starts failed only at the moment they were
// needed: sub-agents could not run commands outside a la-lanh worktree, a session in the LMS folder
// was refused until the owner's grant (CA1), and a session could not drive the Anti app.
//
// It reads local facts only (the folder, Claude's trusted-folder list, recorded owner grants, the
// sub-agent gate's branch rule, and earlier start attempts) and writes only under <stateDir>/shadow/.
// It never starts a session, asks for access or changes a permission or hook. A real start attempt
// is recorded afterwards with --record, so the next preflight knows the last real answer.
//
// Verdicts: ready (start it), blocked (it will fail; the reason says what is missing), unknown
// (nothing local decides it: try a start or an app check before `probeBy`).
//
// Usage:
//   node scripts/collab-session-preflight.mjs --cwd DIR --kind driver|critic [--deadline ISO] [--app NAME]… [--subagents]
//   node scripts/collab-session-preflight.mjs --record started|refused --cwd DIR --kind driver|critic [--reason TEXT]
//   node scripts/collab-session-preflight.mjs --record app-granted|app-refused --app NAME --cwd DIR --kind driver|critic [--reason TEXT]
// Exit: 0 ready (or recorded), 1 blocked or unknown, 2 usage error.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { clean, stateDir } from './collab-trust.mjs';
import { profiles } from './collab-dispatch.mjs';
import { isMain } from './is-main.mjs';

export const kinds = ['driver', 'critic'];
export const probeFreshMs = 24 * 3600000;
export const probeLeadMs = 30 * 60000;
const repoRe = /github\.com[:/]honghanh153-creator\/la-lanh(?:\.git)?\/?$/;

const shadow = () => join(stateDir, 'shadow');
export const paths = () => ({
  grants: join(shadow(), 'session-grants.json'),
  probes: join(shadow(), 'session-probes.jsonl'),
  latest: join(shadow(), 'session-preflight.json'),
  log: join(shadow(), 'session-preflight.log.jsonl'),
});

const inside = (path, root) => path === root || path.startsWith(root.endsWith(sep) ? root : `${root}${sep}`);
const readJson = (path, fallback) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; } };
const readLines = path => { try { return readFileSync(path, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };

// Claude treats a folder as trusted when it or an ancestor has the trust dialog accepted.
export function trustedBy(real, projects = {}) {
  for (let p = real; ; p = dirname(p)) {
    if (projects[p]?.hasTrustDialogAccepted === true) return p;
    if (dirname(p) === p) return null;
  }
}

const gitAt = dir => args => {
  const r = spawnSync('/usr/bin/git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 10000 });
  return r.status === 0 ? r.stdout.trim() : null;
};

// Local facts for one folder. Every reader is injectable for tests.
export function gather({ cwd, kind, apps = [], subagents = false, claudeConfig = join(homedir(), '.claude.json'), files = paths(), git = gitAt } = {}) {
  let real = null;
  let symlink = false;
  try { symlink = lstatSync(cwd).isSymbolicLink(); real = realpathSync(cwd); } catch { real = null; }
  const projects = readJson(claudeConfig, {})?.projects ?? {};
  const run = real ? git(real) : () => null;
  const remote = real ? run(['remote', 'get-url', 'origin']) : null;
  const branch = real ? run(['rev-parse', '--abbrev-ref', 'HEAD']) : null;
  const top = real ? run(['rev-parse', '--show-toplevel']) : null;
  const grants = readJson(files.grants, []);
  return {
    cwd, kind, real, symlink,
    trustedAt: real ? trustedBy(real, projects) : null,
    laLanh: Boolean(remote && repoRe.test(remote)),
    worktreeRoot: Boolean(real && top && realOr(top) === real),
    branch,
    grant: real ? (Array.isArray(grants) ? grants : []).find(g => g?.folder && inside(real, realOr(g.folder)) && clean(String(g.quote ?? ''), 600).trim()) ?? null : null,
    apps,
    subagents,
    probes: readLines(files.probes),
  };
}

const realOr = p => { try { return realpathSync(p); } catch { return p; } };

// Pure decision from the facts. `now` and `deadline` are ms.
export function assess(facts, { now = Date.now(), deadline = null } = {}) {
  const blocked = [];
  const unknown = [];
  const notes = [];
  if (!kinds.includes(facts.kind)) blocked.push(`loại phiên không hợp lệ: ${facts.kind}`);
  if (!facts.real) blocked.push('thư mục không tồn tại');
  else {
    if (facts.symlink) blocked.push('thư mục là liên kết tắt; mở phiên ở đường thật');
    if (!facts.trustedAt) blocked.push('Claude chưa tin thư mục này (chưa nhận hộp tin cậy)');
    if (!facts.laLanh && !facts.grant) blocked.push('thư mục ngoài repo la-lanh: cần quyền owner ghi trong session-grants.json trước khi tự mở phiên');
    if (facts.grant) notes.push(`quyền owner ${facts.grant.id ?? ''}`.trim());
  }
  if (facts.subagents) {
    const branchOk = profiles.subagent.branch.test(facts.branch ?? '');
    if (!facts.laLanh || !facts.worktreeRoot || !branchOk) blocked.push('trợ lý con chỉ chạy lệnh và ghi trong gốc một worktree la-lanh trên nhánh agent/claude/…; ở đây dùng phiên riêng');
  }
  const key = facts.real ? `${facts.real}|${facts.kind}` : null;
  const starts = facts.probes.filter(p => p.key === key && ['started', 'refused'].includes(p.result)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const last = starts.at(-1) ?? null;
  const grantAt = Date.parse(facts.grant?.at ?? '') || 0;
  if (last?.result === 'refused' && now - Date.parse(last.at) < probeFreshMs && Date.parse(last.at) >= grantAt) blocked.push(`lần mở gần nhất bị từ chối (${last.at}): ${clean(last.reason ?? '', 200)}`);
  // SESSION-RECEIVER (Codex review of 9ca93b29, 02.12.2026): an app check counts only for the session
  // that will drive the app, the same folder and kind (`key`). A grant another session recorded for
  // itself, or an old line with no receiver, says nothing about this one, so the answer stays unknown.
  // An app grant is still only admission to try: the real use happens later and is not recorded here.
  for (const app of facts.apps) {
    const seen = facts.probes.filter(p => key && p.key === key && p.app === app && ['app-granted', 'app-refused'].includes(p.result)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).at(-1);
    if (!seen || now - Date.parse(seen.at) >= probeFreshMs) unknown.push(`chưa biết phiên có điều khiển được ${app} không: kiểm quyền app trước`);
    else if (seen.result === 'app-refused') blocked.push(`không điều khiển được ${app} (${seen.at}): ${clean(seen.reason ?? '', 200)}`);
  }
  if (!blocked.length && !unknown.length && !facts.laLanh && !facts.grant && last?.result !== 'started') unknown.push('chưa từng mở được phiên ở đây');
  const verdict = blocked.length ? 'blocked' : unknown.length ? 'unknown' : 'ready';
  const out = { at: new Date(now).toISOString(), key, cwd: facts.cwd, kind: facts.kind, verdict, blocked, unknown, notes, lastStart: last };
  if (deadline !== null) {
    out.deadline = new Date(deadline).toISOString();
    out.minutesLeft = Math.round((deadline - now) / 60000);
    if (verdict !== 'ready') {
      out.probeBy = new Date(deadline - probeLeadMs).toISOString();
      out.late = now >= deadline - probeLeadMs;
    }
  }
  return out;
}

function writeAtomic(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, path);
}

// Keeps the latest answer per folder and kind, and one history line per run (shadow comparison).
export function publish(result, files = paths()) {
  const latest = readJson(files.latest, {});
  latest[result.key ?? `${result.cwd}|${result.kind}`] = result;
  writeAtomic(files.latest, `${JSON.stringify(latest, null, 2)}\n`);
  appendFileSync(files.log, `${JSON.stringify(result)}\n`);
}

// Records a real attempt after it happened (a session start or an app-access check).
// Both kinds name the receiver: the folder and kind of the session that tried (SESSION-RECEIVER).
export function recordProbe({ result, cwd = null, kind = null, app = null, reason = '', now = Date.now(), files = paths() }) {
  const startKinds = ['started', 'refused'];
  const appKinds = ['app-granted', 'app-refused'];
  if (!startKinds.includes(result) && !appKinds.includes(result)) throw new Error('--record started|refused|app-granted|app-refused');
  const appName = clean(String(app ?? ''), 80).trim();
  if (appKinds.includes(result) && !appName) throw new Error('--app NAME');
  if (!kinds.includes(kind)) throw new Error('--kind driver|critic');
  const real = realOr(cwd ?? '');
  if (!cwd || !existsSync(real)) throw new Error('--cwd must be an existing folder');
  const line = { at: new Date(now).toISOString(), key: `${real}|${kind}`, ...(appKinds.includes(result) ? { app: appName } : {}), result, reason: clean(reason, 300) };
  mkdirSync(dirname(files.probes), { recursive: true });
  appendFileSync(files.probes, `${JSON.stringify(line)}\n`);
  return line;
}

export function parseArgs(argv) {
  const opts = { apps: [], subagents: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`); return v; };
    if (a === '--cwd') opts.cwd = next();
    else if (a === '--kind') opts.kind = next();
    else if (a === '--deadline') { opts.deadline = Date.parse(next()); if (!Number.isFinite(opts.deadline)) throw new Error('--deadline must be an ISO time'); }
    else if (a === '--app') opts.apps.push(next());
    else if (a === '--subagents') opts.subagents = true;
    else if (a === '--record') opts.record = next();
    else if (a === '--reason') opts.reason = next();
    else throw new Error(`unknown option ${a}`);
  }
  return opts;
}

export function main(argv = process.argv.slice(2), { now = Date.now(), files = paths(), gatherWith = gather } = {}) {
  const opts = parseArgs(argv);
  if (opts.record) {
    const line = recordProbe({ result: opts.record, cwd: opts.cwd, kind: opts.kind, app: opts.apps[0], reason: opts.reason, now, files });
    return { code: 0, out: line };
  }
  if (!opts.cwd || !opts.kind) throw new Error('--cwd DIR --kind driver|critic');
  const result = assess(gatherWith({ cwd: opts.cwd, kind: opts.kind, apps: opts.apps, subagents: opts.subagents, files }), { now, deadline: opts.deadline ?? null });
  publish(result, files);
  return { code: result.verdict === 'ready' ? 0 : 1, out: result };
}

if (isMain(import.meta.url)) {
  try {
    const { code, out } = main();
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    process.exit(code);
  } catch (error) {
    process.stderr.write(`${clean(error.message, 300)}\n`);
    process.exit(2);
  }
}
