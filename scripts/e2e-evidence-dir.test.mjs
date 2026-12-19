// L116 (#1294): an e2e spec must never write its screenshots into a tracked docs/reviews folder by
// default. A clone check runs the e2e suite and fails when the tree is dirty afterwards, so one
// spec writing there made every author check run in local mode fail (night of 19.12.2026).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const e2eDir = join(root, 'apps/web/tests/e2e');
const specs = readdirSync(e2eDir).filter(name => name.endsWith('.spec.ts'));

// Code lines only: a comment may name the evidence folder, a path in code may not.
const codeLines = text => text.split('\n').filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line));

test('L116 (#1294): no e2e spec builds a path into docs/reviews in code; the evidence-dir helper is the only way', () => {
  assert.ok(specs.length > 5, 'the scan found the specs');
  // One spec READS committed captures from docs/reviews (its input); it writes only under SHOTS,
  // which comes from evidenceDir() (checked in the next test).
  const readsCommittedCaptures = new Set(['student-groups-real-output-1123.spec.ts']);
  const bad = specs.filter(name => !readsCommittedCaptures.has(name)).filter(name => codeLines(readFileSync(join(e2eDir, name), 'utf8')).some(line => /docs\/reviews|["']docs["']\s*,\s*["']reviews["']/.test(line)));
  assert.deepEqual(bad, [], `these specs write into docs/reviews directly: ${bad.join(', ')}; use evidenceDir() from ./evidence-dir`);
});

test('L116 (#1294): evidenceDir() points outside the repository unless writing is asked for', async () => {
  const { evidenceDir } = await import(join(e2eDir, 'evidence-dir.ts'));
  const tracked = join(root, 'docs/reviews');
  const plain = evidenceDir('2026-12-17-locked-reason-1243', {});
  assert.ok(!plain.startsWith(root), `default goes outside the repo, got ${plain}`);
  assert.ok(plain.endsWith('2026-12-17-locked-reason-1243'));
  assert.equal(evidenceDir('x', { LA_LANH_E2E_EVIDENCE_DIR: '/scratch/e2e' }), '/scratch/e2e/x');
  assert.equal(evidenceDir('x', { LA_LANH_E2E_EVIDENCE: 'write' }), join(tracked, 'x'), 'writing to the tracked folder needs the explicit word');
  assert.ok(!evidenceDir('x', { LA_LANH_E2E_EVIDENCE: 'yes' }).startsWith(root), 'any other value is not the explicit word');
});

test('L116 (#1294): every spec that takes screenshots into an evidence folder uses the helper', () => {
  const users = specs.filter(name => /evidenceDir\(/.test(readFileSync(join(e2eDir, name), 'utf8')));
  assert.deepEqual(users.sort(), ['locked-reason-1243.spec.ts', 'no-birth-time-cards.spec.ts', 'student-groups-real-output-1123.spec.ts', 'week-note.spec.ts']);
});

test('L116 (#1294): the spec that reads committed captures writes its screenshots only under the helper folder', () => {
  const text = readFileSync(join(e2eDir, 'student-groups-real-output-1123.spec.ts'), 'utf8');
  const shots = codeLines(text).filter(line => /page\.screenshot\(/.test(line));
  assert.ok(shots.length >= 2, 'the spec still takes screenshots');
  for (const line of shots) assert.match(line, /path:\s*resolve\(SHOTS,/, `a screenshot path must start from SHOTS: ${line.trim().slice(0, 80)}`);
  assert.match(text, /const SHOTS = .*evidenceDir\(/);
});
