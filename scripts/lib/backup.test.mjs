// scripts/backup.sh must fail loudly and never upload a bad dump (Phase 1b spec 5.1). `docker` and
// `curl` are stand-ins that record how they were called; FAIL_ON makes a matching docker call fail.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { repoRoot } from './twenty.mjs';

const DOCKER = `#!/usr/bin/env bash
echo "$*" >>"$CALLS"
if [ -n "\${FAIL_ON:-}" ] && [[ "$*" == *"$FAIL_ON"* ]]; then exit 1; fi
case "$*" in
  "ps -q"*) printf '%b\\n' "\${CONTAINERS:-abc123}" ;;
  *" bash -s") echo dump ;;
  *" cat /tmp/crm-backup-counts-"*) echo 'core.user|1' ;;
  *" -czf - .") echo files ;;
esac
`;
const CURL = `#!/usr/bin/env bash
echo "curl-args $*" >>"$CALLS"
sed 's/^/ping /' >>"$CALLS"
`;

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'backup-test-'));
  mkdirSync(join(dir, 'bin'));
  mkdirSync(join(dir, 'backups'));
  for (const [name, text] of [['docker', DOCKER], ['curl', CURL]]) {
    writeFileSync(join(dir, 'bin', name), text);
    chmodSync(join(dir, 'bin', name), 0o755);
  }
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(env = {}) {
  const result = spawnSync('bash', [join(repoRoot, 'scripts', 'backup.sh')], {
    encoding: 'utf8',
    env: {
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
      CALLS: join(dir, 'calls'),
      BACKUP_ENV_FILE: join(dir, 'none'),
      BACKUP_DIR: join(dir, 'backups'),
      BACKUP_S3_ENDPOINT: 'https://storage.test',
      BACKUP_S3_BUCKET: 'bucket',
      BACKUP_S3_ACCESS_KEY_ID: 'the-key-id',
      BACKUP_S3_SECRET_ACCESS_KEY: 'the-secret-key',
      BACKUP_PING_URL: 'https://monitor.test/the-job',
      ...env,
    },
  });
  const calls = existsSync(join(dir, 'calls')) ? readFileSync(join(dir, 'calls'), 'utf8') : '';
  return { status: result.status, output: result.stdout + result.stderr, calls, kept: readdirSync(join(dir, 'backups')) };
}
const uploaded = (calls) => calls.includes(' copy /data ');
const OLD = '2026-01-01T023000Z';
const RECENT = '2026-01-20T023000Z';
function existing(name, ageDays) {
  const path = join(dir, 'backups', name);
  mkdirSync(path);
  const when = new Date(Date.now() - ageDays * 24 * 60 * 60 * 1000);
  utimesSync(path, when, when);
}

test('a good run uploads, verifies the copy, tells the monitor, and deletes only old backups', () => {
  existing(OLD, 15);
  existing(RECENT, 13);
  existing('someone-elses-folder', 100);
  const { status, output, calls, kept } = run();
  assert.equal(status, 0, output);
  assert.ok(calls.indexOf(' copy /data ') < calls.indexOf(' check /data '));
  assert.match(calls, /^ping url = "https:\/\/monitor\.test\/the-job"$/m);
  assert.ok(!kept.includes(OLD));
  assert.ok(kept.includes(RECENT) && kept.includes('someone-elses-folder'));
  assert.equal(kept.length, 3);
});

test('no secret is printed or put on a command line', () => {
  const { output, calls } = run();
  const commandLines = calls.split('\n').filter((l) => !l.startsWith('ping ')).join('\n');
  for (const secret of ['the-key-id', 'the-secret-key', 'the-job']) {
    assert.ok(!output.includes(secret) && !commandLines.includes(secret), secret);
  }
});

for (const [what, failOn] of [
  ['the dump fails', 'bash -s'],
  ['pg_restore cannot list the dump', 'pg_restore -l'],
  ['the dump is damaged further in', 'pg_restore -f /dev/null'],
  ['the uploaded files cannot be archived', '-czf - .'],
  ['the archive cannot be read', '-tzf -'],
]) {
  test(`when ${what}, nothing is uploaded or kept, and the monitor hears of a failure`, () => {
    const { status, calls, kept, output } = run({ FAIL_ON: failOn });
    assert.notEqual(status, 0);
    assert.ok(!uploaded(calls));
    assert.deepEqual(kept, []);
    assert.match(calls, /^ping url = ".*\/the-job\/fail"$/m);
    assert.match(output, /FAILED/);
  });
}

for (const step of [' copy /data ', ' check /data ']) {
  test(`when the off-server${step.replace('/data ', '')}fails, the run fails and old backups stay`, () => {
    existing(OLD, 15);
    const { status, calls, kept } = run({ FAIL_ON: step });
    assert.notEqual(status, 0);
    assert.match(calls, /\/the-job\/fail"$/m);
    assert.ok(kept.includes(OLD));
    assert.equal(kept.length, 2, 'the new backup is kept on this machine');
  });
}

test('missing settings, or two databases to choose from, stop the run and are reported', () => {
  const noKey = run({ BACKUP_S3_BUCKET: '' });
  assert.notEqual(noKey.status, 0);
  assert.match(noKey.output, /BACKUP_S3_BUCKET is not set/);
  assert.match(noKey.calls, /the-job\/fail/);
  const two = run({ CONTAINERS: 'abc\\ndef' });
  assert.notEqual(two.status, 0);
  assert.match(two.output, /set CRM_PROJECT/);
});

test('without a monitor the run works, and says nobody is told of failures', () => {
  const { status, output, calls } = run({ BACKUP_PING_URL: '' });
  assert.equal(status, 0);
  assert.match(output, /BACKUP_PING_URL is not set/);
  assert.ok(!calls.includes('curl-args'));
});
