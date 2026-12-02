import './collab-test-home.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { assess, gather, main, parseArgs, recordProbe, trustedBy } from './collab-session-preflight.mjs';

const now = Date.parse('2026-12-02T01:00:00Z');
const hour = 3600000;
const base = { cwd: '/w', kind: 'driver', real: '/w', symlink: false, trustedAt: '/w', laLanh: true, worktreeRoot: true, branch: 'agent/claude/x', grant: null, apps: [], subagents: false, probes: [] };

const setup = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'preflight-')));
  const dir = join(root, 'work');
  mkdirSync(dir);
  const shadow = join(root, 'shadow');
  const files = { grants: join(shadow, 'session-grants.json'), probes: join(shadow, 'session-probes.jsonl'), latest: join(shadow, 'session-preflight.json'), log: join(shadow, 'session-preflight.log.jsonl') };
  const config = join(root, 'claude.json');
  return { root, dir, shadow, files, config };
};

test('trust is inherited from an accepted ancestor folder', () => {
  assert.equal(trustedBy('/a/b/c', { '/a': { hasTrustDialogAccepted: true } }), '/a');
  assert.equal(trustedBy('/a/b/c', { '/a/b/c': { hasTrustDialogAccepted: false } }), null);
});

test('a la-lanh worktree that Claude trusts is ready without a probe', () => {
  const r = assess(base, { now });
  assert.equal(r.verdict, 'ready');
  assert.deepEqual(r.blocked, []);
});

test('missing, untrusted or symlinked folders are blocked', () => {
  assert.equal(assess({ ...base, real: null }, { now }).verdict, 'blocked');
  assert.match(assess({ ...base, trustedAt: null }, { now }).blocked[0], /chưa tin/);
  assert.match(assess({ ...base, symlink: true }, { now }).blocked[0], /liên kết/);
  assert.equal(assess({ ...base, kind: 'boss' }, { now }).verdict, 'blocked');
});

// 01.12: the LMS writer session was refused until the owner's CA1 grant.
test('outside the la-lanh repo a start needs a recorded owner grant', () => {
  const lms = { ...base, laLanh: false, worktreeRoot: false, branch: 'main' };
  assert.match(assess(lms, { now }).blocked.join(' '), /quyền owner/);
  const granted = assess({ ...lms, grant: { folder: '/w', id: 'CA1', quote: 'em tự mở phiên LMS', at: '2026-12-01T14:00:00Z' } }, { now });
  assert.equal(granted.verdict, 'ready');
  assert.deepEqual(granted.notes, ['quyền owner CA1']);
});

test('a recent refusal blocks until a later grant or start', () => {
  const refused = { at: new Date(now - 2 * hour).toISOString(), key: '/w|driver', result: 'refused', reason: 'guard' };
  assert.match(assess({ ...base, probes: [refused] }, { now }).blocked[0], /bị từ chối/);
  const later = { ...refused, at: new Date(now - hour).toISOString(), result: 'started' };
  assert.equal(assess({ ...base, probes: [refused, later] }, { now }).verdict, 'ready');
  const old = { ...refused, at: new Date(now - 25 * hour).toISOString() };
  assert.equal(assess({ ...base, probes: [old] }, { now }).verdict, 'ready', 'a refusal older than 24 h is no longer the answer');
  const grantAfter = { ...base, laLanh: false, grant: { folder: '/w', id: 'CA1', quote: 'ok', at: new Date(now - hour).toISOString() }, probes: [refused] };
  assert.equal(assess(grantAfter, { now }).verdict, 'ready', 'a grant recorded after the refusal counts');
  assert.equal(assess({ ...base, kind: 'critic', probes: [refused] }, { now }).verdict, 'ready', 'a refusal is per kind');
});

// 30.11 22:16: two sub-agents could not run commands outside their worktree.
test('sub-agents are blocked outside a la-lanh worktree root on an agent branch', () => {
  assert.equal(assess({ ...base, subagents: true }, { now }).verdict, 'ready');
  assert.match(assess({ ...base, subagents: true, laLanh: false, grant: { folder: '/w', quote: 'ok' } }, { now }).blocked[0], /trợ lý con/);
  assert.equal(assess({ ...base, subagents: true, branch: 'collab/integration' }, { now }).verdict, 'blocked');
  assert.equal(assess({ ...base, subagents: true, worktreeRoot: false }, { now }).verdict, 'blocked');
});

