// Installs and checks the fixed wrapper the scheduled tasks call (lesson L10, 13.11.2026).
// The source is scripts/ops-run.sh in the ops clone (reviewed collab/integration code); a copy is
// written atomically to ~/.cache/la-lanh-collab/ops-run.sh. It refuses to install from any other
// checkout, so an unreviewed branch never replaces the wrapper the scheduled tasks run.
// Codex #487 (P2): the bytes come from the reviewed collab/integration revision (git show), never
// from the working tree; a clone that is not at that revision or has a local edit is refused.
// L06 part 2: it also installs and checks the Claude Code hooks of the sub-agent gate
// (collab-agent-gate.mjs) in ~/.claude/settings.json; other hooks there are kept.
// Usage: node scripts/collab-ops-wrapper.mjs --install | --verify | --install-agent-gate
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codexDailyCap, hhmmOf, integration, lastStartAt, planOpensAt, stateDir } from './collab-trust.mjs';
import { isMain } from './is-main.mjs';
import { parseRules, problems as rulesProblems, sheetPath } from './collab-rules.mjs';
import { hookSettingsFiles, projectRoots, verifyRulesHook } from './collab-rules-hook.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const sourcePath = (root = repoRoot) => join(root, 'scripts', 'ops-run.sh');
export const installedPath = (home = stateDir) => join(home, 'ops-run.sh');
export const opsClone = (home = stateDir) => join(home, 'ops');

