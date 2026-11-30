# room-planning / 3d

机房规划域的 **可复用 3D 零件** 目录。后续新增立面、屋面设备、剖视零件时：

1. 在本目录增加模块（`*.js`）或指向 `assets/mdes-3d/` 的条目  
2. 写入 [`catalog.json`](./catalog.json) 的稳定 `id`  
3. 场景里用 `Object3D.name = id`（及 `-left` / `-right` 等后缀）便于调试与复用

| id | 说明 |
|---|---|
| `a02-facade-shell` | AI DC示意图 A02 外壳，左右半组可做裂开入场 |
| `a02-palette` | 与园区 campus A02 一致的色板 |
| `rack-42u` / `atlas950-superpod` / `sdec-micro-module-door` | 产品 GLB，详见 `assets/mdes-3d/catalog.json` |

产品 GLB 经 `scripts/stamp-mdes-3d.py` 写入溯源元数据与亚视觉几何指纹；台账见 `data/mdes-3d-fingerprints.json`，说明见 [`assets/mdes-3d/README.md`](../../assets/mdes-3d/README.md)。

渲染入口仍在 `room-planning/renderers/`（按 `data-renderer` 懒加载）；零件模块只提供几何/材质，不挂页面生命周期。
