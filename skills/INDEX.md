# Skills Index

> `kind` 取值：`discipline`（行为纪律，常驻、上限 8 条、不过期）· `runbook`（操作规程，常驻限长、必填 `review-by`）· `domain`（领域契约，放项目根）· `inventory`（环境档案，**不是技能**，放 `env/<host>.md`，不进本索引）。
> 预算口径：`description` 整串（含 `Triggers:`）字符数与关键词数，由 `check-rules.mjs` 的 L5 把关；中文显示名只在此处和文档里使用，frontmatter 只写英文 kind 值。

## 行为纪律（discipline）

| Skill | Kind | Description |
|---|---|---|
| auto-skill-creator | discipline | 任务内自我进化：把已验证、会复发的做法沉淀为 DSH 技能，更新过时条目并保持技能库精简 |
| docs-stale-audit | discipline | 文档/技能改动后的墓碑描述审计闭环：audit-docs.mjs --changed/--staged、判级与豁免、git 钩子拦截 |
| phased-refactor-and-report | discipline | 大型改造分阶段、阶段提交可回滚；大型改造的完成报告（原状、计划、实际、偏差原因、验收指引） |
| plan-review | discipline | 涉规范、红线或技能体系的改造：子代理出计划，主代理按清单复核后再执行；普通大型改造走 DSH plan mode |
| powershell-utf8-safety | discipline | 写/改含中文文件一律用 Write/Edit（UTF-8）；命令行写文件用显式 UTF-8 API，乱码检测签名见技能 |
| quality-baseline | discipline | 通用质量五原则：结构清晰、升级维护方便、界面统一、操作一致、动效合适；契约客观核对，主观体验交人工 |
| test-verification | discipline | 测试总控：从直接路径与已知缺陷起步，按风险追加检查，用实际运行结果判定完成；方法见 references |
| white-bear-safe-rules | discipline | 白熊安全规则写作：禁令必配正面替代、行为指令与检测信息分离、正面先行红线兜底 |

## 操作规程（runbook）

| Skill | Kind | Description |
|---|---|---|
| android-apk-download-verify | runbook | 下载安卓 APK 并核验完整性：豌豆荚 /download/dot 302 直链、AXML 包名版本、apksig 扁平 chunk v2 摘要 + openssl 验签 |
| dsh-turn-failure-diagnosis | runbook | DeepSeek Harness 每轮立即失败排查：解压 session.v4.jsonl.zstd 读 turn/end 错误，修 persona 里非法的 {{cwd}} 等提示词变量 |
| git-branch-consolidation | runbook | Git 分支合并/清理安全流程：脏工作区用 branch -f 快进而非 checkout+merge、线性链判定、删 worktree 前验干净 |
| opencode-oauth-context-cap | runbook | OpenCode V2 ChatGPT OAuth 上下文限额排查：/api/model 看生效 400k/272k，区分客户端目录与官方百万规格、端点真实能力 |
| opencode-share-kit | runbook | 将 opencode 自我进化/开发规范配置打包成可分享仓库（脱敏密钥 + 安装脚本 + README） |
| windows-openssh-server | runbook | 在 Windows（含家庭版）真正跑起 OpenSSH 服务端并可被其它设备登录：DISM 装能力绕开 0x80040154、服务 1067 按 SYSTEM 上下文主机密钥 ACL 定位、计划任务+.cmd wrapper 替代服务、客户端填写与「端口监听+认证应答」验证证据 |
| dsh-headless-scheduled-task | runbook | 用 dsh headless + Windows 计划任务做无人值守定时检索：自备 DEEPSEEK_API_KEY、cmd 重定向避开 PS 原生 stderr 报错、StartWhenAvailable 补跑并校验产物 |
| dsh-ui-plugin-host-bridge | runbook | 工作区 bundle 的客户端 UI 插件：自定义 webServer 路由送 Host 数据（手写 bundle 用不了 Typert Remote）、slot 落位表、无 React 环境的渲染验证 |
| dsh-mcp-server-wiring | runbook | 把远程或本地 MCP 服务器接进 DSH：连接器标签 / 服务器行两种落点、凭据 refs 存 token、按 schema 体积挑端点、子代理验证工具注册。 |
| dsh-desktop-update-feed-diagnosis | runbook | 排查 DSH 桌面端检查更新拿不到新版本：对齐 settings.json 渠道、app-update.yml 与 nightly/stable feed 内容、CDN 安装包是否已上传，并与 npm CLI 版本区分 |
