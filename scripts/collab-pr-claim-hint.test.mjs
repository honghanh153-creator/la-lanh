import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./collab-pr-claim.mjs', import.meta.url));

// 20.12.2026: two lines edited PRs without a claim because `{"reason":"session-id"}` did not say what to set.
test('L121 (claim hint): a claim without a usable LA_LANH_SESSION says what to set and claims nothing', () => {
  const env = { ...process.env, LA_LANH_COLLAB_HOME: mkdtempSync(join(tmpdir(), 'claim-hint-')) };
  delete env.LA_LANH_SESSION;
  for (const bad of [undefined, 'ab', 'tên có dấu cách']) {
    const run = spawnSync(process.execPath, [script, '--claim', '99999'], { env: bad === undefined ? env : { ...env, LA_LANH_SESSION: bad }, encoding: 'utf8' });
    const out = JSON.parse(run.stdout);
    assert.equal(out.ok, false);
    assert.equal(out.reason, 'session-id');
    assert.match(out.hint, /LA_LANH_SESSION=<tên line>/);
    assert.equal(run.status, 3);
  }
  const ok = spawnSync(process.execPath, [script, '--claim', '99999'], { env: { ...env, LA_LANH_SESSION: 'l9-quy-trinh' }, encoding: 'utf8' });
  assert.notEqual(JSON.parse(ok.stdout).reason, 'session-id', 'a valid name passes the session check');
});
