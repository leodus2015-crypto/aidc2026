import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_runtime_glbs_have_provenance_and_registry():
    registry = json.loads((ROOT / "data" / "mdes-3d-fingerprints.json").read_text(encoding="utf-8"))
    by_path = {entry["path"]: entry for entry in registry["assets"]}
    runtime = [
        "assets/mdes-3d/atlas950-superpod/atlas950-compute.glb",
        "assets/mdes-3d/atlas950-superpod/atlas950-interconnect.glb",
        "assets/mdes-3d/rack-42u/rack-42u-open.glb",
        "assets/mdes-3d/rack-42u/rack-42u-open-lod.glb",
        "assets/mdes-3d/sdec/micro-module-sliding-door.glb",
    ]
    for rel in runtime:
        assert rel in by_path, rel
        raw = (ROOT / rel).read_bytes()
        assert raw[:4] == b"glTF"
        # JSON chunk follows 12-byte header + 8-byte chunk header
        chunk_len = struct.unpack_from("<I", raw, 12)[0]
        chunk = raw[20 : 20 + chunk_len].decode("utf-8").rstrip(" \x00")
        gltf = json.loads(chunk)
        asset = gltf.get("asset") or {}
        prov = (gltf.get("extras") or {}).get("aidcProvenance") or {}
        assert "aidc2026.cn" in (asset.get("copyright") or "").lower()
        assert prov.get("fingerprintId") == by_path[rel]["fingerprintId"]
        # Runtime cabinet/door GLBs should carry geometric fingerprints when mesh data allows.
        if "rack-42u" in rel or "atlas950" in rel or "sdec/" in rel:
            assert prov.get("fingerprintApplied") is True
            assert by_path[rel]["fingerprintVertices"] > 0


def test_stamp_script_verify_clean():
    import subprocess
    import sys

    result = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "stamp-mdes-3d.py"), "--verify"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
