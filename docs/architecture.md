# 架构设计

> **这份文档是什么**：代码现在怎么组织，以及 M1 之后要改成什么样。
> **什么时候用**：改代码之前先看「现状」，设计新功能时看「目标架构」。结构有变化时同步更新这里。

## 1. 约束

- 纯静态页面，无构建、无依赖，浏览器直接打开（见 [ADR 0001](adr/0001-static-no-build.md)）。M1 起拆成几个按顺序加载的普通 `<script>` 文件（见 [ADR 0004](adr/0004-split-scripts-no-build.md)）。
- 在线预览是用 `node tools/build-single.js` 把 CSS 和 JS 内联进 HTML 的单文件（输出到 `dist/`，不提交），发布为 claude.ai Artifact。
- 8 种视觉风格、中英文、电脑和手机宽度都要可用。

## 2. 现状（M1 进行中）

### 2.1 文件

| 文件 | 内容 |
|---|---|
| `index.html` | 页面骨架：顶栏（品牌、设备切换、风格、语言、进度）、舞台 `#stage`（SVG、导航三层：设备标签页 + 结构/原理开关、面包屑、演示切换、流程编号）、卡片栏 `#cards`（讲解 / 讲解与表项、报文、命令行三张卡片，可折叠；宽屏在右侧，手机在下方）、步骤条 `#stepbar`。脚本按顺序加载：`layers.js` → `engine.js` → `app.js` → `lessons/*.js` |
| `css/style.css` | CSS 变量（颜色、材质、报文层颜色 `--l-*`）、布局、各部件样式；末尾每种风格一个 `:root[data-skin="…"]` 区块 |
| `js/layers.js` | 协议字典 `LAYERS`：每种报文层的中英文名、颜色变量、字段列表和来源（RFC） |
| `js/engine.js` | 学习引擎 `Engine`：按课程数据画拓扑、分步播放、报文卡片、讲解与表项卡片、课程内命令行；全局只暴露 `Engine` 和 `LESSONS` |
| `js/app.js` | 设备结构拆解、知识库、风格、语言、缩放平移、旧版演示播放器、设备命令行，约 1100 行（见下） |
| `js/lessons/*.js` | 课程数据，每个文件往 `LESSONS` 里登记一课，只有数据不写绘图代码。现在有 `route.js`（IP 寻址与路由表）和 `router-inside.js`（路由器机框、接口板内部的 4 个流程） |
| `tools/build-single.js` | 打包在线预览的单文件 |
| `prototypes/` | 评审用的可点击原型，独立页面，不被主站引用。`m1-player/` 是 M1 播放器原型（spec 001 第 10 节），演示全部迁移后删除 |

### 2.2 `js/app.js` 区块

| 区块 | 主要内容 |
|---|---|
| 语言 | `LANG`、`L(zh,en)` 短文案 |
| 等轴测投影 | `P(x,y,z)` 把三维坐标投到屏幕；`box`、`fRect`、`tText` 等 2.5D 绘图工具 |
| 设备模型 | 路由器槽位 `SLOTS`、子卡 `PICS`、接口表 `IF`；多设备档案 `DEVS`、当前设备 `DEV` |
| 知识库 | `KB`（中文讲解条目）、`KB_EN`（英文）、`SRC`/`SRC_EN`（来源）、`kbOf(key)` 合并取用 |
| 视图 | `view` 当前视图：`chassis` / `board` / `sub` / `port` / `topo`；`render(v)` 重绘，`go(v)` 切换并显示讲解；`RT` 渲染令牌防止旧动画回调 |
| 原理演示 | `DEMOS[设备]` 登记演示 `{id, zh, en, kb, draw, flows}`，或 `{id, zh, en, kb, lesson}`（交给 `Engine` 按 `LESSONS[lesson]` 播放）；平面拓扑工具 `tNode`、`tLink`、`tTable`、`tPkt`、`later` |
| 引线标注 | `CALLOUTS`，部分风格显示编号引线 |
| 缩放平移 | `vt` 变换、`fitView`、指针事件；点击用 `elementFromPoint` 判定 |
| 讲解面板 | `showInfo(key)` 渲染一句话说明、要点、配置示例 |
| 报文动画（旧） | 还没迁移的演示用的旧播放器：`playFlow`、`runStep`、`later`、`data-hide`；全部迁移后删除（spec 002 第 7 节） |
| 卡片 | `Cards`：卡片折叠、命令行卡片开关、卡片标题 |
| 命令行 | `exec(line)` 解析命令；候选配置 `CIF` 与运行配置 `IF` 两阶段，`commit` 生效 |
| 风格与进度 | `SKINS`、`setSkin`、`markSeen` 已探索进度 |

### 2.3 旧版动画数据（迁移中）

一个流程（flow）：

```js
{ name, color, tok, foot,           // 名称、颜色、默认报文标签、结束语
  steps: [{ t,                       // 这一步的说明文字
            hl: ['id', ...],         // 高亮的部件
            paths: [[[x,y],...]],    // 报文沿这些折线移动
            pulse: [x,y],            // 或者：在某点脉冲（表示处理）
            tok, dur }] }            // 这一步的报文标签、时长
```

随步骤出现的元素用 `later(el, 流程, 步骤[, 截止步骤])` 标记，表格行用 `hide:'流程:步骤'` 标记。

### 2.4 旧版的问题（M1 正在解决）

