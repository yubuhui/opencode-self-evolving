---
name: dsh-ui-plugin-host-bridge
description: "DSH 工作区 bundle 做客户端 UI 插件：Host 数据走自定义 webServer 路由送页面，slot 落位与标准 props、用 useSessionStatus 读会话状态、无 React 环境的渲染验证、直接解析 app.asar 读源码。Triggers: DSH 插件, bundle, client.js, slot 注册, 会话状态, useSessionStatus, app.asar, slot props, 渲染验证"
kind: runbook
review-by: "2027-06-30"
whenToUse: "给 DSH 写带界面的工作区插件（自定义 bundle）时加载，尤其是插件需要读取 Host 侧会话数据并在网页界面渲染。"
---

# DSH 客户端 UI 插件：Host 数据怎么送到页面

工作区里手写的 bundle 有两半：Host 半侧 `index.js`（Node 侧），Client 半侧 `client.js`（浏览器侧，`window.__ModuleLoader__.load`）。本技能解决 Client 半侧要读 Host 数据时的落位与验证。

## 一、数据通道：自定义 webServer 路由

shipped 客户端包用 `ctx.remote.<ns>.<method>()`，那是 `@Remote` 生成契约，**手写 bundle 没有生成器**（gateway README：客户端传字段必须带 strict 生成 codec）。可用路径是最直接的 HTTP：

```js
// index.js（Host）
export const inject = ['webServer', 'sessionQuery']
export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/plugin/<你的名字>/list',
    resource: async (request) => new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    }),
  }), '<名字>: route')
}
```

- `WebRoute` 用 `handler(req,res)`；`WebResourceRoute` 用 `resource(request) => Promise<Response>`，只有 GET/HEAD，取参数用 `new URL(request.url)`。要 POST/PATCH/DELETE 就用 `handler` 自己读 body、自己 `writeHead`。
- prefix 路由的 `path` **不带**结尾斜杠：匹配条件是 `pathname !== prefix && !pathname.startsWith(prefix + '/')`，写成 `/plugin/x/` 会拼成 `/plugin/x//` 从而永不命中（表现为 404，且只看代码很难发现）。
- 改完 Host 半侧要重载插件行才生效：Node 的 ESM 缓存会继续返回旧模块，页面刷新只换浏览器侧；用 `plugin_manager` `set_plugin` 对该行 `enabled:false` → `true`（target 用 `include:<rowId>` 这种 entryId）即可重装模块，随后 `curl` 探一次路由确认。
- 命名路由不走 `/api` 的 Connection 鉴权，所以**页面同源 fetch 可直接读**；代价是它对本机任何进程开放。用自定义请求头做门槛：`request.headers.get('x-<名字>') !== '1'` 就返回 403，跨站 `<img>`/`<script>` 设不了头，别的网页读不到。
- 页面在两种形态下都能读同一个相对路径：网页版是 `http://127.0.0.1:<port>` 同源；桌面版文档是 `dsh-app://app/`（Electron 自定义协议，`protocol.handle` 注册为 standard+secure），桌面 main 进程把「首页 / `/assets/` / favicon / manifest 以外」的路径统一 `forwardWebRequest` 代理到 Host，并补上鉴权 cookie、去掉 host/origin/sec-fetch-site。Client 侧因此统一写文档相对路径、把平台判断交给壳子：`dsh-app://app` 既不是 http 也不是 file，按页面协议分支会把桌面版误判成不支持（本插件 1.0.0 就踩过）。
- 桌面页的代理目标不同源，但相对路径解析后仍是 `dsh-app://app/...`，与页面同源，因此自定义请求头也不会触发预检。

## 二、读会话与发消息

手写 bundle 不能**定义**自己的 Remote（缺生成 codec），但可以**调用 shipped 包已经生成的命名空间**：inject `'remote'` 与 `'remote.<ns>'` 后直接 `await ctx.remote.session.prompt({...})`，参数与 shipped 客户端包装层发出的完全一致即为合法调用。发一条用户消息（取自 `dsh-api-session-controller/src/client/sessions/session.ts` 的调用点）：

