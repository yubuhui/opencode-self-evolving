---
name: dsh-mcp-server-wiring
kind: runbook
review-by: 2027-06-07
description: "把远程或本地 MCP 服务器接进 DSH：连接器标签 / 服务器行两种落点、凭据 refs 存 token、按 schema 体积挑端点、子代理验证工具注册。 Triggers: MCP 服务器, MCP 接入, 连接器, 自定义服务器, mcp-manager, 服务器行, cordis.patch.yml, credential refs, mcp__ 工具, streamable-http, tools/list, 北大法宝, pkulaw, token 接入 MCP"
whenToUse: "用户给出 MCP 端点或 token 要求接到 DSH 上，或要求新增/停用/排查 MCP 工具时"
---

# dsh-mcp-server-wiring

<role>
把用户给的 MCP 端点与 token 接进 DSH，并选对落点：能用原生「连接器」标签管的，就写成服务器行；只有要整份替换时才碰管理器字典。完成后在同一轮拿到运行时证据。
</role>

## 结论先行（DSH 0.2.3+）

| 声明方式 | 落点 | 是否出现在「插件 → 连接器」 | 适用 |
| --- | --- | --- | --- |
| **服务器行**（首选） | patch 里 `- insert:` 加一条 `name: '@deepseek-ai/dsh-mcp-manager/server'`，`config` = `serverName` + 一条服务器配置 | 是，可开关 / 测试连接 / 编辑 / 删除 | 每台服务器各自增删改 |
| 管理器字典（老写法） | `- id: mcp-manager` 覆写 `config.servers` 映射 | 否（连接器只列服务器行） | 部署方要整份钉死、且不需要界面管理 |
| 界面新增 | 插件 → 连接器 → 添加 MCP 服务器，写入 `mcp-server-<名称>` 行 | 是 | 用户自己动手加 |

两条通则：

- token 放 `~/.dsh/.credentials.yaml` 的 `refs.<NAME>`，配置里写 `'Bearer ${credential:NAME}'`；界面新增的行会把密钥存成 `MCP_<名称>_<字段>`，引用形如 `${credential:MCP_xxx_token}`。
- 行不接受 `enabled` 字段，开关是行上的 `disabled: true`；字典条目才用 `enabled: false`。行与字典共用同一个名称命名空间。

## 步骤

1. **握手验证端点和 token**：探针跑 `initialize` + `tools/list`，确认 200 且拿到工具名，再动配置。
2. **量 schema 体积再决定接哪些端点**：几十 KB 的单服务端点可直连；聚合端点常一次灌入几十个工具、两百多 KB schema，改成按子服务分条接。
3. **存 token**：追加到 `refs:` 下（UTF-8 无 BOM、末尾补换行），写完确认 ACL 仍只有 `SYSTEM / Administrators / 本人`。
4. **声明服务器**：优先服务器行（片段见下）；用户会自己维护时，直接引导他去连接器标签点「添加 MCP 服务器」。
5. **静态校验**：容错 YAML 解析（`!!js` 需要 `add_multi_constructor`），断言行 id = `mcp-server-<serverName>`、无 `enabled`、`transport`/`url`/`Authorization` 模板齐全。
6. **运行时验证**：新开子代理问「你有哪些 `mcp__` 工具」，并直接调一个工具看真实返回。

## 命令与片段

服务器行（推荐写法）：

```yaml
- insert:
    - id: mcp-server-demo
      name: '@deepseek-ai/dsh-mcp-manager/server'
      config:
        serverName: demo
        transport: streamable-http
        url: https://example.com/mcp
        headers:
          Authorization: 'Bearer ${credential:DEMO_TOKEN}'
```

本地命令把 `transport: streamable-http` + `url` 换成 `transport: stdio` + `command` / `args` / `env`（`env` 里放凭据引用，不写明文）。

关掉某台：给该行加 `disabled: true`（连接器标签里的开关做的也是这件事）。

管理器字典（仅在需要整份替换时）：

```yaml
- id: mcp-manager
  config:
    servers:
      demo:
        transport: streamable-http
        url: https://example.com/mcp
        headers:
          Authorization: 'Bearer ${credential:DEMO_TOKEN}'
        enabled: true
```

探针要点：`initialize` 记下响应头 `mcp-session-id`，发 `notifications/initialized`，再带该头 POST `tools/list`；响应可能是 `application/json` 也可能是 `text/event-stream`，两种都解析。

校验要点：

```python
class Tolerant(yaml.SafeLoader): pass
def unknown_tag(loader, suffix, node):  # 把 !!js 原样构造
    return loader.construct_scalar(node)
Tolerant.add_multi_constructor('', unknown_tag)
Tolerant.add_multi_constructor('tag:yaml.org,2002:', unknown_tag)
```

## 失败征兆与处理

| 征兆 | 处理 |
| --- | --- |
| 某台服务器没工具，其他正常 | 行写法下这是局部失败：看宿主对该行未激活的告警，按点位改该行字段 |
| 所有服务器都没起来 | 检查是否还留着 `- id: mcp-manager` 的 `servers` 字典且其中有一条非法——字典整体校验，一条坏全组不启动；改用服务器行可隔离 |
| 工具名没出现，但行存在 | 行被 `disabled: true` 关着时不会加载，管理器也列不出、探测不到它 |
| 状态卡在 `waiting-credentials` | 校验 `refs` 名字拼写；空值等于没有密钥，凭据文件拒绝空串 |
| HTTP 401 / 403 | `Authorization` 是 `Bearer ` + token，中间一个空格；确认该 token 已开通对应服务 |
| 每轮请求 token 暴涨 | 换更窄的子服务端点，只接真正要用的几台 |
| 端点 404 | `<service-id>/mcp` 与裸 `<service-id>` 两种形态各试一次，以控制台目录为准 |
| 开关点了没立刻生效 | 该 profile 没开热重载时开关写进 patch、下次启动生效；界面会提示 |

## 验证方法

- 子代理法：新开子代理让它只读自己的工具清单，报 `mcp__*` 名称——换写法后工具名应完全不变。
- 实调法：直接调一个 `mcp__...` 工具，看返回真实业务数据而非占位内容。
- 静态法：容错解析 patch，断言行的 id / serverName / transport / url / 凭据模板，以及凭据文件里 ref 非空。

## 北大法宝端点实测（2026-12，同一 token）

| service id（`https://apim-gateway.pkulaw.com/` 之后） | 工具 | schema 体积 |
| --- | --- | --- |
| `mcp-law-search-service` | search_laws, search_law_articles | 9 KB |
| `mcp-law` | search_laws_by_keyword, search_law_articles_by_keyword | 24 KB |
| `mcp-case-search-service` | search_cases | 7 KB |
| `mcp-case` | search_cases_by_keyword | 30 KB |
| `pkulaw-enforcement-doc/mcp` | search_enforcement | 10 KB |
| `pkulaw-procuratorate-doc/mcp` | search_procuratorate | 11 KB |
| `pkulaw-statute-history/mcp` | 4 个条号沿革工具 | 68 KB |
| `mcp-law-agg/1.0.0/mcp` | 26 个（含积分/邀请等） | 262 KB |

## 红线兜底

- token 只进用户级 `refs`、原生连接器表单与回复正文；技能文件、示例配置、临时工作文件里一律留占位符。
- 改 profile patch 与凭据文件前先备份，改完保留备份并说明回滚方式。
- 扩展点只用 profile patch、凭据存储、连接器标签这类原生位置；准确行为以当前版本包内 README 为准，不把旧版本布局当结论。