// 01.12 23:24: the critic session could not drive the Anti app.
test('an app the session must drive is unknown until checked, and blocked when refused', () => {
  const deadline = now + 2 * hour;
  const r = assess({ ...base, apps: ['Anti'] }, { now, deadline });
  assert.equal(r.verdict, 'unknown');
  assert.equal(r.probeBy, new Date(deadline - 30 * 60000).toISOString());
  assert.equal(r.minutesLeft, 120);
  assert.equal(r.late, false);
  assert.equal(assess({ ...base, apps: ['Anti'] }, { now, deadline: now + 20 * 60000 }).late, true);
  const refused = { at: new Date(now - hour).toISOString(), key: '/w|driver', app: 'Anti', result: 'app-refused', reason: 'no access' };
  assert.match(assess({ ...base, apps: ['Anti'], probes: [refused] }, { now }).blocked[0], /Anti/);
  const granted = { ...refused, result: 'app-granted', at: new Date(now - 30 * 60000).toISOString() };
  assert.equal(assess({ ...base, apps: ['Anti'], probes: [refused, granted] }, { now }).verdict, 'ready');
  assert.equal(assess({ ...base, apps: ['Anti'], probes: [{ ...granted, at: new Date(now - 25 * hour).toISOString() }] }, { now }).verdict, 'unknown', 'an old app check is stale');
});

// SESSION-RECEIVER (Codex review of 9ca93b29, 02.12.2026): the app grant was matched on the app alone,
// so a grant recorded by one session made a different session look ready to drive the app.
test('an app grant counts only for the receiver session that recorded it', () => {
  const at = new Date(now - 30 * 60000).toISOString();
  const sender = { at, key: '/sender|driver', app: 'Anti', result: 'app-granted', reason: '' };
  const receiver = { ...base, kind: 'critic', apps: ['Anti'] };
  assert.equal(assess({ ...receiver, probes: [sender] }, { now }).verdict, 'unknown', 'a grant of another folder does not authorize the receiver');
  assert.equal(assess({ ...receiver, probes: [{ ...sender, key: '/w|driver' }] }, { now }).verdict, 'unknown', 'a grant of another kind in the same folder does not either');
  assert.equal(assess({ ...receiver, probes: [{ at, app: 'Anti', result: 'app-granted' }] }, { now }).verdict, 'unknown', 'a line with no receiver is no evidence');
  assert.equal(assess({ ...receiver, probes: [{ ...sender, key: '/w|critic', app: 'Other' }] }, { now }).verdict, 'unknown', 'a grant for another app does not either');
  assert.equal(assess({ ...receiver, probes: [sender, { ...sender, key: '/w|critic' }] }, { now }).verdict, 'ready', 'the matching receiver and app may proceed');
  assert.match(assess({ ...receiver, probes: [{ ...sender, key: '/w|critic', result: 'app-refused', reason: 'x' }, sender] }, { now }).blocked[0], /Anti/, 'a later grant to the sender does not lift the receiver refusal');

  const { root, dir, files, config } = setup();
  const other = join(root, 'other');
  mkdirSync(other);
  mkdirSync(join(files.grants, '..'), { recursive: true });
  writeFileSync(config, JSON.stringify({ projects: { [root]: { hasTrustDialogAccepted: true } } }));
  const gatherWith = opts => gather({ ...opts, claudeConfig: config, git: () => () => null });
  writeFileSync(files.grants, JSON.stringify([{ folder: root, id: 'CA1', quote: 'ok', at: '2026-12-01T14:00:00Z' }]));
  assert.equal(main(['--record', 'app-granted', '--app', 'Anti', '--cwd', other, '--kind', 'driver'], { now, files }).code, 0);
  assert.equal(main(['--cwd', dir, '--kind', 'critic', '--app', 'Anti'], { now, files, gatherWith }).out.verdict, 'unknown');
  assert.equal(main(['--cwd', other, '--kind', 'driver', '--app', 'Anti'], { now, files, gatherWith }).out.verdict, 'ready');
  assert.equal(main(['--record', 'app-granted', '--app', 'Anti', '--cwd', dir, '--kind', 'critic'], { now, files }).out.key, `${dir}|critic`);
  assert.equal(main(['--cwd', dir, '--kind', 'critic', '--app', 'Anti'], { now, files, gatherWith }).out.verdict, 'ready');
});

