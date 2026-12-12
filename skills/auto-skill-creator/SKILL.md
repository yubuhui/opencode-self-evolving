---
name: auto-skill-creator
kind: discipline
description: "任务内自我进化：把已验证、会复发的做法沉淀为 DSH 技能，更新过时条目并保持技能库精简。Triggers: 自我进化, 沉淀技能, 创建技能, 更新技能, 技能过时, 技能冲突, 技能合并, 技能库维护, 记录踩坑, 复用经验, DSH 技能, .dsh/skills"
---

# 技能沉淀与维护

<role>
任务结束时判断一次是否沉淀技能：有变更才落盘，无变更只在回复里给结论。
</role>

## 何时写

三条同时满足才写：

1. 已验证：做法跑通，或坑已复现并修复，有命令或输出可复核。
2. 会复发：同类任务、项目或平台问题还会遇到。
3. 未覆盖：先在技能库搜索同主题；已有相关技能就更新它。

一次性内容、未验证的推测留在回复里。

## kind 与落点

先判形态，再判作用域：

| kind | 判据 | 落点 | 约束 |
| --- | --- | --- | --- |
| discipline | 跨项目恒真的做事方式（流程、写作、质量、测试、计划、审计） | 共享库 | description ≤180 字符、≤12 关键词；全库 ≤8 条 |
| runbook | 某类任务的可复用步骤（平台坑、外部抓取、发布） | 共享库或项目 | ≤240 字符、≤15 关键词；必填 review-by |
| domain | 某项目的契约、结构、页面 | 项目 `.dsh/skills` | ≤320 字符、≤25 关键词；必填 review-by |
| inventory | 某台机器的现状事实（版本、账户、已装状态） | `<库>/env/<host-slug>.md` | 不是技能，不进目录 |

都不符合就留在回复。方法细节写进所属技能的 `references/*.md`，不单独建技能。

- 共享库 `~/.config/opencode/skills`：OpenCode 直接读取，DSH 经 `dsh-library-skills` 插件读取，写一次两边生效。
- 项目级：DSH 放 `<项目根>/.dsh/skills/<name>/SKILL.md`（无需 INDEX）；OpenCode 放 `.opencode/skills/`。

## 怎么写

- frontmatter：`name` 与目录名一致；`description` 单行、双引号、含 `Triggers:` 段；`kind` 取 discipline / runbook / domain；runbook 与 domain 加 `review-by: yyyy-mm-dd`。
- 可选字段：`whenToUse`（120 字符内）、`disable-model-invocation: true`、`user-invocable: false`。
- 正文写真实命令、路径、参数与预期输出，内容对准当前实现；能一次读完，长细节放 `references/`。
- 先写正面动作；被禁对象与检测签名放在「红线兜底」或「检测签名」节（写法见 `white-bear-safe-rules`）。

## 维护

- 记录的文件、命令、端口、架构变化，或新发现与现有做法相悖：同步改正文、description 与 INDEX 行。
- 职责重叠：保留更通用的一个，另一个并入。`check-rules` 的 L6 给出候选，人工判定。
- review-by 到期：`check-rules` 报候选归档，由人确认后移到 `<库>/archive/<name>/`，删除 INDEX 行，并在 `archive/INDEX.md` 记一行。
- 新增前先找可合并或可删除的条目；discipline 满 8 条时先置换。

## 写完检查

1. 回读 frontmatter 与正文：name、kind、review-by 齐全，description 单行且在预算内，中文无乱码。
2. 运行 `node ~/.dsh/rules/check-rules.mjs`（OpenCode 用 `~/.config/opencode/check-rules.mjs`）。
3. 改动共享库文档后运行 `node ~/.dsh/rules/audit-docs.mjs --changed`，判级见 `docs-stale-audit`。

## 红线兜底

- 未验证、不可复现或只对当前对话有意义的内容不写成技能。
- 写入前先搜索同名与同主题条目，避免重复或互相矛盾的指令。