```js
await ctx.remote.session.prompt({
  requestId: crypto.randomUUID(), sessionId, mode: 'queue',
  content: [{ type: 'text', text }],           // clientTimeZone 可选
})                                             // 返回 RemoteResult<{accepted:true}>
```

读会话历史走 Host 更省事：`ctx.sessionQuery.readSession(id)` 拿完整日志，自己抽 `user/message`、`assistant/message`（`data.message.content` 里的 `text` 块与 `tool-call` 的 `name`）做成扁平转写，再用自家路由发给页面。`ctx.agents.get(id) !== undefined` 可以顺带告诉页面这个会话是否正在运行。轮询等回复时给个上限（例如 2s × 30 次）并在关闭面板时清掉定时器。

## 三、会话数据从哪读

`ctx.sessionQuery`（inject 声明 `sessionQuery`）：

| 方法 | 用处 |
|---|---|
| `listSessions()` | 逻辑会话列表，新的在前；`header` 有 `id/createdAt/cwd/origin/delegationDepth` |
| `readSession(id)` | 完整日志（含 `data`），一次读拿到全部事件 |
| `listEvents(id)` / `filterEvents(id,[{kind:'type',values:[...]}])` | 轻量事件记录，用于先筛后读 |
| `readEvent({sessionId,seq})` | 单条事件全文 |

待办清单是专有事件 `todo/write`，`data.todos = [{status,content}]`（status 为 `pending` / `in_progress` / `completed`）；标题是 `session/title` 事件的 `data.title`。两者都从 `readSession` 的一次遍历里取，避免一条会话读两遍。过滤子智能体用 `header.origin === 'subagent'` 或 `delegationDepth > 0`。

按会话做内存缓存（TTL 20–30s）+ `?refresh=1` 绕过缓存，否则每次开面板都要读几十条日志。

## 三、Client 半侧写法

`package.json` 两处必需：`exports` 加 `"./client": "./client.js"`，`dsh` 加

```json
"dsh": { "bundle": { "patch": "./cordis.patch.yml" },
  "client": { "platform": "web", "immediately": true } }
```

`client.js` 骨架：

```js
window.__ModuleLoader__.load({ id: '<包名>', factory(require) {
  const React = require('react')
  return { inject: ['slots','locale','uiWorkspace','sessions','workspaces'], apply(ctx) { /* ... */ } }
}})
```

**只 require `react`**（其余包受 `dsh.client.external` 约束且有替换风险）。共享状态自己写一个 `{getSnapshot,subscribe,set}` 的小 store，用 `React.useSyncExternalStore` 读；组件挂在两个 slot 时共享同一个 store，比 `defineStore` 依赖更少。

slot 落位（都在 `root` scope，`ctx.slots.inject(name, () => ctx.slots.register({name, id|key, order, locale, inject}, Component))`）：

| 要的效果 | slot |
|---|---|
| 左下角按钮（与设置并列） | `sidebar.footer.action`（props 含 `wide`，收起态只显示图标） |
| 全局浮层/浮窗/Toast | `shell.overlay`（frame-wide，`position: fixed` 可用） |
| 整页主面板 | `main` + `sidebar.panellist` 图标（`key` 即 `MainPanelId`） |
| 会话行装饰/悬浮卡 | `sidebar.session.row.leading` / `.hover` |
| 设置页一行 | `settings.general.item` |
| 对话标题右侧的小控件（chip/按钮） | `conversation.session.header.utilities`（`session` scope，props 自带 `sessionId`；标题区裁剪溢出，浮层必须 portal 到 `shell.overlay`） |
| 每轮末尾的卡片 | `conversation.chat.turnTail`（`session` scope，props 还带该轮的 `turn`，用它拿本轮数据） |
| 选中文字浮出的按钮 / 右键选中文字的自绘菜单 | `conversation.chat.text-interaction`（keyed，`key` = 你注册的 interaction id；props：`trigger`/`readText`/`dismiss`/`clearSelection`） |

右栏页签体也是 session scope（`rightbar.session` → `sidebar.right.pane.tab`，注册项用 `key` 派发）：切会话时整块面板卸载重建。滚动位置、展开态这类 DOM 状态要存到组件外面（模块级变量 + `ref` 挂 `scroll` 监听，挂载时写回），否则每次切会话都回到顶部；数据读取再做一层 in-flight 去重，免得页签体和其它 slot 同时触发两次同样的请求。

