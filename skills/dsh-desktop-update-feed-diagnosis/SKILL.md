---
name: dsh-desktop-update-feed-diagnosis
kind: runbook
review-by: 2027-06-05
description: "排查 DSH 桌面端检查更新拿不到新版本：对齐 settings.json 渠道、app-update.yml 与 nightly/stable feed 内容、CDN 安装包是否已上传，并与 npm CLI 版本区分. Triggers: 检查更新, 更新不到, 已是最新版本, 更新渠道, 开发版渠道, nightly, app-update.yml, feed, electron-updater, 桌面版更新, 0.2.3-alpha"
whenToUse: "用户说改了更新渠道仍检查不到新版本，或桌面版版本号与 npm 上的版本对不上时"
---

# dsh-desktop-update-feed-diagnosis

<role>
桌面版「检查更新」查不到新版本时，按本流程把「已装版本、渠道设置、feed 内容、CDN 产物、npm 版本」五层对齐，判定属于没发布、feed 被覆盖，还是版本比较不成立。
</role>

## 适用条件

- 用户说已把更新渠道切到开发版 / nightly，仍然提示已是最新或没有任何提示。
- 桌面版版本号与用户在 npm、发布说明里看到的版本对不上。
- 「检查更新」不报错、无弹窗，只是没有结果。

## 步骤

1. 取三份事实来源，先搞清"实际在问哪个源"：
   - 已装版本：`& dsh --version`；注册表 `Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" | Where DisplayName -like "*eepSeek*"`
   - 打包渠道与更新源：`<安装目录>\resources\app-update.yml`（`provider: generic`、`url`、`channel`）
   - 用户选择：`%APPDATA%\@deepseek-ai\dsh-desktop\desktop\settings.json` 的 `updates.channel`
2. 确认渠道取值域：桌面端只有 `nightly` 与 `stable`。源码证据在 app.asar 内 `preferencesSchema`：`channel: _enum(["nightly", "stable"])`；字符串定位与 asar 取文件方法见 `dsh-ui-plugin-host-bridge`。
3. 拉 feed 并读元信息：
   ```powershell
   curl.exe -s https://download.deepseek.com/dsh-desk/feeds/win-x64/nightly.yml
   curl.exe -sI https://download.deepseek.com/dsh-desk/feeds/win-x64/nightly.yml
   ```
   看三处：`version:`、`releaseDate:`、首行 `# dsh-feed-origin:`。origin 写 stable 表示 nightly 文件里装的是稳定版内容。两条 feed 的 ETag / Last-Modified 相同即同一次发布产物。
4. 判 CDN 上有没有对应安装包（桌面端与 npm 是两条发布线）：
   ```powershell
   curl.exe -s -o NUL -w "%{http_code}" -r 0-0 "https://download.deepseek.com/dsh-desk/bin/win-x64/deepseek-harness-<ver>-win-x64.exe"
   ```
   200/206 表示已上传，404 表示没有桌面安装包；同时可用 `Content-Length` 与本地缓存文件大小互证。
5. 区分 npm 侧版本：
   ```powershell
   $j = (curl.exe -s https://registry.npmjs.org/@deepseek-ai/dsh) | ConvertFrom-Json
   $j.'dist-tags'; $j.time.'<ver>'
   ```
   `latest` / `next` / `alpha` 三个 tag 各自指向不同版本；npm 上有版本只说明 CLI 包已发布。

## 判定表

| feed version 与已装版本 | CDN 有安装包 | 结论 |
| --- | --- | --- |
| 相等 | 任意 | 已是最新，桌面端不报错，状态回到 idle |
| 更高 | 有 | 本应能更新，转查网络、代理、更新缓存 |
| 更高 | 无 | feed 领先于产物，属发布未完成 |
| 更低 | 任意 | 被 `allowDowngrade = false` 挡住，不会提示 |

源码侧固定行为（`selectUpdateChannel`）：`updater.channel = channel`、`allowDowngrade = false`、`allowPrerelease = true`。所以预发布版本能被选中，但版本号必须严格大于已装版本；切换渠道会立即重新检查，不需要重启。

## 失败征兆与处理

- 两条 feed 的 ETag 与 Last-Modified 完全一致：同一次发布把 nightly 覆盖成稳定版内容，此时 nightly 渠道不提供预发布版本，等下一次 nightly 发布即可。
- `%LOCALAPPDATA%\@deepseek-aidsh-desktop-updater\pending\` 里有旧版本安装包（单包约 300MB）：那是下载完成但未安装的产物，不影响判定；删除前先核对完整路径并征得同意。
- 用户看到的版本号来自 npm `alpha` tag 而桌面 feed 仍指稳定版：先确认 CDN 上是否已有该版本的 exe，再决定是等待还是给出替代安装方式。

## 验证方法

- 用「已装版本 / feed version / exe 状态码」三件套解释用户看到的提示，三者能互相印证。
- 给出替代安装包时，先 `curl.exe -I` 确认 200 与 `Content-Length`，并说明它未进 feed，属于未放量的构建。

## 红线兜底

- 渠道名只写 `nightly` 与 `stable` 两个；没有第三渠道时如实说明。
- 结论以状态码、mtime、版本比较为据；npm 上出现版本不等于桌面版已发布。
- 删除缓存、代为安装或修改 settings.json 前，先给出具体路径并取得用户确认。