const real = p => { try { return realpathSync(p); } catch { return null; } };
const gitRaw = (root, args) => execFileSync('/usr/bin/git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
const git = (root, args) => String(gitRaw(root, args)).trim();
const reviewedRef = `refs/remotes/origin/${integration}`;

// The reviewed revision and its ops-run.sh. With fetch, origin is read now (install); without, the
// last fetched tip is used (the tick fetches before every run), so the health check needs no network.
export function reviewedSource({ root = repoRoot, fetch = false } = {}) {
  if (fetch) git(root, ['fetch', '--quiet', 'origin', `+refs/heads/${integration}:${reviewedRef}`]);
  const rev = git(root, ['rev-parse', '--verify', `${reviewedRef}^{commit}`]);
  return { rev, text: gitRaw(root, ['show', `${rev}:scripts/ops-run.sh`]) };
}

export function installWrapper({ root = repoRoot, home = stateDir } = {}) {
  if (real(root) === null || real(root) !== real(opsClone(home))) {
    throw new Error(`chỉ cài từ clone ops (${opsClone(home)}), không cài từ ${root}`);
  }
  const { rev, text } = reviewedSource({ root, fetch: true });
  const head = git(root, ['rev-parse', 'HEAD']);
  if (head !== rev) throw new Error(`clone ops đang ở ${head.slice(0, 12)}, không phải bản ${integration} đã review (${rev.slice(0, 12)})`);
  if (git(root, ['status', '--porcelain'])) throw new Error('clone ops có thay đổi chưa commit, không cài từ bản đã sửa tay');
  const target = installedPath(home);
  const tmp = `${target}.tmp-${process.pid}`;
  writeFileSync(tmp, text);
  chmodSync(tmp, 0o755);
  renameSync(tmp, target);
  return target;
}

export function verifyWrapper({ root = repoRoot, home = stateDir } = {}) {
  const target = installedPath(home);
  if (!existsSync(sourcePath(root))) return ['không thấy scripts/ops-run.sh trong bản này'];
  if (!existsSync(target)) return [`chưa cài ${target}`];
  if (readFileSync(target, 'utf8') !== reviewedSource({ root }).text) return ['bản ops-run.sh đang chạy khác bản đã review, cần cài lại'];
  if (!(statSync(target).mode & 0o100)) return ['ops-run.sh không có quyền chạy'];
  return [];
}

// The sub-agent gate runs from the ops clone (reviewed integration code), with the bundled node.
export const gateScript = (home = stateDir) => join(opsClone(home), 'scripts', 'collab-agent-gate.mjs');
export const settingsPath = (user = homedir()) => join(user, '.claude', 'settings.json');
const nodePath = '$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin';
export const gateHooks = (home = stateDir) => ({
  PreToolUse: { matcher: 'Edit|Write|NotebookEdit|MultiEdit|Bash', hooks: [{ type: 'command', command: `PATH="${nodePath}:/usr/bin:/bin:/usr/sbin" node "${gateScript(home)}"`, timeout: 60, onFailure: 'block' }] },
  SubagentStop: { hooks: [{ type: 'command', command: `PATH="${nodePath}:/usr/bin:/bin:/usr/sbin" node "${gateScript(home)}" --release`, timeout: 60 }] },
});
const isGate = (entry, home) => (entry?.hooks ?? []).some(h => String(h?.command ?? '').includes(gateScript(home)));

// Adds (or replaces) the gate entries; every other hook and setting is kept. A backup is written first.
export function installAgentGate({ home = stateDir, settings = settingsPath(), now = () => new Date() } = {}) {
  let data = {};
  if (existsSync(settings)) {
    data = JSON.parse(readFileSync(settings, 'utf8'));
    copyFileSync(settings, `${settings}.bak-${now().toISOString().replace(/[:.]/g, '-')}`);
  }
  const hooks = { ...(data.hooks ?? {}) };
  for (const [event, entry] of Object.entries(gateHooks(home))) hooks[event] = [...(hooks[event] ?? []).filter(e => !isGate(e, home)), entry];
  const next = { ...data, hooks };
  const tmp = `${settings}.tmp-${process.pid}`;
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`);
  renameSync(tmp, settings);
  return settings;
}

// Problems with the installed gate: entries missing or changed, fail-open, hooks turned off in a
// settings file this machine reads. It detects removal; it cannot prevent it (same rights as L24).
// Codex P2 on #616: project settings of the la-lanh checkouts can switch hooks off too.
export function verifyAgentGate({ home = stateDir, settings = settingsPath(), extra = [], projects = projectRoots() } = {}) {
  let data;
  try { data = JSON.parse(readFileSync(settings, 'utf8')); } catch { return [`không đọc được ${settings}`]; }
  const bad = [];
  for (const [event, want] of Object.entries(gateHooks(home))) {
    const got = (data.hooks?.[event] ?? []).filter(e => isGate(e, home));
    if (got.length !== 1 || JSON.stringify(got[0]) !== JSON.stringify(want)) bad.push(`hook ${event} của cổng dev con thiếu hoặc khác bản chuẩn`);
  }
  if (!existsSync(gateScript(home))) bad.push('không thấy collab-agent-gate.mjs trong clone ops');
  for (const file of [...hookSettingsFiles({ settings, projects }), ...extra]) {
    try { if (JSON.parse(readFileSync(file, 'utf8')).disableAllHooks === true) bad.push(`disableAllHooks đang bật trong ${file}`); } catch {}
  }
  return bad;
}

// L19 (Codex auto-1 on #552): the two scheduled reports must read the shared slot snapshot through
// the wrapper. Their prompts live outside the repo, so the tick checks them every run and shows a
// warning when either no longer calls its snapshot step.
// L45 (fix-forward #653): the nightly memory pass is checked the same way. The 00:20 task must run the
// proposal step and the 07:00 report must apply only accepted files with --apply … --accept; a prompt
// that drops either step turns the health line into a warning instead of the pass silently stopping.
const snapshotMissing = 'không gọi bước bản chụp chung';
export const reportConsumers = [
  // Owner 16.11 dropped the 08:00 report (R5): the owner report runs at 14:00 and 22:00.
  { task: 'la-lanh-owner-report', label: 'báo cáo owner 14/22', steps: [/ops-run\.sh snapshot (?:14|22)\b/], missing: snapshotMissing },
  { task: 'la-lanh-retro-2026-11-02', label: 'retro 23:35', steps: [/ops-run\.sh snapshot retro\b/], missing: snapshotMissing },
  { task: 'la-lanh-memory-dream', label: 'dọn trí nhớ 00:20', steps: [/scripts\/collab-memory-dream\.mjs\b/, /--memory [^`\n]*--out\b/], missing: 'không chạy bước đề xuất (collab-memory-dream.mjs --memory … --out)' },
  { task: 'la-lanh-bao-cao-7h', label: 'báo cáo 7h', steps: [/collab-memory-dream\.mjs --apply [^`\n]*--memory [^`\n]*--accept\b/], missing: 'không áp trí nhớ đã nhận (collab-memory-dream.mjs --apply … --accept)' },
];
export function verifyReportPrompts({ dir = join(homedir(), '.claude', 'scheduled-tasks') } = {}) {
  const bad = [];
  for (const c of reportConsumers) {
    let text = '';
    try { text = readFileSync(join(dir, c.task, 'SKILL.md'), 'utf8'); } catch { bad.push(`không đọc được prompt ${c.label}`); continue; }
    if (!c.steps.every(step => step.test(text))) bad.push(`${c.label} ${c.missing}`);
  }
  return bad;
}

