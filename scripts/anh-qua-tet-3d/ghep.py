#!/usr/bin/env python3
"""Đưa ảnh đã dựng (scene.py, cups.py) vào web và làm ảnh đăng bài, ảnh hiện khi gửi link.
Chạy trong thư mục chứa ảnh: python3 <repo>/scripts/anh-qua-tet-3d/ghep.py"""
import importlib.util
from pathlib import Path
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parents[2]
sp = importlib.util.spec_from_file_location("aq", R / "scripts/anh-qua-tet-dn.py"); aq = importlib.util.module_from_spec(sp); sp.loader.exec_module(aq)
P, A = R / "assets/img/products", R / "assets/img/ads"
def web(src, out, size, q=86):
    f = Path(src + "_hi.png")
    if not f.exists(): return print("thiếu", f)
    Image.open(f).convert("RGB").resize(size, Image.LANCZOS).save(P / out, quality=q, method=6)
def main():
    web("hero_phuc-lanh", "qtdn-hero.webp", (1200, 1114)); web("twenty", "qtdn-20-buoi-sang.webp", (1200, 960)); web("morning", "qtdn-sang.webp", (960, 720))
    for st in aq.D["sets"]:
        i = st["id"]; f = Path(f"card_{i}_hi.png")
        if not f.exists(): print("thiếu", f); continue
        web(f"card_{i}", f"qtdn-{i}.webp", (1200, 1000))
        im = Image.new("RGB", (1200, 1200), aq.CREAM); im.paste(Image.open(f).convert("RGB").resize((1200, 1000), Image.LANCZOS), (0, 0)); d = ImageDraw.Draw(im)
        s = "  ·  ".join(aq.parts(st)); z = 36
        while aq.tw(s, "BeVietnamPro-600", z) > 1110: z -= 1
        aq.text(d, (600, 1062), st["for"], "PlayfairDisplay-600", 38, aq.RED, "m"); aq.text(d, (600, 1118), s, "BeVietnamPro-600", z, aq.GREEN, "m")
        aq.text(d, (600, 1166), "thucduonglanh.vn  ·  Hộp quà trong ảnh là minh họa", "BeVietnamPro-400", 23, (110, 100, 85), "m")
        im.save(A / f"qtdn-{i}.jpg", quality=89, optimize=True)
    f = Path("share_phuc-lanh_hi.png")
    if not f.exists(): return print("thiếu", f)
    im = Image.open(f).convert("RGB").resize((1200, 630), Image.LANCZOS); d = ImageDraw.Draw(im); C = (255, 243, 220)
    aq.text(d, (48, 82), "QUÀ TẾT DOANH NGHIỆP 2027", "BeVietnamPro-700", 23, (244, 201, 107))
    for k, l in enumerate(["Hết Tết,", "món quà vẫn còn", "trên bàn ăn"]): aq.text(d, (46, 162 + k * 68), l, "PlayfairDisplay-600", 54, C)
    aq.text(d, (48, 352), "Thực Dưỡng Lành", "BeVietnamPro-600", 25, C)
    im.save(A / "qtdn-chia-se.jpg", quality=89, optimize=True)
if __name__ == "__main__": main()
