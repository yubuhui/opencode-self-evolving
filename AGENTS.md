<!-- auto-skill-creator -->
## 自我进化（任务内沉淀）

- 任务结束时判断一次：做法已验证、会复发、现有技能未覆盖，三者同时满足才沉淀为技能。先判形态（discipline / runbook / domain / inventory），再判落点（共享库或项目级）。
- 写前先搜 `.opencode/skills/INDEX.md` 与共享库，优先更新已有条目。细则见全局技能 `auto-skill-creator`。
- 有沉淀时用一行说明「技能维护：新增/更新 X」。
<!-- auto-skill-creator -->

<!-- powershell-utf8-safety -->
## 中文文件写入

- 含中文的文本文件用 Write / Edit 工具写改（UTF-8）；命令行确需写文件时用不带 BOM 的 UTF-8 API。`.vbs` 按 GBK/ANSI 保存。细则见 `powershell-utf8-safety`。
<!-- powershell-utf8-safety -->

<!-- phased-refactor-and-report -->
## 大型改造

- 涉多文件、多模块或高风险的改造：先拆阶段，每阶段可独立测试、提交、回滚；按 实现 → 验证 → 提交 推进。
- 大型改造的收尾报告包含：原状、计划、实际、偏差原因、验收指引。小改动一句话说明结果即可。细则见 `phased-refactor-and-report`。
<!-- phased-refactor-and-report -->

<!-- test-verification -->
## 测试与验收

- 先跑与改动直接相关的检查（相关测试、构建、实际操作），再按风险补充；每项检查说明依据。
- 结论只写实际执行过的内容，未执行的标为未验证。专项方法见 `test-verification`。
<!-- test-verification -->

<!-- quality-baseline -->
## 代码质量

- 五项原则：结构清晰、升级维护方便、界面统一、操作一致、动效合适；抽象与当前需求相称。主观视觉与体验交人工验收。细则见 `quality-baseline`。
<!-- quality-baseline -->

<!-- docs-current-state-only -->
## 文档与规则

- 文档只写当前行为与可复现的做法；踩过的坑写成「曾经的坑 → 现修法」。
- 文档或技能改动后运行 `node ~/.config/opencode/audit-docs.mjs --changed` 检查墓碑描述（判级见 `docs-stale-audit`）；规则库改动后运行 `node check-rules.mjs`。
<!-- docs-current-state-only -->