// Tick hook (Codex r2 on the L06 plan: health lines alone open no alert): a broken gate opens one
// ops-alert a day; the marker is written only after the alert was delivered. When the gate is
// healthy again the open alert is closed once.
export const gateAlertSubject = 'cổng dev con';
// L37: the owner-rules hook (re-load + R3 deny) is watched the same way: one alert a day while it is
// missing, changed or its selftest fails; closed once it is healthy again.
export const rulesHookAlertSubject = 'hook luật owner';
export function rulesHookWatch({ verify = () => verifyRulesHook(), alert, resolve, marker = join(stateDir, 'rules-hook-alert.json'), today }) {
  return agentGateWatch({ verify, alert, resolve, marker, today, what: 'Hook luật owner (L37: nạp lại luật, chặn hỏi owner trong chat)', fix: 'node ~/.cache/la-lanh-collab/ops/scripts/collab-rules-hook.mjs --install', healthy: 'hook luật owner đã khớp bản chuẩn' });
}
export function rulesHookHealth({ verify = () => verifyRulesHook() } = {}) {
  try {
    const bad = verify();
    return bad.length ? [`- ⚠️ hook luật owner (L37): ${bad.join('; ')}`] : ['- ✅ hook luật owner (L37): đã cài, tự kiểm chặn được câu hỏi'];
  } catch (error) { return [`- ⚠️ hook luật owner (L37): chưa kiểm được (${error.message})`]; }
}
export function agentGateWatch({ verify = () => verifyAgentGate(), alert, resolve, marker = join(stateDir, 'agent-gate-alert.json'), today, what = 'Cổng kiểm dev con (L06)', fix = 'node ~/.cache/la-lanh-collab/ops/scripts/collab-ops-wrapper.mjs --install-agent-gate', healthy = 'cổng dev con đã khớp bản chuẩn' }) {
  let state = {};
  try { state = JSON.parse(readFileSync(marker, 'utf8')); } catch { state = {}; }
  const save = next => { const tmp = `${marker}.tmp-${process.pid}`; writeFileSync(tmp, `${JSON.stringify(next)}\n`); renameSync(tmp, marker); };
  let bad;
  try { bad = verify(); } catch (error) { bad = [`chưa kiểm được (${String(error?.message ?? error).slice(0, 120)})`]; }
  if (bad.length) {
    // Fix-forward #648: repeats are throttled only while the incident is still open. A failure after a
    // recovery on the same day opens a new one.
    if (state.open && state.alertedOn === today) return { status: 'already-alerted' };
    alert(`${what} không ở trạng thái chuẩn: ${bad.join('; ')}. Cài lại bằng: ${fix}`);
    save({ alertedOn: today, open: true });
    return { status: 'alerted' };
  }
  if (state.open) { resolve(healthy); save({ ...state, open: false }); return { status: 'resolved' }; }
  return { status: 'ok' };
}

