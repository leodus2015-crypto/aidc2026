# mdes-3d · 机柜与微模块 3D 素材

站点运行时加载的 GLB/glTF 放在本目录。权威索引见 [`catalog.json`](./catalog.json)。

## 溯源与水印

入库脚本：[`scripts/stamp-mdes-3d.py`](../../scripts/stamp-mdes-3d.py)

| 层 | 内容 |
|----|------|
| 元数据 | `asset.copyright` / `asset.generator`，以及 `extras.aidcProvenance`（owner、site、assetId、fingerprintId、license） |
| 几何指纹 | 对 mesh `POSITION` 做约 **0.02 mm** 量级的确定性微扰（肉眼不可见，文件级可对照） |
| 台账 | [`data/mdes-3d-fingerprints.json`](../../data/mdes-3d-fingerprints.json) 记录路径、SHA-256、fingerprintId |

```bash
# 戳记全部 .glb / .gltf（跳过 source/ 部件包）
python3 scripts/stamp-mdes-3d.py

# 校验台账
python3 scripts/stamp-mdes-3d.py --verify
```

授权口径：仅供 **aidc2026.cn** 站内展示；未经书面许可不得再分发或用于第三方产品。发现盗用时，用台账哈希 + `fingerprintId` / 几何指纹对照举证。

重建 Atlas 950 后会自动再跑戳记（见 `scripts/build-atlas950-racks.py`）。
