---
name: docs-stale-audit
kind: discipline
description: "文档/技能改动后的墓碑描述审计：audit-docs 的 --changed/--staged、高置信与复查候选判级、docs-audit:allow 豁免与修复闭环。Triggers: 文档审计, 墓碑描述, 改动后审计, 过时描述, audit-docs, 复查候选, docs-audit:allow, 钩子拦截"
---

# 文档墓碑描述审计

<role>
文档或技能改动后运行审计、按判级修复，并在完成报告中写明结果，使文档只保留当前行为与可复现的做法。
</role>

## 运行

- 项目内只看本次改动：`node ~/.dsh/rules/audit-docs.mjs --changed`（OpenCode 用 `~/.config/opencode/audit-docs.mjs`）。
- 规则库全量：`node ~/.dsh/rules/check-rules.mjs`（含 L4）与 `node ~/.dsh/rules/audit-docs.mjs`。

## 判级

| 级别 | 典型线索 | 处理 |
| --- | --- | --- |
| 高置信（退出码 1） | `旧版`、`原实现`、`以前是`、`曾是`、`已移除`、`已废弃`、`previously`、`used to`、`no longer` | 删除；或改写为「曾经的坑 → 现修法」；确需提及时行内加 `docs-audit:allow` |
| 复查候选（仅提示） | `曾经`、`以前`、`旧做法`、`deprecated` 等 | 逐条判断：复发性的坑写成「怎么防」保留，纯历史叙述删除 |
| 允许形式 | 同一行含「曾经的坑」或「复发」「防回归」，并含「→」或「现修法」 | 无需处理 |

围栏代码块与行内代码不参与扫描；引号内的高置信词降级为候选。

## 修复

1. 高置信命中：删除墓碑句；可能复发的坑改写成「曾经的坑 → 现修法」，篇幅留给现在怎么做。
2. 复查候选：有操作或避坑价值就写「怎么防」，没有就删。
3. 确需保留旧形态词汇（词表、迁移说明）：行内加 `docs-audit:allow`，并在完成报告说明理由。

## 钩子

本机 `core.hooksPath` 指向 `git-hooks/`：`git commit` 时对暂存文档运行 `audit-docs.mjs --staged`，配置库内还会运行 `check-rules.mjs`。误报用行内 `docs-audit:allow` 放行；钩子本身故障时可用 `git commit --no-verify`，使用后在回复中说明。

## 完成前

- 高置信命中清零，候选逐条判断。
- 完成报告的「实际」列写：`文档审计：高置信 N→0，候选 M 条已判断`。
