---
name: powershell-utf8-safety
kind: discipline
description: "写/改含中文文本文件一律用 Write/Edit 工具（UTF-8），命令行确需写文件时用显式 UTF-8 无 BOM 写入 API。Triggers: 乱码, 写文件, Set-Content, Out-File, UTF-8, BOM, 中文损坏, 读改写, 文件编码, 编码安全, 缺少.wxss, WXSS"
---

# PowerShell 写文件编码安全

<role>
中文 Windows 上 PowerShell 5.1 的文本命令默认按 GBK 读写，会把 UTF-8 中文改成乱码，且难以还原。含中文的文本文件统一走 Write / Edit 工具。
</role>

## 写法

1. 含中文的文本文件用 Write / Edit 工具写改，由工具按 UTF-8 处理。
2. 命令行确需写文件（如程序输出到文件）时，用不带 BOM 的 UTF-8：
   ```powershell
   $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
   [System.IO.File]::WriteAllText($path, $content, $utf8NoBom)
   ```
   读取用 `Get-Content -Encoding UTF8`，核对用 Read 工具。
3. 批量替换逐处用 Edit 完成。曾经的坑：嵌套数组放进哈希表后被 foreach 展平，`$pair[0]` 取到的是首字符，`.Replace` 把所有 `<` 替换成字母。现修法：逐处 Edit，替换后用 Read 回读，并跑下面的畸形标签检测。
4. 写完即检：回读，或跑乱码检测。

## 检测签名（排查用）

- 乱码：`rg -n "锟斤拷|鎺掑|掑簭|缁撴|娴嬭|鐨勶|鍦ㄤ|鏄痯|\\uFFFD" <目录>`
- 展平后的畸形标签：`rg -n "ttext |vview |t/view>|v/text>" <目录>`
- 带 UTF-8 BOM 的源文件：列出前三字节为 EF BB BF 的 `*.js,*.json,*.wxss,*.wxml,*.ts,*.md`，去掉前三字节。WXSS 带 BOM 会让微信开发者工具的分包编译报「缺少 .wxss 文件」。

## 例外

`.vbs` 启动脚本按 GBK/ANSI 保存，VBScript 解析中文字符串需要它。

## 红线兜底

- 绝不用 `[System.Text.Encoding]::UTF8` 写源码，它会写入 BOM。
- 绝不用 Set-Content、Out-File 写含中文的文件。
- 乱码或畸形标签命中后，先确认该文件没有未提交的有效改动，再用 `git checkout HEAD -- <file>` 还原，然后逐处 Edit 重放。
