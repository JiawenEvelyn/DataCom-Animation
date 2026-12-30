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
| `js/app.js` | 设备结构拆解、知识库、风格、语言、缩放平移、演示入口（`DEMOS`、`extLesson`）、设备命令行（见下） |
| `js/lessons/*.js` | 课程数据，每个文件往 `LESSONS` 里登记一课，只有数据不写绘图代码。现在有 `route.js`（IP 寻址与路由表，路由器的原理演示）；M2 网络基础模块的 `encap.js`（A1 分层与封装）、`eth.js`（A2 以太网与 MAC）、`ipv4.js`（A3 IPv4 地址与子网，复用 route.js 的场景和 3 个流程，必须在它之后加载）、`arp.js`（A4 ARP）、`icmp.js`（A5 ICMP）、`tcpudp.js`（A6 TCP 与 UDP，时序图场景）、`ipv6.js`（A7 IPv6 地址与 ND）；共用画法 `diagram.js`（`DG`：把报文头按位宽画成字段格子、点字段才出现的细节框，供「认识 X」页使用，必须在用到它的课程之前加载）；`router-inside.js`（路由器机框、接口板内部的 4 个流程）、`switch.js`（MAC 表与 VLAN、Trunk 口、交换机机框）和 `firewall.js`（安全策略与源 NAT、NAT Server、IPsec VPN，以及交换机 / 防火墙共用的机框课程 `dchassis`） |
| `tools/build-single.js` | 打包在线预览的单文件 |

### 2.2 `js/app.js` 区块

| 区块 | 主要内容 |
|---|---|
| 语言 | `LANG`、`L(zh,en)` 短文案 |
| 等轴测投影 | `P(x,y,z)` 把三维坐标投到屏幕；`box`、`fRect`、`tText` 等 2.5D 绘图工具 |
| 设备模型 | 路由器槽位 `SLOTS`、子卡 `PICS`、接口表 `IF`；多设备档案 `DEVS`、当前设备 `DEV` |
| 知识库 | `KB`（中文讲解条目）、`KB_EN`（英文）、`SRC`/`SRC_EN`（来源）、`kbOf(key)` 合并取用。条目字段：`sum` 概述、`sec:[{h,p:[…]}]` 分节段落（如「工作原理」）、`proto:[[名称,说明]]` 常见协议（标题可用 `protoH` 改）、`pts` 要点、`cfg` 配置示例 |
| 视图 | `view` 当前视图：`chassis` / `board` / `sub` / `port` / `topo`；`render(v)` 重绘，`go(v)` 切换并显示讲解；`RT` 渲染令牌防止旧动画回调 |
| 原理演示 | `DEMOS[设备]` 登记演示 `{id, zh, en, kb, lesson}`，交给 `Engine` 按 `LESSONS[lesson]` 播放；「结构」模式的流程由 `extLesson()` 选课程（路由器机框 / 接口板、交换机和防火墙机框） |
| 引线标注 | `CALLOUTS`，部分风格显示编号引线 |
| 缩放平移 | `vt` 变换、`fitView`、指针事件；点击用 `elementFromPoint` 判定 |
| 讲解面板 | `showInfo(key)` 渲染一句话说明、要点、配置示例 |
| 卡片 | `Cards`：卡片折叠、命令行卡片开关、卡片标题 |
| 命令行 | `exec(line)` 解析命令；候选配置 `CIF` 与运行配置 `IF` 两阶段，`commit` 生效 |
| 风格与进度 | `SKINS`、`setSkin`、`markSeen` 已探索进度 |

### 2.3 旧版播放器（已删除）