### 面板根元素的排版契约（右栏页签体）

右栏页签的盒子链是宿主的：`section._tabHost._pane`（flex column，`overflow:hidden`）→ `div._tabHostBody._paneBody`（`flex:1;min-height:0;overflow:auto`，**它自己就是滚动容器**）→ 侧栏壳 `div.<hash>_tabBody`（`height:100%;overflow:hidden`）→ slot 锚点（`display:contents`，不产生盒子）→ 你的面板根。面板根三条要同时成立，否则会多出第二条滚动条：

1. `box-sizing:border-box` + `height:100%`：content-box 下 100% 再加 padding 比宿主盒子高 32px，外层跟着滚；
2. `overflow-y:auto`（别用 `overflow:auto` 放行横向）：横向撑开就是底部一条横向滚动条；
3. **`position:relative`**：`position:absolute` 的子孙（无障碍隐藏文本那种 1px 小盒）包含块会落到外层 `_paneBody` 上，绕过面板裁剪、把外层撑到内容高度，于是和面板自己那条**并排多出一条竖向滚动条**。实测（task-board 4.7.x，面板 756 高、内容 1865）：外层 `scrollHeight` 1807 → 补 `position:relative` 后 756/756。

行内「悬停才显示的按钮」也别用 `visibility:hidden` 占着宽度：那是每行固定 ~140px，窄栏会被它顶出横向滚动条；改成 `position:absolute` 盖在行上（行自己 `position:relative`），标题反而能占满整行。

### 选中文字与右键：手势插槽靠不住，要接就在 document 上接

DSH 有一条文本手势通道：`ctx.uiConversation.interactions.register({ id, onInteraction })` + 同 key 的 `conversation.chat.text-interaction` keyed slot（手势带 `trigger`＝`selection`|`contextmenu`、`hasSelection`、`readText()`、`preventDefault()`、`open()`、`sessionId`；不调 `open()` 不挂载面板；`open()` 本身不拦默认行为，要压原生菜单得自己 `preventDefault()`；多个消费者按注册顺序首个 `open()` 胜出，shipped 的 `dsh-message-quotes`（引用）已占 `selection`）。它只对 `[data-text-interaction-source]`（助手正式消息 / 推理正文 / 用户气泡，`MarkdownText` 上的属性）派发，而且右键还要求**点击点落在选区矩形内**、跳过链接/图片/按钮/输入框/代码块控件。

**实测坑**：task-board 4.7.0 用这条通道做「右键选中文字→存成子任务」，桌面版（`DeepSeek Harness.exe`，`dsh-web-app` + 本地 link 的插件）里页面已是新 bundle（footer 版本号可见）、胶囊也证实会话确实挂着任务，但右键始终只有原生「复制」——即 handler 没跑到 `preventDefault()`，而 `selection` 触发位被引用按钮占着。结论：这条通道可以做**选中即浮出的小按钮**（引用就是这么干的），**不能**当右键菜单的可靠入口。

要右键就自己接，已验证可行的做法：`document.addEventListener('contextmenu', …)` 用**冒泡**（链接/图片自己 `preventDefault()+stopPropagation()`，冒泡阶段自然收不到）；判据「`event.target.closest('[data-conversation-scroll]')` 非空，且 `window.getSelection()` 两端也在同一个 `[data-conversation-scroll]` 里、都不在 `[data-composer-seat]` 内」；`event.target.closest('a, img, button, input, textarea, select, [contenteditable="true"], [data-context-menu]')` 非空就放行给它们；然后 `event.preventDefault()` 并把菜单挂到 `shell.overlay`（`position:fixed;inset:0` 的层 + 绝对定位的锚点，按 `innerWidth/innerHeight` 把 left/top 夹回窗口内），关闭用层的 `onMouseDown`（target===currentTarget）+ window `keydown` 的 `Esc` + `document` 的 `scroll`（capture）。桌面版主进程**没有**注册 `context-menu`（`dsh-desktop-host` 里搜不到 `buildFromTemplate`），所以页面 `preventDefault()` 确实能压掉那个原生菜单。

