// check-rules.mjs L8（常驻规则体量上限 / DSH 用户级副本一致 / --sync-dsh）回归测试。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CONFIG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = path.join(CONFIG_ROOT, 'check-rules.mjs');
const AUDIT = path.join(CONFIG_ROOT, 'audit-docs.mjs');
const tmp = (label) => fs.mkdtempSync(path.join(os.tmpdir(), `check-rules-l8-${label}-`));

// 最小可体检的规则库：INDEX 为空表，AGENTS 为指定内容。
const seed = (root, { agents = 'A\n', dshAgents } = {}) => {
  fs.mkdirSync(path.join(root, 'skills'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'skills', 'INDEX.md'),
    '# Skills Index\n\n## 行为纪律（discipline）\n\n| Skill | Kind | Description |\n|---|---|---|\n',
    'utf8',
  );
  fs.writeFileSync(path.join(root, 'AGENTS.md'), agents, 'utf8');
  if (dshAgents !== undefined) {
    fs.mkdirSync(path.join(root, 'dsh'), { recursive: true });
    fs.writeFileSync(path.join(root, 'dsh', 'AGENTS.md'), dshAgents, 'utf8');
  }
};

// 默认根模式：把脚本复制进临时库，使默认根指向临时库；DSH 与 Agents 目录也指向临时位置。
const defaultRootLibrary = ({ libraryDsh, homeDsh }) => {
  const lib = tmp('lib');
  const home = tmp('home');
  const agentsHome = tmp('agents');
  fs.copyFileSync(CHECK, path.join(lib, 'check-rules.mjs'));
  fs.copyFileSync(AUDIT, path.join(lib, 'audit-docs.mjs'));
  seed(lib, { dshAgents: libraryDsh });
  if (homeDsh !== undefined) fs.writeFileSync(path.join(home, 'AGENTS.md'), homeDsh, 'utf8');
  const env = { ...process.env, DSH_HOME: home, DSH_AGENTS_HOME: agentsHome };
  return { lib, home, env, script: path.join(lib, 'check-rules.mjs') };
};

test('L8：AGENTS.md 超过上限即失败', () => {
  const root = tmp('cap');
  seed(root, { agents: 'x'.repeat(2001) });
  const run = spawnSync(process.execPath, [CHECK, root], { encoding: 'utf8' });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /L8 常驻规则超限：AGENTS\.md 2001\/2000/);
});

test('L8：常驻规则在上限内通过', () => {
  const root = tmp('ok');
  seed(root, { agents: 'x'.repeat(1900), dshAgents: 'y'.repeat(1400) });
  const run = spawnSync(process.execPath, [CHECK, root], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /L8 常驻: 0 问题/);
});

test('L8：DSH 用户级副本与库内不一致时失败，--sync-dsh 备份旧副本后同步', () => {
  const { home, env, script } = defaultRootLibrary({ libraryDsh: 'v2\n', homeDsh: 'v1\n' });
  const before = spawnSync(process.execPath, [script], { encoding: 'utf8', env });
  assert.equal(before.status, 1, before.stdout + before.stderr);
  assert.match(before.stdout, /L8 DSH 用户级规则未同步/);

  const sync = spawnSync(process.execPath, [script, '--sync-dsh'], { encoding: 'utf8', env });
  assert.match(sync.stdout, /已同步/);
  assert.equal(fs.readFileSync(path.join(home, 'AGENTS.md'), 'utf8'), 'v2\n');
  const backups = fs.readdirSync(home).filter((name) => name.startsWith('AGENTS.md.bak-'));
  assert.equal(backups.length, 1, 'the previous copy must be backed up');
  assert.equal(fs.readFileSync(path.join(home, backups[0]), 'utf8'), 'v1\n');

  const after = spawnSync(process.execPath, [script], { encoding: 'utf8', env });
  assert.equal(after.status, 0, after.stdout + after.stderr);
});

test('--sync-dsh：~/.dsh 不存在时跳过，不创建目录', () => {
  const { env, script } = defaultRootLibrary({ libraryDsh: 'v2\n' });
  const missing = path.join(tmp('nohome'), 'dsh-absent');
  const run = spawnSync(process.execPath, [script, '--sync-dsh'], {
    encoding: 'utf8',
    env: { ...env, DSH_HOME: missing },
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /跳过/);
  assert.equal(fs.existsSync(missing), false);
});
