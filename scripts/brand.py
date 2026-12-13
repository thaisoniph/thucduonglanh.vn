"""Cấu hình thương hiệu cho CRM nhiều công ty (GĐ1 CRM Việt An, 10/12/2026).
Mỗi công ty 1 tệp brands/<key>.json: tên, cặp chữ thay (replace), tính năng tắt (off), màu (css), cấu hình CRM (cfg).
tdl = bản gốc, không thay gì. Dùng trong build.py (CRM) và để chép máy chủ api sang bản công ty khác:
  python3 scripts/brand.py vietan api build-vietan/api
"""
import json, os, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEXT = {".js", ".html", ".css", ".json", ".webmanifest", ".md", ".toml", ".txt", ".sql", ""}


def load(key=None):
    key = key or os.environ.get("CRM_BRAND") or "tdl"
    f = ROOT / "brands" / (key + ".json")
    if not f.exists():
        raise SystemExit("❌ Không có brands/" + key + ".json")
    b = json.loads(f.read_text("utf-8"))
    b["replace"] = [[a, c.replace("{domain_re}", b.get("domain", "").replace(".", "\\.")).replace("{domain}", b.get("domain", ""))] for a, c in b.get("replace", [])]
    return b


def text(s, b):
    for a, c in b["replace"]:
        s = s.replace(a, c)
    return s


def apply_tree(d, b):
    """Thay chữ trong mọi tệp chữ của thư mục d (bỏ qua ảnh, node_modules)."""
    if not b["replace"]:
        return
    for p in Path(d).rglob("*"):
        if p.is_file() and "node_modules" not in p.parts and (p.suffix in TEXT or p.name.startswith("_")):
            s = p.read_text("utf-8", errors="strict")
            t = text(s, b)
            if t != s:
                p.write_text(t, "utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("Cách dùng: python3 scripts/brand.py <brand> <thư mục nguồn> <thư mục ra>")
    b, src, out = load(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(src, out, ignore=shutil.ignore_patterns("node_modules", ".wrangler", ".dev.vars"))
    apply_tree(out, b)
    w = ROOT / "brands" / b["key"] / "wrangler.toml"  # máy chủ riêng của công ty (tên worker, D1, biến OFF)
    if w.exists() and (out / "wrangler.toml").exists():
        (out / "wrangler.toml").write_text(w.read_text("utf-8").replace("__OFF__", ",".join(b.get("off", []))), "utf-8")
    print("Đã chép", src, "→", out, "cho", b["name"])
