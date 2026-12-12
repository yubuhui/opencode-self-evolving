# OpenCode Self-Evolving System + Dev Standards

[![CI](https://github.com/yubuhui/opencode-self-evolving/actions/workflows/ci.yml/badge.svg)](https://github.com/yubuhui/opencode-self-evolving/actions/workflows/ci.yml)
[![skills.sh](https://skills.sh/b/yubuhui/opencode-self-evolving)](https://skills.sh/yubuhui/opencode-self-evolving)

> **English** · [中文](#中文)

A configuration kit that turns [opencode](https://opencode.ai) into a **self-improving agent** with **built-in engineering standards**. Install it and opencode will:

- **Learn automatically** — when a verified solution, pitfall, or pattern is likely to recur and no skill covers it, it writes a reusable *skill* and registers it.
- **Self-maintain** — keeps skills in sync with the codebase and detects conflicts (index drift / overlapping responsibilities / contradicting rules).
- **Enforce standards** — every project inherits a quality baseline, phased refactoring for large changes, safe file-encoding, plan review for norm changes, and a lightweight testing gate.

## Why it's different

Most setups ship a fixed prompt. This kit is a **meta-layer on top of opencode's skill system**: it teaches opencode *how to build its own tooling*, then adds subagent-driven planning and automated checks where a change needs them.

## Architecture

```mermaid
flowchart LR
  T[Task] --> V[test-verification<br/>direct path first, then risk-based checks]
  T -->|large change| E[phased-refactor-and-report<br/>implement → verify → commit]
  T -->|norm or skill-system change| P[plan-review<br/>subagent plan + checklist review]
  P -->|fail, max 2 rounds| P
  P -->|approved| E
  E --> V
  V -->|done| D[Done]
  D --> L[auto-skill-creator<br/>learn only if verified, recurring, uncovered]
  L --> T
```

## Install

**Install just the skills — open format, works with any agent** (e.g. opencode / Claude Code / Codex / Cursor):

```bash
# opencode
npx skills add yubuhui/opencode-self-evolving -a opencode -g
# or any other agent (Claude Code, Codex, Cursor, ...)
npx skills add yubuhui/opencode-self-evolving -a claude-code -a codex -a cursor -g
```

> The skills are plain `SKILL.md` files following the open [Agent Skills](https://agentskills.io) spec, so they work across agents. If you only want the skills, you don't need opencode at all.

**Full kit for opencode (skills + AGENTS.md discipline + safety permission rules):**

```bash
curl -fsSL https://raw.githubusercontent.com/yubuhui/opencode-self-evolving/main/install.sh | bash
```

Windows (PowerShell) — one line, from anywhere:

```powershell
iex (irm https://raw.githubusercontent.com/yubuhui/opencode-self-evolving/main/install.ps1)
```

The kit installs into `~/.config/opencode/` (AGENTS.md + skills + a minimal `opencode.json` with destructive-command safety rules). **Your model / API key is configured through opencode itself** (`opencode auth login` or your own provider setup) — **this kit never touches it**. Then **restart opencode**.

## Use with DeepSeek Harness (DSH)

The same rules and skills work in DeepSeek Harness. DSH loads user-global instructions from `~/.dsh/AGENTS.md`, reads the shared library through the `dsh-library-skills` plugin, and discovers `~/.agents/skills` and project `.dsh/skills`.

1. Install the kit as above (it lands in `~/.config/opencode/`).
2. Sync the DSH rules: `node check-rules.mjs --sync-dsh` copies `dsh/AGENTS.md` to `~/.dsh/AGENTS.md` (an existing file is backed up first; `~/.dsh` must exist). On Windows the target is `%USERPROFILE%\.dsh\AGENTS.md`.
3. Point DSH at the shared library:
   - macOS/Linux: `ln -s ~/.config/opencode ~/.dsh/rules`. The shared skills are registered through the `dsh-library-skills` plugin, so no `~/.dsh/skills` link is needed.
   - Windows: `New-Item -ItemType Junction -Path "$env:USERPROFILE\.dsh\rules" -Target "$env:USERPROFILE\.config\opencode"`. No `skills` junction is needed; the `dsh-library-skills` plugin registers the shared skills.
4. Start a new DSH session. `~/.dsh/AGENTS.md` is loaded every session, skills appear in the session catalog, and the rule self-check runs with `node ~/.dsh/rules/check-rules.mjs`.

> DSH also supports project-level `.dsh/skills` and the shared `~/.agents/skills` root; the `SKILL.md` files here follow the same open format.

## Verify

```bash
npm test   # check-rules.mjs: L1 index / L2 white-bear / L3 mojibake / L4 doc tombstones / L5 kind+budget / L6 trigger overlap / L7 redline conflict / L8 always-on budget + DSH copy drift + node --test
```

## License

MIT

---

# 中文

## OpenCode 自我进化系统 + 开发规范

一套让 opencode 拥有 **自我进化能力** 和 **内置开发规范** 的全局配置。

装上之后，opencode 会：
- **自动学习**：每解决一个难题、踩过一个坑、发现一个可复用模式，自动沉淀为技能（skill）。
- **自动维护**：技能与代码库同步更新；索引一致、白熊写法、乱码、文档墓碑、kind 与 catalog 预算由 `npm test` 自动检查，触发词交集（职责重叠）与红线段落相斥给候选提醒、人工判定。
- **自动遵循规范**：所有项目默认遵守质量底线、大型改造分阶段、写文件编码安全三条纪律。

## 它是什么

opencode 支持从全局配置目录加载 `skills/` 下的技能和 `AGENTS.md` 里的 always-on 指令。本仓库就是一套**以「技能」为核心的自进化机制**：

```
你完成任务
  └─> 沉淀：把踩过的坑 / 用过的命令 / 摸清的架构写成 SKILL.md
        └─> 索引：登记进 skills/INDEX.md
              └─> 生效：opencode 下次自动加载新技能，你越用越快
                    └─> 维护：技能过时/冲突时自动检测并修正
```

## 目录结构

```
opencode-self-evolving/
├── AGENTS.md                       # 全局 always-on 指令（6 个核心块）
├── check-rules.mjs                 # 规则体检脚本（L1 索引 / L2 白熊 / L3 乱码 / L4 文档墓碑 / L5 结构预算 / L6 职责重叠 / L7 红线相斥 / L8 常驻预算与 DSH 副本）
├── audit-docs.mjs                  # 文档墓碑扫描器（--changed / --staged）
├── package.json                    # npm test = check-rules (L1-L8) + node --test
├── test/                           # 规则工具单测（node --test）
├── git-hooks/                      # 可选：全局 pre-commit 文档审计（默认不启用）
├── skills/
│   ├── INDEX.md                    # 技能索引
│   ├── auto-skill-creator/         # ★ 自我进化核心：自动创建/更新/合并技能
│   ├── quality-baseline/           # 开发质量底线（五项互相约束）
│   ├── docs-stale-audit/           # 改动后文档审计闭环
│   ├── phased-refactor-and-report/ # 大型改造分阶段 + 完成报告
│   ├── plan-review/                # 计划复核：子代理出计划 + 硬清单门禁
│   ├── test-verification/          # 测试总控（界面/场景方法在 references/）
│   ├── white-bear-safe-rules/      # 规则写作：白熊安全三原则
│   └── powershell-utf8-safety/     # 写文件编码安全（防中文乱码）
├── env/                            # 环境档案（本机事实，本地留档不入库）
├── archive/                        # 退役技能留档（本地留档不入库）
├── dsh/AGENTS.md                   # DSH 用户级全局规则（可选安装）
├── opencode.json.example           # 配置模板（密钥留空，需自己填）
├── install.sh                      # macOS/Linux 一行式安装（curl | bash）
├── install.ps1                     # Windows 一键安装
└── .gitignore
```

## 安装

**只用技能（开放格式，任意 agent 都能用）：**

```bash
# opencode
npx skills add yubuhui/opencode-self-evolving -a opencode -g
# 或其他 agent（Claude Code / Codex / Cursor …）
npx skills add yubuhui/opencode-self-evolving -a claude-code -a codex -a cursor -g
```

> 说明：这些技能是标准 `SKILL.md`（[Agent Skills](https://agentskills.io) 开放规范），跨 agent 通用。只想要技能的话，**不装 opencode 也能用**。

**完整套件（面向 opencode：技能 + AGENTS.md 纪律 + 安全权限规则）：**

```bash
curl -fsSL https://raw.githubusercontent.com/yubuhui/opencode-self-evolving/main/install.sh | bash
```

### Windows（PowerShell）—— 一行式，任意目录都行

```powershell
iex (irm https://raw.githubusercontent.com/yubuhui/opencode-self-evolving/main/install.ps1)
```

脚本会：
1. 拷贝 `AGENTS.md`（已有则先备份为 `.bak-时间戳`）。
2. 拷贝 `skills/` 到 `~/.config/opencode/skills/`。
3. 安装自检工具（`check-rules.mjs`、`audit-docs.mjs`、`test/`、`package.json`、`dsh/AGENTS.md`，`npm test` 可自检 L1-L8 + 单测）；`git-hooks/` 一并拷贝但默认不启用。
4. 若无 `opencode.json` 则创建（**仅安全权限规则**）；已有则跳过，不覆盖你的配置。

> **模型 / API key 由 opencode 自己配置**（`opencode auth login` 或你自己的 provider 设置），**本套件完全不涉及**。安装完成后**重启 opencode** 即生效。

## DSH（DeepSeek Harness）支持

同一套规则和技能也能用于 DSH。DSH 会加载用户级 `~/.dsh/AGENTS.md`，共享技能库通过 `dsh-library-skills` 插件注册，并发现 `~/.agents/skills` 与项目 `.dsh/skills`。

1. 先按上面的方式安装套件（落在 `~/.config/opencode/`）。
2. 同步 DSH 规则：`node check-rules.mjs --sync-dsh` 把 `dsh/AGENTS.md` 复制到 `~/.dsh/AGENTS.md`（已有文件先备份，需要 `~/.dsh` 目录存在）；Windows 目标为 `%USERPROFILE%\.dsh\AGENTS.md`。
3. 让 DSH 看到共享库：
   - macOS/Linux：`ln -s ~/.config/opencode ~/.dsh/rules`；共享技能库由 `dsh-library-skills` 插件注册，无需 `~/.dsh/skills` 链接。
   - Windows：`New-Item -ItemType Junction -Path "$env:USERPROFILE\.dsh\rules" -Target "$env:USERPROFILE\.config\opencode"`；无需 `skills` 链接（共享技能库由 `dsh-library-skills` 插件注册）。
4. 新开 DSH 会话：`~/.dsh/AGENTS.md` 每轮加载，技能出现在会话目录里；自检命令 `node ~/.dsh/rules/check-rules.mjs`。

> DSH 也支持项目级 `.dsh/skills` 和共享根 `~/.agents/skills`，这里的 `SKILL.md` 采用同一开放格式，可直接复用。

## 体验「自我进化」

1. 随便做一个稍有难度的任务（修 bug、搭功能、排查环境问题）。
2. 完成后 opencode 会把这次的经验写成 `.opencode/skills/{名称}/SKILL.md` 并登记进 `INDEX.md`。
3. 下次遇到类似问题，它自动调用技能，越用越快、越用越准。

> 提示：技能**默认建在当前项目** `.opencode/skills/`（只对该项目生效）；仅当它是「通用纪律/红线/跨语言平台」或「已在 2+ 个互不相干项目复用」时，才**提升到全局** `~/.config/opencode/skills/`。项目专属踩坑（某项目的库/构建链/脚本）禁止进全局，以免污染所有项目的上下文。

## 核心技能

| 技能 | 作用 |
|------|------|
| **auto-skill-creator** | 自我进化核心。何时建技能、怎么写、怎么同步过时技能、怎么检测冲突（索引一致/白熊/乱码/墓碑/预算自动，触发词交集与红线相斥提醒后人工判定） |
| **quality-baseline** | 五项质量底线：结构清晰 / 升级维护方便 / 界面统一 / 操作一致 / 动效合适。互相约束，先找两全方案，再取舍 |
| **phased-refactor-and-report** | 大型改造拆阶段（实现→验证→提交），失败可独立回滚；大型改造完成后报告 原状/计划/实际/偏差原因/验收指引（用户界面操作步骤） |
| **plan-review** | 涉规范、红线或技能体系的改动先由子代理出《开发计划》并落盘，主进程按清单复核通过后执行（退回重出上限 2 轮）；普通大型改造走 DSH plan mode |
| **test-verification** | 从直接路径与已知缺陷起步，先跑直接相关的检查，再按风险追加；用实际运行结果判定完成 |
| **white-bear-safe-rules** | 写规则/规范时遵循白熊安全三原则：禁令必配正面替代、行为指令与诊断信息分离、正面先行红线兜底 |
| **powershell-utf8-safety** | Windows 写含中文文件必须用 UTF-8（PowerShell 默认 ANSI/GBK 会破坏中文），附乱码检测签名 |

完整清单与各技能的 kind 见 `skills/INDEX.md`。

## 自定义

- 想加自己的规范：在 DSH 中用 `skill_scaffold` 工具新建，它校验 kind、预算、触发词重叠，并登记 INDEX；手动新建时参考现有技能的 frontmatter（`name`、`kind`、`description` 带 `Triggers:`；runbook 另需 `review-by`）。opencode 会自动加载。
- 想改默认纪律：直接编辑对应 SKILL.md 或 AGENTS.md 里的段落。
- 技能冲突时：先看 `check-rules.mjs` 的 L6/L7 候选，再人工判定合并或改写。

## 安全说明

- 本仓库只含占位符，无任何真实 API Key / 密钥。
- 请勿把你的 `opencode.json`（含密钥）提交到公开仓库。

## License

MIT