---
name: dsh-headless-scheduled-task
description: "用 dsh headless + Windows 计划任务做无人值守定时检索：自备 DEEPSEEK_API_KEY、cmd 重定向避开 PS 原生 stderr 报错、StartWhenAvailable 补跑并校验产物。Triggers: 定时任务, 自动检索, dsh headless, Windows 计划任务, schtasks, DEEPSEEK_API_KEY, 每日报告"
whenToUse: "用户要求 DSH 每天/定时自动执行一次任务（检索、汇总、出报告）时。"
kind: runbook
review-by: 2027-06-30
---

# DSH headless 定时任务（Windows）

## 适用条件

- 用户要 DSH 每天/定时无人值守执行一次检索、汇总、出报告。
- Windows 本机、DSH 已安装，且 `~/.dsh/.credentials.yaml` 的 `refs:` 里有 `DEEPSEEK_API_KEY`。

## 步骤

1. 建自动化目录（如 `<工作区>\automations\<name>`）：`prompt.md`（任务说明，含 `{{date}}` / `{{start}}` 占位）、`run.ps1`、`reports/`、`state/`、`logs/`。
2. `run.ps1` 关键点（已验证）：
   - headless profile 的 `credentials` 插件是 disabled，不能靠凭据服务取 key；运行时从 `~/.dsh/.credentials.yaml` 按 `^\s{2}DEEPSEEK_API_KEY:\s*(\S+)` 读出来注入子进程环境 `$env:DEEPSEEK_API_KEY`。
   - 提示词写成 UTF-8 无 BOM 的临时文件，用 `System.Diagnostics.ProcessStartInfo` 启动
     `cmd.exe /d /c ""<dsh.cmd>" headless --approval-policy never < prompt.txt > out.log 2>&1"`，
     让 cmd 负责重定向、PowerShell 只读进程退出码（PS 5.1 的坑见下）。
   - `WorkingDirectory` 设为自动化目录，报告写在目录内，`workspace-write` 沙箱才放行；无人值守一律 `--approval-policy never`。
3. 注册计划任务（当前用户、无需管理员）：
   ```powershell
   $root='D:\...\automations\name'
   $action=New-ScheduledTaskAction -Execute 'C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe' -Argument ('-NoProfile -ExecutionPolicy Bypass -File "'+$root+'\run.ps1"') -WorkingDirectory $root
   $trigger=New-ScheduledTaskTrigger -Daily -At 18:00
   $principal=New-ScheduledTaskPrincipal -UserId ($env:USERDOMAIN+'\'+$env:USERNAME) -LogonType Interactive -RunLevel Limited
   $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 60) -MultipleInstances IgnoreNew
   Register-ScheduledTask -TaskName 'name' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force
   ```
4. 用 `Start-ScheduledTask -TaskName name` 实跑一次，等结束后看 `Get-ScheduledTaskInfo` 的 `LastTaskResult=0`，并确认产物文件已更新。

## 曾经的坑 → 现修法

- `$ErrorActionPreference='Stop'` 下 `native 2>&1` 会把 dsh 的诊断行（如 `[llm-deepseek-api-key] model listing...`）当 NativeCommandError 终止整轮，报告已生成却记成出错 → 改用 cmd.exe 重定向到 `.out` 文件，PowerShell 只读进程退出码。
- `dsh headless` 直接跑报 `MISSING_CREDENTIAL: no API key for provider route "deepseek-official"` → 按步骤 2 注入 `DEEPSEEK_API_KEY`；临时验证可直接 `$env:DEEPSEEK_API_KEY='...'`。
- 长任务用后台 bash 包 `Start-Process -Wait`，宿主把 job 结束时连进程树一起回收 → 放持久 terminal，或让真正的进程在前台跑完。
- 计划任务默认「仅登录时运行」，18:00 关机就错过 → `-StartWhenAvailable` 下次登录补跑；`Interactive` principal 不需要存密码。
- 把去重「过滤」交给模型会漏报或重复（模型会自行认定“这条也算新”）→ 改成滚动窗口全量列出，`state/seen.json` 只负责打「此前已报 / 本窗口新增」标签。
- `gasggzy.cn` 等政务站点直接 `web_fetch`/`Invoke-WebRequest` 返回 403（nginx 反爬）→ 改用搜索摘要或可抓取的聚合站，报告里注明抓取被拒。

## 验证方法

- `Get-ScheduledTaskInfo`：`LastTaskResult=0`、`NextRunTime` 正确。
- `logs/run-*.log` 有 START / END / report OK；`logs/run-*.out` 无异常堆栈；`reports/<date>.md` 存在且大于 1 KB。
- 用 `powershell.exe`（5.1，计划任务实际解释器）实跑一次；pwsh 7 下的通过不足以代表 5.1 行为。
