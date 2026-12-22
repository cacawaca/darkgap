import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/darkgap.js', import.meta.url));

test('command line', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'darkgap-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', cwd: dir });
  assert.equal(run().status, 2, 'an empty folder');

  writeFileSync(join(dir, 'тема.css'), '\uFEFF:root { --bg: #fff }\r\n');
  assert.equal(run().status, 0);
  assert.match(run().stdout, /No second theme/);

  const css = '\uFEFF:root { --bg: #fff; --card: #fff; --brand: #2b72e5 }\r\n.dark { --bg: #000 }\r\n';
  writeFileSync(join(dir, 'тема.css'), css);
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'node_modules', 'x.css'), '.x { background: #fff }');
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /тема\.css\n +1 +variable +--card[^]*2 gaps in the dark theme/);
  assert.doesNotMatch(result.stdout, /note|x\.css/);
  assert.match(run('--all').stdout, /note +--brand/);
  assert.equal(JSON.parse(run('--json', '--only', 'color-scheme').stdout).findings.length, 1);
  assert.equal(run('--only', 'sync').status, 0);
  assert.equal(readFileSync(join(dir, 'тема.css'), 'utf8'), css);

  for (const args of [['--nope'], ['missing'], ['--only', 'colour']]) {
    const { status, stderr } = run(...args);
    assert.equal(status, 2, args.join(' '));
    assert.ok(stderr);
    assert.doesNotMatch(stderr, /\n\s+at /);
  }
  assert.equal(run('--help').status, 0);
  assert.match(run('--version').stdout, /^\d+\.\d+\.\d+\n$/);
});
