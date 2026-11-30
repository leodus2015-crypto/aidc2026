#!/usr/bin/env python3
"""Stamp AIDC provenance into mdes-3d glTF/GLB assets and refresh catalog hashes.

Layers:
  1. asset.copyright / asset.generator + extras.aidcProvenance (readable)
  2. Sub-visual POSITION micro-jitter keyed by asset id (harder to strip)
  3. SHA-256 registry in assets/mdes-3d/catalog.json + data/mdes-3d-fingerprints.json

Usage:
  python3 scripts/stamp-mdes-3d.py              # stamp all .glb under assets/mdes-3d
  python3 scripts/stamp-mdes-3d.py --verify     # check registry matches files
  python3 scripts/stamp-mdes-3d.py path/to.glb  # stamp one file
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import struct
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MDES = ROOT / "assets" / "mdes-3d"
CATALOG = MDES / "catalog.json"
REGISTRY = ROOT / "data" / "mdes-3d-fingerprints.json"
TZ_CN = timezone(timedelta(hours=8))

OWNER = "AIDC 2026"
SITE = "https://www.aidc2026.cn"
COPYRIGHT = "© AIDC 2026 · www.aidc2026.cn — site display only; redistribution prohibited without written permission"
GENERATOR = "AIDC mdes-3d provenance stamp"
LICENSE = (
    "Internal / site display on aidc2026.cn. "
    "Redistribution, sublicensing, or use in third-party products requires written permission."
)
# ~0.02 mm — invisible at cabinet scale, recoverable by statistical match.
FINGERPRINT_AMPLITUDE = 2.0e-5


def now_iso() -> str:
    return datetime.now(TZ_CN).replace(microsecond=0).isoformat()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fingerprint_id(asset_id: str) -> str:
    return hashlib.sha256(f"aidc-mdes-3d|{asset_id}|v1".encode()).hexdigest()[:16]


def asset_id_for(path: Path) -> str:
    try:
        rel = path.resolve().relative_to(MDES.resolve()).as_posix()
    except ValueError:
        rel = path.name
    return rel.rsplit(".", 1)[0].replace("/", ".")


def _pad4(data: bytes, pad: bytes = b" ") -> bytes:
    return data + pad * ((4 - (len(data) % 4)) % 4)


def read_glb(path: Path) -> tuple[dict, bytearray]:
    raw = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2:
        raise ValueError(f"{path}: not a glTF 2 GLB")
    offset = 12
    json_chunk = None
    bin_chunk = bytearray()
    while offset + 8 <= len(raw) and offset < length:
        chunk_len, chunk_type = struct.unpack_from("<I4s", raw, offset)
        offset += 8
        chunk = raw[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == b"JSON":
            json_chunk = json.loads(chunk.decode("utf-8").rstrip(" \x00"))
        elif chunk_type == b"BIN\x00":
            bin_chunk = bytearray(chunk)
    if json_chunk is None:
        raise ValueError(f"{path}: missing JSON chunk")
    return json_chunk, bin_chunk


def write_glb(path: Path, gltf: dict, bin_chunk: bytes) -> bytes:
    json_bytes = _pad4(json.dumps(gltf, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    bin_bytes = _pad4(bytes(bin_chunk), pad=b"\x00")
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    out = bytearray()
    out += struct.pack("<4sII", b"glTF", 2, total)
    out += struct.pack("<I4s", len(json_bytes), b"JSON") + json_bytes
    out += struct.pack("<I4s", len(bin_bytes), b"BIN\x00") + bin_bytes
    path.write_bytes(out)
    return bytes(out)


def read_gltf(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def write_gltf(path: Path, gltf: dict) -> None:
    path.write_text(json.dumps(gltf, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def signed_unit(seed: bytes) -> float:
    """Map digest bytes to (-1, 1)."""
    value = int.from_bytes(seed[:8], "big", signed=False)
    return (value / 0xFFFFFFFFFFFFFFFF) * 2.0 - 1.0


def jitter_delta(asset_id: str, vertex_index: int, axis: int) -> float:
    digest = hashlib.sha256(f"{asset_id}|{vertex_index}|{axis}".encode()).digest()
    return signed_unit(digest) * FINGERPRINT_AMPLITUDE


def position_accessor_indices(gltf: dict) -> set[int]:
    indices: set[int] = set()
    for mesh in gltf.get("meshes") or []:
        for prim in mesh.get("primitives") or []:
            attrs = prim.get("attributes") or {}
            if "POSITION" in attrs:
                indices.add(int(attrs["POSITION"]))
    return indices


def _component_format(component_type: int) -> tuple[str, int, int] | None:
    """Return (struct_fmt, byte_width, integer_span) for POSITION components."""
    # 5126 FLOAT, 5122 SHORT, 5120 BYTE, 5123 UNSIGNED_SHORT, 5121 UNSIGNED_BYTE
    table = {
        5126: ("f", 4, 0),
        5122: ("h", 2, 32767),
        5120: ("b", 1, 127),
        5123: ("H", 2, 65535),
        5121: ("B", 1, 255),
    }
    return table.get(component_type)


def apply_mesh_position_fingerprint(gltf: dict, blob: bytearray, asset_id: str) -> int:
    """Jitter mesh POSITION accessors (float or KHR_mesh_quantization integers)."""
    accessors = gltf.get("accessors") or []
    views = gltf.get("bufferViews") or []
    touched = 0
    for acc_index in sorted(position_accessor_indices(gltf)):
        accessor = accessors[acc_index]
        if accessor.get("type") != "VEC3":
            continue
        fmt_info = _component_format(int(accessor.get("componentType") or 0))
        if not fmt_info:
            continue
        fmt, width, int_span = fmt_info
        view_index = accessor.get("bufferView")
        if view_index is None:
            continue
        view = views[view_index]
        count = int(accessor["count"])
        byte_offset = int(view.get("byteOffset") or 0) + int(accessor.get("byteOffset") or 0)
        stride = int(view.get("byteStride") or (width * 3))
        pack = "<3" + fmt
        mins = [math.inf, math.inf, math.inf]
        maxs = [-math.inf, -math.inf, -math.inf]
        for i in range(count):
            base = byte_offset + i * stride
            x, y, z = struct.unpack_from(pack, blob, base)
            idx = touched + i
            if fmt == "f":
                x += jitter_delta(asset_id, idx, 0)
                y += jitter_delta(asset_id, idx, 1)
                z += jitter_delta(asset_id, idx, 2)
            else:
                # ±1 LSB on quantized ints — sub-visual after node dequantization.
                def qdelta(axis: int) -> int:
                    return -1 if signed_unit(
                        hashlib.sha256(f"{asset_id}|{idx}|{axis}|q".encode()).digest()
                    ) < 0 else 1

                lo = -int_span if fmt in ("h", "b") else 0
                hi = int_span
                x = max(lo, min(hi, int(x) + qdelta(0)))
                y = max(lo, min(hi, int(y) + qdelta(1)))
                z = max(lo, min(hi, int(z) + qdelta(2)))
            struct.pack_into(pack, blob, base, x, y, z)
            mins[0], mins[1], mins[2] = min(mins[0], x), min(mins[1], y), min(mins[2], z)
            maxs[0], maxs[1], maxs[2] = max(maxs[0], x), max(maxs[1], y), max(maxs[2], z)
        if "min" in accessor:
            accessor["min"] = [int(v) if fmt != "f" else float(v) for v in mins]
        if "max" in accessor:
            accessor["max"] = [int(v) if fmt != "f" else float(v) for v in maxs]
        touched += count
    return touched


def build_provenance(asset_id: str, *, fingerprinted: bool, vertices: int) -> dict:
    return {
        "schema": "aidc.mdes3d.provenance/v1",
        "owner": OWNER,
        "site": SITE,
        "assetId": asset_id,
        "fingerprintId": fingerprint_id(asset_id),
        "fingerprintApplied": fingerprinted,
        "fingerprintAmplitudeM": FINGERPRINT_AMPLITUDE if fingerprinted else 0,
        "fingerprintVertices": vertices,
        "license": LICENSE,
        "stampedAt": now_iso(),
    }


def stamp_gltf_dict(gltf: dict, asset_id: str, *, fingerprinted: bool, vertices: int) -> None:
    asset = gltf.setdefault("asset", {"version": "2.0"})
    asset["version"] = asset.get("version") or "2.0"
    asset["copyright"] = COPYRIGHT
    asset["generator"] = GENERATOR
    extras = gltf.setdefault("extras", {})
    extras["aidcProvenance"] = build_provenance(asset_id, fingerprinted=fingerprinted, vertices=vertices)


def already_fingerprinted(gltf: dict, asset_id: str) -> bool:
    prov = (gltf.get("extras") or {}).get("aidcProvenance") or {}
    return bool(
        prov.get("fingerprintApplied")
        and prov.get("fingerprintId") == fingerprint_id(asset_id)
    )


def stamp_glb(path: Path, *, force: bool = False) -> dict:
    asset_id = asset_id_for(path)
    gltf, blob = read_glb(path)
    prior = (gltf.get("extras") or {}).get("aidcProvenance") or {}
    had_fingerprint = already_fingerprinted(gltf, asset_id)
    do_jitter = (force or not had_fingerprint) and bool(blob)
    vertices = 0
    if do_jitter:
        vertices = apply_mesh_position_fingerprint(gltf, blob, asset_id)
    fingerprinted = had_fingerprint or vertices > 0
    vertex_count = vertices if do_jitter else int(prior.get("fingerprintVertices") or 0)
    stamp_gltf_dict(gltf, asset_id, fingerprinted=fingerprinted, vertices=vertex_count)
    raw = write_glb(path, gltf, blob)
    digest = sha256_bytes(raw)
    prov = gltf["extras"]["aidcProvenance"]
    return {
        "path": path.relative_to(ROOT).as_posix(),
        "assetId": asset_id,
        "sha256": digest,
        "bytes": len(raw),
        "fingerprintId": prov["fingerprintId"],
        "fingerprintApplied": prov["fingerprintApplied"],
        "fingerprintVertices": prov.get("fingerprintVertices", 0),
        "jittered": do_jitter and vertices > 0,
    }


def stamp_gltf_file(path: Path) -> dict:
    """Metadata-only stamp for .gltf (external .bin left unchanged)."""
    asset_id = asset_id_for(path)
    gltf = read_gltf(path)
    stamp_gltf_dict(gltf, asset_id, fingerprinted=False, vertices=0)
    write_gltf(path, gltf)
    raw = path.read_bytes()
    return {
        "path": path.relative_to(ROOT).as_posix(),
        "assetId": asset_id,
        "sha256": sha256_bytes(raw),
        "bytes": len(raw),
        "fingerprintId": fingerprint_id(asset_id),
        "fingerprintApplied": False,
        "fingerprintVertices": 0,
        "jittered": False,
    }


def collect_targets(explicit: list[Path] | None) -> list[Path]:
    if explicit:
        return [p if p.is_absolute() else ROOT / p for p in explicit]
    paths = sorted(MDES.rglob("*.glb")) + sorted(MDES.rglob("*.gltf"))
    return [p for p in paths if p.is_file() and "source" not in p.parts]


def update_catalog(entries: list[dict]) -> None:
    if not CATALOG.is_file():
        return
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    by_rel = {e["path"].removeprefix("assets/mdes-3d/"): e for e in entries}
    catalog["provenance"] = {
        "schema": "aidc.mdes3d.provenance/v1",
        "owner": OWNER,
        "site": SITE,
        "license": LICENSE,
        "updatedAt": now_iso(),
        "stampScript": "scripts/stamp-mdes-3d.py",
    }
    note = catalog.get("note") or ""
    marker = "素材含 AIDC 溯源标记"
    if marker not in note:
        catalog["note"] = (note.rstrip() + " " + marker + "（extras.aidcProvenance + 亚视觉几何指纹），详见 data/mdes-3d-fingerprints.json。").strip()

    for product in catalog.get("products") or []:
        files_prov = {}
        for key in ("file", "overviewFile", "interconnectFile", "rackFile"):
            rel = product.get(key)
            if not rel or rel not in by_rel:
                continue
            entry = by_rel[rel]
            files_prov[key] = {
                "path": rel,
                "fingerprintId": entry["fingerprintId"],
                "sha256": entry["sha256"],
                "fingerprintApplied": entry["fingerprintApplied"],
                "bytes": entry["bytes"],
            }
            name = Path(rel).name
            for file_entry in product.get("files") or []:
                if file_entry.get("path") == name:
                    file_entry["bytes"] = entry["bytes"]
                    file_entry["sha256"] = entry["sha256"]
                    file_entry["fingerprintId"] = entry["fingerprintId"]
        if files_prov:
            # Primary file summary + per-role map for multi-GLB products.
            primary = files_prov.get("file") or files_prov.get("rackFile") or next(iter(files_prov.values()))
            product["provenance"] = {
                "fingerprintId": primary["fingerprintId"],
                "sha256": primary["sha256"],
                "fingerprintApplied": primary["fingerprintApplied"],
                "files": files_prov,
            }
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_registry(entries: list[dict]) -> None:
    payload = {
        "version": 1,
        "updated_at": now_iso(),
        "owner": OWNER,
        "site": SITE,
        "license": LICENSE,
        "amplitude_m": FINGERPRINT_AMPLITUDE,
        "assets": [
            {
                "path": e["path"],
                "assetId": e["assetId"],
                "sha256": e["sha256"],
                "bytes": e["bytes"],
                "fingerprintId": e["fingerprintId"],
                "fingerprintApplied": e["fingerprintApplied"],
                "fingerprintVertices": e["fingerprintVertices"],
            }
            for e in sorted(entries, key=lambda x: x["path"])
        ],
    }
    REGISTRY.parent.mkdir(parents=True, exist_ok=True)
    REGISTRY.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def verify() -> int:
    if not REGISTRY.is_file():
        print("missing registry:", REGISTRY, file=sys.stderr)
        return 1
    registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    failed = 0
    for entry in registry.get("assets") or []:
        path = ROOT / entry["path"]
        if not path.is_file():
            print("MISSING", entry["path"])
            failed += 1
            continue
        digest = sha256_bytes(path.read_bytes())
        ok_hash = digest == entry["sha256"]
        # Metadata check for glb/gltf
        meta_ok = True
        if path.suffix.lower() == ".glb":
            gltf, _ = read_glb(path)
            prov = (gltf.get("extras") or {}).get("aidcProvenance") or {}
            meta_ok = (
                prov.get("fingerprintId") == entry["fingerprintId"]
                and (gltf.get("asset") or {}).get("copyright") == COPYRIGHT
            )
        elif path.suffix.lower() == ".gltf":
            gltf = read_gltf(path)
            prov = (gltf.get("extras") or {}).get("aidcProvenance") or {}
            meta_ok = prov.get("fingerprintId") == entry["fingerprintId"]
        status = "OK" if ok_hash and meta_ok else "FAIL"
        if status != "OK":
            failed += 1
        print(f"{status}  {entry['path']}  hash={'match' if ok_hash else 'DIFF'}  meta={'ok' if meta_ok else 'bad'}")
    print(json.dumps({"verified": len(registry.get("assets") or []), "failed": failed}, indent=2))
    return 1 if failed else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paths", nargs="*", type=Path, help="Optional GLB/glTF paths")
    parser.add_argument("--verify", action="store_true", help="Verify registry hashes/metadata")
    parser.add_argument("--force", action="store_true", help="Re-apply geometric fingerprint even if already stamped")
    parser.add_argument("--metadata-only", action="store_true", help="Skip vertex jitter (GLB metadata only)")
    args = parser.parse_args()

    if args.verify:
        return verify()

    targets = collect_targets(args.paths or None)
    if not targets:
        print("no targets under", MDES, file=sys.stderr)
        return 1

    entries: list[dict] = []
    for path in targets:
        if path.suffix.lower() == ".glb":
            if args.metadata_only:
                gltf, blob = read_glb(path)
                asset_id = asset_id_for(path)
                stamp_gltf_dict(gltf, asset_id, fingerprinted=False, vertices=0)
                raw = write_glb(path, gltf, blob)
                entries.append(
                    {
                        "path": path.relative_to(ROOT).as_posix(),
                        "assetId": asset_id,
                        "sha256": sha256_bytes(raw),
                        "bytes": len(raw),
                        "fingerprintId": fingerprint_id(asset_id),
                        "fingerprintApplied": False,
                        "fingerprintVertices": 0,
                        "jittered": False,
                    }
                )
            else:
                entries.append(stamp_glb(path, force=args.force))
        elif path.suffix.lower() == ".gltf":
            entries.append(stamp_gltf_file(path))
        print(
            f"stamped {path.relative_to(ROOT)}  "
            f"fp={entries[-1]['fingerprintId']}  "
            f"jitter={'yes' if entries[-1]['jittered'] else 'no'}  "
            f"verts={entries[-1]['fingerprintVertices']}"
        )

    update_catalog(entries)
    write_registry(entries)
    print(json.dumps({"stamped": len(entries), "registry": REGISTRY.relative_to(ROOT).as_posix()}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