test('gather reads trust, grants and probes from files; the CLI records and publishes', () => {
  const { dir, files, config } = setup();
  writeFileSync(config, JSON.stringify({ projects: { [dir]: { hasTrustDialogAccepted: true } } }));
  const noGit = () => () => null;
  let facts = gather({ cwd: dir, kind: 'driver', claudeConfig: config, files, git: noGit });
  assert.equal(facts.trustedAt, dir);
  assert.equal(facts.laLanh, false);
  assert.equal(assess(facts, { now }).verdict, 'blocked');
  mkdirSync(join(files.grants, '..'), { recursive: true });
  writeFileSync(files.grants, JSON.stringify([{ folder: dir, id: 'CA1', quote: 'em tự mở phiên', at: '2026-12-01T14:00:00Z' }, { folder: dir, id: 'X', quote: '' }]));
  facts = gather({ cwd: dir, kind: 'driver', claudeConfig: config, files, git: noGit });
  assert.equal(facts.grant.id, 'CA1');

  const gatherWith = opts => gather({ ...opts, claudeConfig: config, git: noGit });
  const ran = main(['--cwd', dir, '--kind', 'critic', '--deadline', new Date(now + hour).toISOString()], { now, files, gatherWith });
  assert.equal(ran.code, 0);
  const latest = JSON.parse(readFileSync(files.latest, 'utf8'));
  assert.equal(latest[`${dir}|critic`].verdict, 'ready');
  assert.equal(readFileSync(files.log, 'utf8').trim().split('\n').length, 1);

  const rec = main(['--record', 'refused', '--cwd', dir, '--kind', 'critic', '--reason', 'guard said no'], { now, files });
  assert.equal(rec.code, 0);
  const again = main(['--cwd', dir, '--kind', 'critic'], { now: now + 60000, files, gatherWith });
  assert.equal(again.code, 1);
  assert.match(again.out.blocked.join(' '), /guard said no/);
});

test('symlinked folder is seen as a symlink', () => {
  const { root, dir, files, config } = setup();
  const link = join(root, 'link');
  symlinkSync(dir, link);
  const facts = gather({ cwd: link, kind: 'driver', claudeConfig: config, files, git: () => () => null });
  assert.equal(facts.symlink, true);
  assert.equal(facts.real, dir);
});

test('arguments and records are validated', () => {
  assert.throws(() => parseArgs(['--cwd']), /needs a value/);
  assert.throws(() => parseArgs(['--deadline', 'soon']), /ISO/);
  assert.throws(() => parseArgs(['--bogus']), /unknown option/);
  assert.deepEqual(parseArgs(['--app', 'A', '--app', 'B', '--subagents']).apps, ['A', 'B']);
  const { files } = setup();
  assert.throws(() => recordProbe({ result: 'started', cwd: '/nope-preflight', kind: 'driver', files }), /existing folder/);
  assert.throws(() => recordProbe({ result: 'started', cwd: '/', kind: 'boss', files }), /driver\|critic/);
  assert.throws(() => recordProbe({ result: 'app-granted', files }), /--app/);
  assert.throws(() => recordProbe({ result: 'app-granted', app: '   ', files }), /--app/);
  assert.throws(() => recordProbe({ result: 'app-granted', app: 'Anti', now, files }), /--kind/, 'an app check names its receiver');
  assert.throws(() => recordProbe({ result: 'app-granted', app: 'Anti', kind: 'critic', now, files }), /existing folder/);
  assert.throws(() => recordProbe({ result: 'maybe', files }), /--record/);
  const line = recordProbe({ result: 'app-granted', app: 'Anti', cwd: '/', kind: 'critic', now, files });
  assert.deepEqual([line.app, line.key], ['Anti', '/|critic']);
});
