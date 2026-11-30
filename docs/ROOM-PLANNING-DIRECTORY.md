# 机房规划：HTML 目录与页面解耦设计

本文约定「机房规划」五栏目的文件布局、页内瀑布流、中英 / 响应式，以及后续精细 3D 渲染的扩展点。  
栏目 IA 见计划「机房规划栏目重组」；全站规范仍以 `docs/DEVELOPMENT-STANDARDS.md`、`docs/SITE-ARCHITECTURE.md` 为准。

## 1. 目标

| 目标 | 做法 |
|---|---|
| 栏目解耦 | 五个导航叶子各一个**独立 entry HTML**，互不 iframe 嵌套站点壳 |
| 内容多但不深 | 单页内**瀑布流分区**（section stack），用页内切换代替多级子导航 |
| 中英 / PC / 手机 | 沿用 `AidcI18n` + `theme.css`；瀑布流桌面多栏、窄屏单列 |
| 3D 可升级 | 视口只挂 `data-renderer` 宿主；引擎与场景模块可替换，不绑死在页面脚本里 |

## 2. 推荐目录树

在仓库根下新增领域目录 `room-planning/`（与 `inference/`、`topic/` 同级），五个栏目入口均落在此目录：

```text
aidc/
├── room-planning/
│   ├── overview.html              # 1 数据中心总览（站点默认入口）
│   ├── layout-2d.html             # 2 2D数据中心布局
│   ├── layout-3d.html             # 3 3D数据中心布局
│   ├── power.html                 # 4 机房供电
│   ├── clearances.html            # 5 机房层高承重
│   ├── assets/                    # 本域示意图、剖面 SVG、贴图（非引擎代码）
│   │   ├── campus-hero.webp
│   │   ├── section-2d.svg
│   │   └── section-3d.svg
│   ├── 3d/                        # 可复用 3D 零件（立面/色板/索引；GLB 仍在 assets/mdes-3d）
│   │   ├── README.md
│   │   ├── catalog.json           # 稳定 id → 模块/资产
│   │   └── a02-facade.js          # A02 外壳（可左右裂开）
│   └── renderers/                 # 可替换的 3D/高级可视化模块（按需懒加载）
│       ├── registry.js            # 注册表：id → dynamic import()
│       ├── three-campus.js        # 园区级场景
│       ├── three-wuhu-stack.js    # 全部楼层 / PoD 立体模型
│       ├── three-power-path.js
│       └── .gitkeep               # 预留 finer-*/ gaussian-*/ tileset-* 等
│
├── js/room-planning/
│   ├── shared/
│   │   ├── waterfall.css.js       # 若仅 CSS 则放 css；此处放共享 DOM 行为
│   │   ├── view-toggle.js         # 平面图 | 立体模型 切换（URL ?view=plan|model）
│   │   ├── renderer-host.js       # 挂载/销毁/主题与语言刷新钩子
│   │   └── compare-table.js       # 总览选型表、层高对照表共用
│   ├── overview-page.js
│   ├── layout-2d-page.js
│   ├── layout-3d-page.js
│   ├── power-page.js
│   └── clearances-page.js
│
├── css/room-planning/
│   ├── shared.css                 # 瀑布流、section、页内 tab、窄屏
│   ├── overview.css
│   ├── layout.css                 # 2D/3D 布局页共用壳
│   ├── power.css
│   └── clearances.css
│
├── i18n/
│   ├── room-planning-overview.{zh,en}.json
│   ├── room-planning-layout-2d.{zh,en}.json
│   ├── room-planning-layout-3d.{zh,en}.json
│   ├── room-planning-power.{zh,en}.json
│   └── room-planning-clearances.{zh,en}.json
│
└── data/room-planning/            # 可选：对照表数值、层高案例/建议值 JSON
    ├── compare.json
    └── clearances.json
```

### 2.1 为何不用继续堆在根目录 `ai-dc-*.html`