浮窗按「按钮 + `shell.overlay`」拆两处，靠共享 store 联动；关闭时组件返回 `null`，`Esc` 与点外区域关闭自己实现（监听器放在组件 `useEffect` 里，随卸载清理）。样式用 `<style>` 由 `ctx.effect` 注入 head 并返回移除函数，类名加前缀；颜色只用 `--dsw-alias-*` 令牌（`cordis_inspect_query` 的 client `Theme.listTokens` 无参可查），浮层加阴影用 `color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent)`，避免写死颜色。

跳回会话用 `ctx.uiWorkspace.openSession(id)`；可用性判定照抄 shipped 包：`ctx.workspaces.list.getSnapshot().archivedSessionIds` 含之则「已归档」，`ctx.sessions.list.getSnapshot().ids` 不含之则「不在列表」。

### 标准 props：「它到底在不在干活」从这里读

渲染器给**每个 scope** 的 slot 组件都注入同一批 selector hook，不用自己 subscribe，也不用从 `ctx` 另起一套：`useSessions`、`useSessionStatus`、`useSessionRetainInfo`、`useSessionAccess`、`useWorkspaces`、`useWorkspaceAccess`、`useRemoteAccess`、`usePanelInfo`；`session` / `session-maybe` scope 另加 `sessionId`、`useSession`、`useProjection`、`useAccess`。要自己做这类 hook，就在注册项的 `inject` 面孔里返回 `hooks: { xxx }`（裸 `getSnapshot`/`subscribe` 源），渲染器把它变成组件 prop `useXxx(selector)`。

`useSessionStatus(selector)` 的值是 `Map<SessionId, { running, completionUnread, pendingInteraction }>`：

- `running`：Host 报的运行中；`undefined` 表示还不知道，按「没在干活」处理。
- `completionUnread`：会话在**别的会话占着主区**时跑完 → 置位；用户打开那段对话后由 `ui-session` 自己清掉。
- `pendingInteraction`：等审批 / 等回答 / 等计划确认。

「空心＝闲、闪＝在干、实心＝干完没看」这类指示就映射 `running` 与 `completionUnread`；状态别自己存、也别读会话日志，点开对话后提醒会自己消失。纯色点要补一段视觉隐藏文字（`clip: rect(0 0 0 0)` 那套），颜色不能是唯一语义载体。

## 四、验证（没有浏览器工具时）

1. `node --check` 两个 JS；JSON 用 `ConvertFrom-Json` 过一遍。
2. `plugin_manager install_bundle` 传绝对目录；`application: applied` 才算生效，再看 `list_plugins` 里行是否 `fiberPhase: active`。
3. Host 侧：`curl` 带/不带头各请求一次（200 / 403），看真实 JSON 字段。
4. Client 侧：安装里**没有 react/react-dom**（`require.resolve('react',{paths:[DSH_INSTALL_DIR]})` 失败），用最小 React shim 跑渲染：`createElement` 收集 `{type,props,children}`，`useSyncExternalStore` 直接返回快照，`useRef`/`useEffect` 打桩，自己写个 `render()` 递归拼 HTML。用假 `window.__ModuleLoader__` 捕获 factory，假 ctx 收集 `ctx.slots.register` 的组件，再逐个渲染断言关键文案。真实 `fetch` 走 `node:http` 打到本机端口，顺带验证整条读取链路。
5. 版面几何要实测时，临时给 Client 半侧注册一个只读 Inspect Provider：`ctx.get('cordisInspect')?.register({ manifest: { id, description, methods: [{ name, description, inputSchema, outputSchema }] }, query })`，`query` 里读 `getComputedStyle` / `clientHeight` / `scrollHeight` / `getBoundingClientRect`（沿 `parentElement` 走到 `document.documentElement` 取整条祖先链，再把 `scrollHeight>clientHeight` 的滚动容器也列出来）返回 JSON；刷新页面后 Agent 用 `cordis_inspect_query`（platform=client）一次拿到真实数字，不必让用户在控制台复制。Provider 只在页面**重载后**注册，诊断完要删掉这段代码并让用户再刷新一次（它会被 publish 到 Host 的 provider 目录）；同时写一份到 `localStorage` 可做兜底通道。
6. 视觉、间距、悬浮层级属人工验收项，如实标注。