// One rule set for every scheduled task (owner 15–16.11; review of 16.11: morning-prep still said
// "20 PRs" and a 60-run cap, autopilot stopped new work at 23:00). The prompts live outside the repo,
// so the tick reads each SKILL.md and names every active instruction that disagrees with the code:
// a PR quota, a Codex cap other than codexDailyCap, a stop time other than lastStartAt, an auto-start
// other than planOpensAt. A line that marks a rule as retired or superseded is history and is skipped.
const retired = /retired|superseded|old rule|old text|history only|do not apply|luật cũ|đã bỏ|thay bằng|không áp dụng/i;
// Report slots the owner dropped (R5), from the rules sheet of this same checkout.
export function retiredReportSlots(root = repoRoot) {
  try { return parseRules(readFileSync(sheetPath(root), 'utf8')).facts?.retiredReportSlots ?? []; } catch { return []; }
}
export function skillRuleFindings(text, { cap = codexDailyCap, stop = hhmmOf(lastStartAt), start = hhmmOf(planOpensAt), retiredSlots = retiredReportSlots() } = {}) {
  const out = [];
  String(text).split('\n').forEach((line, i) => {
    const at = `dòng ${i + 1}`;
    // Fix-forward #620: only the clause that names a rule as retired is history; a current instruction
    // beside it on the same line is still checked.
    for (const clause of line.split(/[.;](?:\s+|$)/)) {
      if (retired.test(clause)) continue;
      // #620: a Unicode-aware start, so "ít nhất 20 PR" after a space is caught too.
      if (/(?<![\p{L}\p{N}_])(?:at least|ít nhất|tối thiểu)\s+\d+\s+(?:planned\s+)?PRs?(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])\d+\s+or more\s+(?:planned\s+)?PRs?(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])plan\s+\d+\s+PRs?(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])\d+\s*PR\s*\/\s*ngày/iu.test(clause)) out.push(`còn chỉ tiêu số PR (${at})`);
      for (const m of clause.matchAll(/(?<![\p{L}\p{N}_])(?:within|cap(?: of)?|trần(?: Codex)?|tối đa)\s+(\d+)\s+(?:Codex\s+)?(?:runs|lượt)/giu)) if (Number(m[1]) !== cap) out.push(`trần Codex ${m[1]}, code là ${cap} (${at})`);
      for (const m of clause.matchAll(/(?:no new work|not start new work|nhận việc mới)[^\n]*?(?<![\p{L}\p{N}_])(?:after|from|sau|từ)\s+(\d{1,2}:\d{2})/giu)) if (m[1] !== stop) out.push(`dừng nhận việc lúc ${m[1]}, code là ${stop} (${at})`);
      for (const m of clause.matchAll(/(?:auto-?starts?|tự chạy)[^\n]*?(?<![\p{N}])(\d{1,2}:\d{2})|(?<![\p{N}])(\d{1,2}:\d{2})\s*\(?\s*(?:tự chạy|auto-?start)/giu)) { const t = m[1] ?? m[2]; if (t !== start) out.push(`giờ tự chạy ${t}, code là ${start} (${at})`); }
      // A report slot the owner dropped, still scheduled ("08:00: **Báo cáo…**", "report at 08:00"). A
      // clause that says it was dropped (bỏ) is history.
      if (!/(?<![\p{L}])bỏ(?![\p{L}])|\bdrop/iu.test(clause)) for (const slot of retiredSlots) {
        if (new RegExp(`\\b${slot}\\b\\s*:?\\s*"?\\**\\s*Báo cáo|(?:report|báo cáo)[^.\\n]{0,25}\\b${slot}\\b`, 'i').test(clause)) out.push(`còn giờ báo cáo ${slot} đã bỏ (R5) (${at})`);
      }
    }
  });
  return [...new Set(out)];
}
// L89: the scheduled task whose prompt must keep the command that records each run's server-check result.
export const recordingTask = 'la-lanh-ops-watch';
export function verifySkillRules({ dir = join(homedir(), '.claude', 'scheduled-tasks'), ...limits } = {}) {
  let tasks = [];
  try { tasks = readdirSync(dir).filter(t => t.startsWith('la-lanh-')); } catch { return ['không đọc được thư mục tác vụ hẹn giờ']; }
  const bad = [];
  for (const task of tasks.sort()) {
    let text = '';
    // Fix-forward #620: a prompt that cannot be read is reported as unchecked, never as compliant.
    try { text = readFileSync(join(dir, task, 'SKILL.md'), 'utf8'); } catch (error) { bad.push(`${task}: không đọc được prompt (${error?.code ?? 'lỗi'}), chưa kiểm`); continue; }
    for (const f of skillRuleFindings(text, limits)) bad.push(`${task}: ${f}`);
    // One source (R1…): every prompt points to the rules sheet instead of restating rules.
    if (!text.includes('luat-dang-hieu-luc.md')) bad.push(`${task}: thiếu dòng trỏ tới bảng luật (docs/operations/luat-dang-hieu-luc.md)`);
    // L89: the server check must record its result on every run (collab-check-streak.mjs), or a check that keeps failing
    // opens no incident (6 blocks in a row on 26.11.2026). The prompt lives outside the repo, so the loop checks it here.
    if (task === recordingTask && !(text.includes('collab-check-streak.mjs') && /--record\s+server-inside\b/.test(text))) bad.push(`${task}: thiếu lệnh ghi kết quả mỗi lần chạy (collab-check-streak.mjs --record server-inside), nên kiểm tra hỏng lặp lại không mở sự cố`);
  }
  return bad;
}
export function skillRuleHealth(opts = {}) {
  try {
    const bad = verifySkillRules(opts.prompts ? { dir: opts.prompts } : {});
    return bad.length ? [`- ⚠️ prompt tác vụ hẹn giờ khác luật trong code: ${bad.slice(0, 6).join('; ')}${bad.length > 6 ? `; và ${bad.length - 6} chỗ khác` : ''}`] : ['- ✅ prompt tác vụ hẹn giờ: khớp luật trong code (trần Codex, giờ chạy, giờ báo cáo, không chỉ tiêu PR) và trỏ tới bảng luật'];
  } catch (error) { return [`- ⚠️ prompt tác vụ hẹn giờ: chưa kiểm được (${error.message})`]; }
}