- 五个栏目已是**并列产品入口**，不应再挂在 `ai-dc-design.html?tab=` 下。
- 根目录 HTML 已过多；`room-planning/` 与导航列「机房规划」语义对齐，后续增删不影响算力规划 Tab。
- 旧 URL（`ai-dc-power.html`、`ai-dc-room-layout.html` 等）用 Nginx 301 到新路径，符合「优先 301、不长期保留空壳」规范。

### 2.2 页面 ID（`data-i18n-page`）

| 文件 | page-id |
|---|---|
| `room-planning/overview.html` | `room-planning-overview` |
| `room-planning/layout-2d.html` | `room-planning-layout-2d` |
| `room-planning/layout-3d.html` | `room-planning-layout-3d` |
| `room-planning/power.html` | `room-planning-power` |
| `room-planning/clearances.html` | `room-planning-clearances` |

`js/<page-id>-page.js` 在本设计中收拢为 `js/room-planning/<short>-page.js`，注册表 `assets` 写实际路径即可。

## 3. 单页瀑布流骨架（五页共用）

每个 entry 页同一结构，避免「栏目里再套栏目」：

```html
<body data-i18n-page="room-planning-overview">
  <header><!-- 全站顶栏 + mega-nav --></header>
  <main class="rp-waterfall">
    <section id="hero" class="rp-section">…</section>
    <section id="primary" class="rp-section">…</section>
    <section id="secondary" class="rp-section">…</section>
    <section id="related" class="rp-section">…</section>
  </main>
  <footer><!-- 备案 --></footer>
</body>
```

### 3.1 各页分区建议

**overview（总览）**

1. Hero：一园两楼一句话  
2. Campus：总图 / 轻量 3D 宿主 `#renderer-campus`  
3. Sections：并排 2D/3D 剖面  
4. Compare：选型表 + CTA  
5. Related：链到供电、层高  

**layout-2d / layout-3d**

1. Hero：标题 + 固定副标题  
2. View toggle：平面图 | 立体模型（改变下方宿主，不跳转新栏目）  
3. Viewport：`#view-plan`（SVG/图）与 `#view-model`（`data-renderer="…"`）互斥显示  
4. Paths：同层或跨层供电供冷说明（瀑布下一段）  
5. Related：对侧布局、层高、供电、液冷微模块（侧链）  

**power**

1. Hero：园区共用供电  
2. Topology：园区级路径宿主  
3. Taps：A01/A02 接入点说明  
4. Boundary：楼内配电见布局页  

**clearances**

1. Hero：层高承重对照说明  
2. Compare：桌面双栏 / 手机上下叠；案例尺寸 vs 规划建议值  
3. Notes：口径与免责  
4. Related：回 2D/3D 布局  

### 3.2 响应式

- `css/room-planning/shared.css`：`.rp-waterfall` 纵向间距；`.rp-split` 桌面 `grid 1fr 1fr`，`max-width:768px` 改为单列。  
- 3D 宿主：`min-height` 桌面约 `min(62vh, 640px)`，手机约 `min(52vh, 420px)`；WebGL 失败显示既有 fallback 文案。  
- 页内 toggle 使用原生 `button` + `aria-pressed`；触控目标 ≥ 44px。  
- 对照表：窄屏改为卡片列表，避免整页横向滚动。

### 3.3 中英文

- 每页独立 `i18n/room-planning-*.{zh,en}.json`，键结构对称。  
- 副标题、剖面注记、表格表头全部走 i18n。  
- `?lang=` + `AidcLocaleBridge`；布局页切换语言时调用 `renderer-host.refreshLocale()`，**禁止整页重载**清场景。

## 4. 平面图 | 立体模型 与扩展性

### 4.1 URL 约定

| 参数 | 含义 |
|---|---|
| `?view=plan` | 平面图（默认） |
| `?view=model` | 立体模型 |
| `?lang=` / 主题 | 沿用全站 |

仅布局页使用 `view`；总览 / 供电 / 层高不强制。