## 五、环境细节

- ASAR 里的包不能用 `ls`/`grep`/`glob`。用 `ELECTRON_RUN_AS_NODE=1` + `$env:DSH_NODE_EXECUTABLE` 跑 `fs.readdirSync`/`readFileSync` 列目录、按行过滤，Windows 下要用重定向输出的 `[System.Diagnostics.Process]` 写法（GUI 子系统可执行文件，`&` 不可靠）。
- 也可以直接用普通 Node 解析 `app.asar`，更省事且能一次 dump 出源码。当前的 Electron asar（pickle 头）实测偏移是：`u32@4` = 头 pickle 长度，`u32@12` = JSON 字节数，JSON 从 **16** 开始，数据区起点 `8 + u32@4`，条目 `offset` 相对该起点（别照抄「JSON 从 8 开始」的老写法，会 `JSON.parse` 报 `Unexpected token`）。这样能拿到 `dsh/node_modules/@deepseek-ai/*/src/**` 的 TS 源码和 `dsh/docs/**.zh.md`（slots / session / web-client 等子系统文档都在里面）。本技能里 `useSessionStatus` 的语义就是从 `dsh-client-ui-session/src/client/index.ts` 与 `dsh-client-ui-renderer/src/client/scoped-slots.tsx` 核出来的。临时脚本用完删掉，别留进仓库。
- **确认页面该拿到哪份 bundle**：Host 用「入口的 mtime/ctime/size」算 rev（`framedHash('plugin-artifact', [mtimeMs, ctimeMs, size])`：`sha1` 依次吃 `domain`、`\0`、每个 part 的 `${byteLength}:` 与 part，取前 12 位十六进制），路由是 `GET /plugins/??<pkg>/client.js&rev=<rev>`，错 rev 一律 404。所以本地 `fs.statSync(client.js)` 按同一算法算一遍、再 GET 一次，就能判断 Host 侧认不认当前文件（实测本机 desktop profile 的插件是 `link:`，改完文件几秒内 rev 就 200 了）。注意插图区的 rev 只在「HMR watch 回调 `<registry>.rebuilt(id)`」或条目重启时重算，`graph()` 返回的是上次组合好的对象——**改完 client.js 光刷新页面不保证换代码**，要么等 watcher，要么重载插件行/重启 DSH，再拿 footer 之类可见标记确认。
- 桌面版（`DeepSeek Harness.exe`，主进程是 `dsh-desktop-host`）每次启动的本地端口会变（见过 15207 → 44361）。它的 SPA 首页要鉴权（`GET /` 401），但插件自己的 `webServer` 路由（如 `/plugin/<name>/...`）和 `/plugins` bundle 路由在本机是不带鉴权可读的——排查时可用它们拿真实状态，不必去碰凭证。
- `cordis_inspect_query` 的 `input` 参数在参数块里会被当字符串传，`Service.listService`/`Config.listConfigs`/`Slots.listSubTree` 的带参查询会报 `"input" must be an object`；改用无参调用、`plugin_manager list_plugins`/`list_bundles`、以及直接读包源码拿契约。
- `dsh-doc` 技能里的模板与 `references/*.md` 是权威用法说明（`plugin-development.md`、`host-plugin.md`、`ui-plugin.md`、`practices.md`），动手前先读，比猜 API 快。

## 红线兜底

- 不按 `location.protocol` 一类页面协议判断客户端形态（桌面版是 `dsh-app://app`）。
- 不 require `@deepseek-ai/dsh-client-ui-primitives` 或其它 Harness Client 包当模块用；图标、按钮、浮层自己画。
- 不把 HTML 页面由 Host 服务再 iframe 进页面（拿不到主题令牌与 locale）。
- 不在 `document.body` 上追加第二个应用或改别人的 DOM。
- 不在 bundle 里写死颜色、不写 `alert/confirm/prompt`。
- 安装结果只认 `application` 与看到的能力；`fiberPhase: active`、日志、进程都不等于用户界面上真的出现。
- 未验证的猜测（视觉、桌面/网页差异）如实标注，不写进 `meta.description`。
