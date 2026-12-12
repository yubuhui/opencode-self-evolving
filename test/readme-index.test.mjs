// README 核心技能表与 skills/INDEX.md 对齐：表中每个技能都必须存在于 INDEX；README 不得再要求 ~/.dsh/skills 链接。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const index = fs.readFileSync(path.join(ROOT, 'skills', 'INDEX.md'), 'utf8');

const indexNames = new Set(
  index
    .split('\n')
    .map((line) => /^\|\s*([a-z0-9-]*[a-z][a-z0-9-]*)\s*\|/.exec(line)?.[1])
    .filter(Boolean),
);
const coreSection = readme.slice(readme.indexOf('## 核心技能'), readme.indexOf('## 自定义'));
const coreNames = [...coreSection.matchAll(/^\|\s*\*\*([a-z0-9-]+)\*\*\s*\|/gm)].map((match) => match[1]);

test('README 核心技能表非空，且每个技能都存在于 INDEX', () => {
  assert.ok(coreNames.length >= 5, `core skill table should list the core skills, found ${coreNames.length}`);
  const missing = coreNames.filter((name) => !indexNames.has(name));
  assert.deepEqual(missing, [], `README lists skills missing from INDEX: ${missing.join(', ')}`);
});

test('README 不再要求创建 ~/.dsh/skills 链接', () => {
  assert.doesNotMatch(readme, /ln -s \S+ \S*\.dsh\/skills\b/);
  assert.doesNotMatch(readme, /Junction -Path "[^"\n]*\.dsh\\skills"/);
});