### 4.2 Renderer Host（扩展点）

页面只声明宿主，不内联引擎细节：

```html
<div
  id="view-model"
  class="rp-renderer"
  data-renderer="three-layout-2d-floor"
  data-renderer-options='{"building":"a01"}'
  hidden
></div>
```

`js/room-planning/shared/renderer-host.js` 职责：

1. 读 `data-renderer`，经 `room-planning/renderers/registry.js` **动态 `import()`**。  
2. 统一生命周期：`mount(el, options)` / `unmount()` / `setTheme()` / `setLocale()` / `resize()`。  
3. 首屏不加载未激活的 model 包；切到「立体模型」再拉模块。  
4. 失败时展示 fallback，不影响平面图与正文瀑布流。

后续换「更精细的 3D」时：

- 新增 `room-planning/renderers/fine-layout-3d.js`（或 tileset / 外部引擎适配器）。  
- 在 `registry.js` 登记新 id。  
- HTML 只改 `data-renderer="fine-layout-3d"`（或按功能开关选择），**不必复制整页 HTML**。

液冷微模块等细节：保留 `ai-dc-liquid-rack.html` 作侧链，或迁入 `room-planning/renderers/three-liquid-module.js` 由 layout-3d 相关区挂载，**不回到 mega-nav 并列入口**。

## 5. 导航与旧链

`js/aidc-mega-nav.js`「机房规划」列改为：

1. `room-planning/overview.html`  
2. `room-planning/layout-2d.html`  
3. `room-planning/layout-3d.html`  
4. `room-planning/power.html`  
5. `room-planning/clearances.html`  

Logo / AI DC 规划默认深链建议：`room-planning/overview.html`（机房规划默认）或仍进 `ai-dc-design.html` 算力列——产品定一种即可。

兼容（`deploy/nginx-static-cache.conf`）：

| 旧地址 | 301 到 |
|---|---|
| `/ai-dc-design.html?tab=roomLayout` | `/room-planning/layout-2d.html` |
| `/ai-dc-design.html?tab=roomLayout3d` | `/room-planning/layout-3d.html` |
| `/ai-dc-room-layout.html` | `/room-planning/layout-2d.html?view=plan` |
| `/ai-dc-room-layout-3d.html` | `/room-planning/overview.html` 或 layout 按语义拆 |
| `/ai-dc-power.html` | `/room-planning/power.html` |
| `/ai-dc-liquid-requirements.html` | `/room-planning/clearances.html` |

`ai-dc-design.html` 内可移除 `roomLayout` / `roomLayout3d` Tab（保留其它算力/案例/ROI Tab）。

## 6. 注册与检查

每个新 HTML 必须写入 `data/page-registry.json`：

- `kind: "entry"`，`parents: []`（主导航直达）。  
- `assets`：对应 `js/room-planning/*`、`css/room-planning/*`、i18n、所用 renderer（可选）。  
- 不再把四层/平面作为强制二级 iframe；若 SVG 过大，**可以**用 `embedded` 片段，但默认优先 inline 进瀑布流，减少嵌套壳。

`scripts/check-site.py`、sitemap、canonical 同步新路径。

## 7. 迁移顺序建议

1. 建目录与 `shared` 壳（CSS 瀑布流 + view-toggle + renderer-host + registry 空实现）。  
2. 落地五页 HTML 骨架 + i18n + mega-nav。  
3. 迁内容：总览对比 → layout-2d 平面 → power → clearances → layout-3d / model 渲染器。  
4. 旧 URL 301；从 design Tab 摘掉机房布局项。  
5. 按需替换/增加 `renderers/fine-*`。

## 8. 非目标

- 不为中英复制两套 HTML。  
- 不为手机复制两套 HTML。  
- 不在栏目内再设「平面栏目 / 立体栏目」导航叶子。  
- 不把精细 3D 引擎打进五个 page 主脚本；一律走 `renderers/` + host。