1. **报文只是一个带文字的圆点**，看不到结构和字段（产品规划书「问题一」）。
2. **步骤自动跳转**（`setTimeout(next, 1500)`），学习者来不及读（「问题二」）。
3. **内容和绘图写在一起**：每个演示的拓扑、表格、步骤都写在各自的 `topoXxx()` 函数里，坐标和文字混在代码中，新增课程成本高，也很难检查内容是否准确。
4. 单文件 1100 行，继续堆课程会难以维护。

## 3. 学习引擎（M1）

> 下面 3.1～3.3 是 M0 时写的方向，已按 [spec 001](specs/001-step-player-and-packet-inspector.md) 和 [spec 002](specs/002-stage-layout-lesson-data-migration.md) 实现；课程数据的准确格式见 3.5 和 spec 002 第 5 节。

### 3.1 思路：引擎和内容分开

```
课程数据（纯数据，可审阅）      引擎（通用代码）
  场景：设备、链路、坐标   ──▶   拓扑绘制
  步骤：说明、动作          ──▶   分步播放器（手动为主）
  报文：分层、字段、改动    ──▶   报文透视面板 + 舞台报文块
  表项：每一步的表          ──▶   表项面板
  命令：配置示例            ──▶   模拟命令行
```

新增一课只写数据，不写绘图代码。数据里的每个事实都可以对照来源检查。

### 3.2 报文模型

报文是分层的数据（见 [ADR 0002](adr/0002-layered-packet-model.md)）：

```js
pkt: [
  { layer: 'eth',  fields: { dmac: 'R1-GE0/1/0', smac: 'PC', type: '0x0800' } },
  { layer: 'ipv4', fields: { src: '10.0.1.10', dst: '10.0.13.2', ttl: 64, proto: 6 } },
  { layer: 'tcp',  fields: { sport: 50000, dport: 443 } },
  { layer: 'data', fields: { note: '应用数据' } }
]
```

每一步可以对报文做操作，引擎负责算出新报文并标出改动：

```js
ops: [
  { set: ['eth.dmac', 'R2-GE0/1/0'] },     // 改字段
  { set: ['ipv4.ttl', 63] },
  { push: { layer: 'mpls', fields: { label: 1024, exp: 0, s: 1, ttl: 255 } } },  // 封装一层
  { pop: 'mpls' }                          // 解封装一层
]
```

- 层的定义（名称、颜色变量、字段列表、字段中英文名、说明）放在协议字典 `LAYERS` 里，所有课程共用。
- 层颜色用 CSS 变量（`--l-eth`、`--l-ip` 等），每种风格可以重定义。

### 3.3 分步播放器

- 状态：`{ lesson, flow, step, auto: false }`。
- 每一步的状态（报文、表项、显示的元素）由「初始状态 + 前 N 步的操作」计算出来，所以可以任意跳到第 N 步，也可以后退（见 [ADR 0003](adr/0003-manual-step-player.md)）。
- 默认手动：动画播完停住，等学习者点「下一步」。

### 3.4 文件拆分

已定：拆成多个按顺序加载的 `<script>`，不引入构建（[ADR 0004](adr/0004-split-scripts-no-build.md)）。

### 3.5 课程数据格式（已实现）

```js
LESSONS.route = {
  id, kb, t: {zh, en}, src: [...],          // 讲解条目、标题、来源
  scene: { nodes: [{id, x, y, vy, ...}], links: [...] },   // 拓扑（vx/vy 是手机竖排坐标）
  tables: { 'r1.rt': {cols, rows: [{id, ...}]} },          // 基础表项
  cli: {...},                               // 课程内命令行的接口等数据
  flows: [{ id, t, kb, tbls, init, start, foot,
            steps: [{ dev, hl, ops, tb, cli, t, pts }] }]
}
```

- 某一步的状态 = 基础表项 + `flow.init` + 依次重放第 1～N 步的 `ops`（`stateAt`）。跳步、上一步、动画播完都用同一个函数画静态画面（`showStatic`），所以和顺序播放一致，`tests/smoke.js` 会随机跳步检查。
- `ops`：`add` / `del` / `set` 改报文层，`move` 移动报文，`at` 把报文放到某设备，`clear` 清空，`row` 增删表项行，`cell` 改单元格。`fly` 只做动画：路由条目沿链路飞进设备（spec 002 5.2）。
- **外部场景**（spec 002 第 2 批）：课程写了 `ext:{pts, paths}` 时，引擎不画自己的拓扑，而是在 app.js 画好的机框图、单板图上播放。`pts` 是三维点，经 `P()` 投影；`move:['a','b']` 沿 `paths['a>b']` 的折线走；步骤的 `dev`、`hl` 用场景里的 `data-id`（如 `slot:1`）。报文块、轨迹、标签按 `upx()` 保持屏幕大小，缩放平移时 `Engine.rescale()` 重摆。课程可以是函数（`LESSONS.rboard = n => ({...})`），挂载时传入槽位号。app.js 里 `extLesson()` 决定当前视图用哪个课程，`startFlow(i)` 挂载并播放，步骤条上的「✕ 结束演示」回到探索状态。
- 舞台上的流动效果由状态算出：全程预览（流程里所有 `move` 的路径）、轨迹（第 1～N 步的 `move`）、查表标签（本步的「★ 选中」或新增行）；宽屏上查表标签到右侧表项行的连线画在整页固定的 `#lkovl` 上。
- `tb` 给表项行加标记：新增、删除、匹配、★ 选中、未生效（灰）；卡片下方只显示用到的标记的图例。
- 播放中点「下一步」只把本步播完（`Engine.next`）。