// L44 (#643, 17.11.2026): the owner-rules sheet is checked against the code on every tick, not only
// in CI. A sheet that drifts (an old cap, stop time or owner kind) shows as a warning in the health
// lines the tick posts; an unreadable sheet is reported as unchecked, never as fine.
export function rulesSheetHealth({ root } = {}) {
  let text;
  try { text = readFileSync(sheetPath(root), 'utf8'); }
  catch (error) { return [`- ⚠️ bảng luật owner: chưa kiểm được (${error.code ?? error.message})`]; }
  try {
    const bad = rulesProblems(text);
    return bad.length ? [`- ⚠️ bảng luật owner khác code: ${bad.slice(0, 6).join('; ')}${bad.length > 6 ? `; và ${bad.length - 6} chỗ khác` : ''}`] : ['- ✅ bảng luật owner: khớp code (trần Codex, giờ chạy, giờ dừng, 4 loại việc của owner)'];
  } catch (error) { return [`- ⚠️ bảng luật owner: chưa kiểm được (${error.message})`]; }
}

export function wrapperHealth(opts = {}) {
  try {
    const bad = [...verifyWrapper(opts), ...verifyReportPrompts(opts.prompts ? { dir: opts.prompts } : {})];
    return bad.length ? [`- ⚠️ ops-run.sh của tác vụ hẹn giờ: ${bad.join('; ')}`] : ['- ✅ ops-run.sh của tác vụ hẹn giờ: khớp bản đã review'];
  } catch (error) { return [`- ⚠️ ops-run.sh của tác vụ hẹn giờ: chưa kiểm được (${error.message})`]; }
}

if (isMain(import.meta.url)) {
  try {
    if (process.argv.includes('--install-agent-gate')) process.stdout.write(`installed agent gate in ${installAgentGate()}\n`);
    else if (process.argv.includes('--install')) process.stdout.write(`installed ${installWrapper()}\n`);
    else if (process.argv.includes('--verify')) {
      const bad = [...verifyWrapper(), ...verifyAgentGate()];
      process.stdout.write(bad.length ? `${bad.join('\n')}\n` : 'ops-run.sh ok\nagent gate ok\n');
      if (bad.length) process.exitCode = 1;
    } else { process.stderr.write('Usage: node scripts/collab-ops-wrapper.mjs --install|--verify|--install-agent-gate\n'); process.exitCode = 2; }
  } catch (error) { process.stderr.write(`collab-ops-wrapper: ${error.message}\n`); process.exitCode = 1; }
}