M1 之前，每个演示的拓扑、表格、步骤写在各自的 `topoXxx()` 绘图函数里，由 `playFlow` / `runStep` 播放：报文只是一个带文字的圆点，步骤自动跳转，内容和绘图混在一起。spec 002 分三批把全部 18 个流程迁到学习引擎后，这套代码在第 3 批删除（2026-12）。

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
- `ops`：`add` / `del` / `set` 改报文层，`ins:[层, 字段, 插在哪层后面]` 把一层插进中间（如 802.1Q 标签插进以太网头），`move` 移动报文，`moves:[[a,b],[a,c]]` 同时走几条链路（泛洪、双向协商），`drop` 丢弃报文（原地留 ✕），`at` 把报文放到某设备，`clear` 清空，`row` 增删表项行，`cell` 改单元格。`fly` 只做动画：路由条目沿链路飞进设备（spec 002 5.2）。
- 平面拓扑的可选项（spec 002 第 3 批）：`scene.areas` 画区域虚线框（`{t, kb, x, y, w, h, v:[手机竖排的 x,y,w,h]}`）；节点 `cls` 加样式类（如 VLAN 颜色 `v10`），`pk:'b'` 让报文块画在节点下方；链路 `cls`（`v10`、`trunk`），`dir:'h'|'v'` 指定走向，`oa`/`ob`（手机 `voa`/`vob`）让一台设备上的多条链路沿边错开。
- **外部场景**（spec 002 第 2 批）：课程写了 `ext:{pts, paths}` 时，引擎不画自己的拓扑，而是在 app.js 画好的机框图、单板图上播放。`pts` 是三维点，经 `P()` 投影；`move:['a','b']` 沿 `paths['a>b']` 的折线走；步骤的 `dev`、`hl` 用场景里的 `data-id`（如 `slot:1`）。报文块、轨迹、标签按 `upx()` 保持屏幕大小，缩放平移时 `Engine.rescale()` 重摆。课程可以是函数（`LESSONS.rboard = n => ({...})`），挂载时传入槽位号。app.js 里 `extLesson()` 决定当前视图用哪个课程，`startFlow(i)` 挂载并播放，步骤条上的「✕ 结束演示」回到探索状态。
- 舞台上的流动效果由状态算出：全程预览（流程里所有 `move` 的路径）、轨迹（第 1～N 步的 `move`）、查表标签（本步的「★ 选中」或新增行）；宽屏上查表标签到右侧表项行的连线画在整页固定的 `#lkovl` 上。
- `tb` 给表项行加标记：新增、删除、匹配、★ 选中、未生效（灰）；卡片下方只显示用到的标记的图例。
- 播放中点「下一步」只把本步播完（`Engine.next`）。
- M2 起新增（第 1 批）：`scene.pad` 宽屏时在拓扑左右各留空白，给较宽的报文块留位置；表定义可写 `look:[选中时, 新增时]` 作为舞台上查表标签的文字、`legend` 作为该表默认图例；表格单元格可写 `[中文, English]`；流程级 `tbls` 可以列多台设备的表名，只显示当前设备有的表；链路 `net` 可写 `[中文, English]`。帧尾 FCS 是独立的报文层 `fcs`，用 `ins:['fcs', 字段, 'data']` 放在最后。
- A1 起新增：流程可以有自己的场景 `flow.scene`（没有时用课程的 `scene`），切换到场景不同的流程时引擎重画并调用 `Engine.onScene`（app.js 里重新适配视图）；节点可写 `h` / `vh` 改高度、`pk:'r'` 把报文块画在右侧（协议栈这类上下都有节点的图）、`dn` 作为「当前设备」显示的名字；`scene.vpad` 是手机竖排时右侧留的空白，`scene.rpad` 是宽屏时右侧留的空白；流程写 `page:true` 是概念页（只有一页，不显示步骤条和气泡，步骤说明显示在右侧讲解）；概念页可写 `flow.pick:{节点id:[操作…]}`，点某个节点时在本步状态上叠加这些操作（A1 用来在被点的层旁边显示该层的数据单位），点空白处恢复；节点和链路可写 `when:[节点id…]`（概念页点了这些节点之一才显示，用于展开细节框）和 `from:n`（从第 n 步起显示）；步骤可写 `tip`（操作提示，如「点击某一层查看介绍」）和 `sec:[{h, p:[...]}]`（分节讲解）。
- **布局**（spec 002 5.5）：宽屏右栏宽度由 CSS 变量 `--cardsw` 控制，分隔条 `#splitter`（app.js 末尾创建）拖动时改写它并存进 `dc-cardsw`；`placeBubble()` 在锚点四周和舞台网格位置中选重叠最少的位置放气泡。
- **模块**（spec 003 第 2 节）：顶部模块栏的第 1 个按钮是设备结构（`MOD='dev'`，原来的设备标签页、结构 | 原理），第 2 个是网络基础（`MOD='m2'`，存 localStorage `dc-mod`）。M2 的课程清单是 app.js 里的 `M2` 数组（`{g, id, code, zh, en, kb, lesson, batch}`，没有 `lesson` 的课显示为「第 N 批开发中」）；`MOD==='m2'` 时 `demos()` 返回这份清单，视图 `{k:'mod'}` 由 `drawMod` 画课程目录卡片，卡片上的进度 = 这课用到的讲解条目中已看过的个数（沿用「已探索」记录）。
