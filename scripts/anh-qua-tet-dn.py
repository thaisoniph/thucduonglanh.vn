#!/usr/bin/env python3
"""Vẽ ảnh các set Quà Tết doanh nghiệp từ data/qua-tet-dn.json: đúng món, đúng số lượng, nhãn sản phẩm giữ nguyên (ảnh tách nền qt-*.webp).
Ra: assets/img/products/qtdn-<set>.webp (trang web, 1200x1000), assets/img/ads/qtdn-<set>.jpg (bài đăng, 1200x1200), assets/img/ads/qtdn-chia-se.jpg (ảnh hiện khi gửi link, 1200x630).
Hộp đỏ trong ảnh là hình minh hoạ. Cần: Pillow, fonttools, brotli. Chạy: python3 scripts/anh-qua-tet-dn.py --ve-phang (kiểu cũ; ảnh đang dùng dựng bằng scripts/anh-qua-tet-3d/)."""
import io, json, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
D = json.loads((ROOT / "data/qua-tet-dn.json").read_text("utf-8"))
PI, AD = ROOT / "assets/img/products", ROOT / "assets/img/ads"
RED, RED2, GOLD, CREAM, GREEN = (158, 35, 28), (112, 20, 17), (232, 196, 132), (253, 246, 233), (12, 82, 51)
H = {"bua": 1.0, "ruoc": .66, "tra": .60, "xidau": 1.24, "curcumin": .78}  # chiều cao tương đối giữa các món
CUT = {k: Image.open(PI / f"qt-{k}.webp").convert("RGBA") for k in H}

_F = {}
def fonts(fam, size):
    if (fam, size) not in _F:
        out = []
        for sub in ("latin", "vietnamese", "latin-ext"):
            t = TTFont(ROOT / f"assets/fonts/{fam}-{sub}.woff2"); cm = set(t.getBestCmap()); t.flavor = None
            b = io.BytesIO(); t.save(b); b.seek(0); out.append((cm, ImageFont.truetype(b, size)))
        _F[(fam, size)] = out
    return _F[(fam, size)]
def runs(s, fam, size):
    for ch in s:
        yield ch, next((f for cm, f in fonts(fam, size) if ord(ch) in cm), fonts(fam, size)[0][1])
def tw(s, fam, size): return sum(f.getlength(c) for c, f in runs(s, fam, size))
def text(d, xy, s, fam, size, fill, anchor="l"):
    x, y = xy
    if anchor == "m": x -= tw(s, fam, size) / 2
    for c, f in runs(s, fam, size):
        d.text((x, y), c, font=f, fill=fill, anchor="ls"); x += f.getlength(c)

def mix(a, b, t): return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))
def hexc(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def flower(im, cx, cy, r, col, core, rot=0):
    d = ImageDraw.Draw(im, "RGBA")
    for i in range(5):
        a = rot + i * 2 * math.pi / 5; px, py = cx + math.cos(a) * r * .62, cy + math.sin(a) * r * .62
        d.ellipse([px - r * .5, py - r * .5, px + r * .5, py + r * .5], fill=col)
    d.ellipse([cx - r * .24, cy - r * .24, cx + r * .24, cy + r * .24], fill=core)
    for i in range(8):
        a = rot + i * math.pi / 4; d.line([cx, cy, cx + math.cos(a) * r * .5, cy + math.sin(a) * r * .5], fill=core, width=max(1, int(r * .05)))

def branch(W, Hh, s, mai):
    """Cành đào / cành mai ở góc trên phải (vẽ gấp 2 rồi thu nhỏ cho mịn)."""
    im = Image.new("RGBA", (W * 2, Hh * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    col = (96, 52, 36, 255); X, Y = W * 2, 0
    pts = [(X + 20, Y + 150 * s), (X - 130 * s, Y + 175 * s), (X - 290 * s, Y + 120 * s), (X - 430 * s, Y + 165 * s), (X - 560 * s, Y + 110 * s)]
    for i in range(len(pts) - 1): d.line([pts[i], pts[i + 1]], fill=col, width=int((15 - 3 * i) * s))
    twigs = [((X - 130 * s, 175 * s), (X - 200 * s, 300 * s)), ((X - 290 * s, 120 * s), (X - 330 * s, 20 * s)), ((X - 430 * s, 165 * s), (X - 480 * s, 265 * s)), ((X - 200 * s, 300 * s), (X - 180 * s, 390 * s))]
    for a, b in twigs: d.line([a, b], fill=col, width=int(6 * s))
    pet, core = ((247, 200, 72, 255), (190, 90, 20, 255)) if mai else ((246, 168, 178, 255), (178, 40, 60, 255))
    for x, y, r, ro in [(-60, 160, 46, .2), (-150, 200, 40, 1), (-215, 310, 48, .5), (-178, 395, 34, 0), (-250, 118, 38, .9), (-335, 25, 42, .3), (-375, 140, 46, .7), (-485, 268, 38, .1), (-470, 140, 34, .4), (-560, 108, 42, .8)]:
        flower(im, X + x * s, y * s, r * s, pet, core, ro)
    for x, y in [(-105, 250), (-300, 190), (-420, 220), (-520, 175), (-270, 40)]: d.ellipse([X + (x - 11) * s, (y - 11) * s, X + (x + 11) * s, (y + 11) * s], fill=pet)
    return im.resize((W, Hh), Image.LANCZOS)

def item(k, h):
    im = CUT[k]; w = round(im.width * h / im.height); im = im.resize((w, round(h)), Image.LANCZOS)
    a = im.getchannel("A"); rgb = im.convert("RGB").filter(ImageFilter.UnsharpMask(1.4, 70, 2)); rgb = ImageEnhance.Color(rgb).enhance(1.05); rgb.putalpha(a)
    return rgb
def drop(base, im, x, y, blur=16, op=95, dx=8, dy=10):
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0)); m = im.getchannel("A").point(lambda v: v * op // 255)
    s = Image.new("RGBA", im.size, (50, 14, 6, 0)); s.putalpha(m); sh.paste(s, (round(x + dx), round(y + dy)), s)
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur))); base.alpha_composite(im, (round(x), round(y)))

def backdrop(W, Hh, tone, floor):
    t = hexc(tone); top = mix(t, (255, 250, 240), .42)
    g = Image.new("RGB", (1, Hh)); [g.putpixel((0, y), mix(top, t, min(1, y / floor))) for y in range(Hh)]
    im = g.resize((W, Hh)).convert("RGBA")
    tb = Image.new("RGB", (1, Hh - floor)); [tb.putpixel((0, y), mix(mix(t, RED2, .30), mix(t, RED2, .48), y / (Hh - floor))) for y in range(Hh - floor)]
    im.paste(tb.resize((W, Hh - floor)), (0, floor))
    return im

def scene(st, W, Hh, cx, floor, bw, label=True):
    """Dựng 1 set trong khay hộp đỏ. floor: mép dưới hộp; bw: bề rộng hộp."""
    im = backdrop(W, Hh, st["tone"], floor - 60)
    r = bw * .40; ov = Image.new("RGBA", (W * 2, Hh * 2), (0, 0, 0, 0)); cy = floor - bw * .46
    ImageDraw.Draw(ov).ellipse([(cx - r) * 2, (cy - r) * 2, (cx + r) * 2, (cy + r) * 2], fill=(255, 248, 230, 190)); im.alpha_composite(ov.resize((W, Hh), Image.LANCZOS))
    im.alpha_composite(branch(W, Hh, W / 1200, st["tone"] in ("#C9543F", "#E9A08C")))
    flat = [k for k, n in st["items"] for _ in range(n)]
    single = len(flat) <= 3
    back = flat if single else [k for k in flat if k in ("bua", "xidau")]
    front = [] if single else [k for k in flat if k not in ("bua", "xidau")]
    if single: back = [k for k in ("ruoc", "bua", "tra") if k in back]
    # ruốc đứng hai đầu cho cân
    if front.count("ruoc") == 2: front = ["ruoc"] + [k for k in front if k != "ruoc"] + ["ruoc"]
    lip = bw * .125; inner = bw * .90
    def fit(row, gap, maxh):
        w = lambda h: sum(CUT[k].width * H[k] * h / CUT[k].height for k in row) + gap * (len(row) - 1) * h
        return min(maxh, inner / w(1.0))
    # hộp: lòng hộp phía sau
    d2 = Image.new("RGBA", (W * 2, Hh * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(d2); x0, x1 = cx - bw / 2, cx + bw / 2; depth = bw * (.16 if not single else .11)
    P = lambda *p: [(a * 2, b * 2) for a, b in p]
    d.polygon(P((x0, floor - lip), (x0 + bw * .05, floor - lip - depth), (x1 - bw * .05, floor - lip - depth), (x1, floor - lip)), fill=RED2 + (255,))
    sh = Image.new("RGBA", (W, Hh), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse([x0 - 20, floor - 30, x1 + 20, floor + 34], fill=(40, 8, 4, 120)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)))
    im.alpha_composite(d2.resize((W, Hh), Image.LANCZOS))
    def place(row, gap, h, base):
        ws = [CUT[k].width * H[k] * h / CUT[k].height for k in row]; x = cx - (sum(ws) + gap * h * (len(row) - 1)) / 2
        for k, w in zip(row, ws):
            it = item(k, H[k] * h); drop(im, it, x, base - it.height); x += w + gap * h
    if single: place(back, .04, fit(back, .04, bw * .60), floor - lip + bw * .035)
    else:
        if "xidau" in back: back = [k for k in back if k != "xidau"][:2] + ["xidau"] + [k for k in back if k != "xidau"][2:]
        gb = .01 if len(back) < 4 else -.05
        place(back, gb, fit(back, gb, bw * .50), floor - lip - bw * .115)
        place(front, .05, fit(front, .05, bw * .44), floor - lip + bw * .035)
    # thành hộp phía trước + nẹp vàng + tên set
    f2 = Image.new("RGBA", (W * 2, Hh * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(f2)
    d.rounded_rectangle([x0 * 2, (floor - lip) * 2, x1 * 2, floor * 2], radius=12, fill=RED + (255,))
    d.rectangle([x0 * 2, (floor - lip) * 2, x1 * 2, (floor - lip + 7) * 2], fill=GOLD + (255,)); d.line([(x0 + 14) * 2, (floor - 13) * 2, (x1 - 14) * 2, (floor - 13) * 2], fill=GOLD + (150,), width=3)
    im.alpha_composite(f2.resize((W, Hh), Image.LANCZOS))
    if label: text(ImageDraw.Draw(im), (cx, floor - lip * .30), st["name"], "PlayfairDisplay-600", round(lip * .52), GOLD, "m")
    return im

def parts(st): return [(f"{n} " + D["items"][k]["short"]) for k, n in st["items"]]

def main():
    for st in D["sets"]:
        scene(st, 1200, 1000, 600, 920, 1000).convert("RGB").save(PI / f"qtdn-{st['id']}.webp", quality=86, method=6)
        im = scene(st, 1200, 1200, 600, 985, 940); d = ImageDraw.Draw(im)
        text(d, (60, 92), "QUÀ TẾT SỐNG LÀNH", "BeVietnamPro-700", 30, RED2)
        text(d, (58, 168), st["for"], "PlayfairDisplay-600", 50 if tw(st["for"], "PlayfairDisplay-600", 50) < 640 else 40, RED2)
        d.rectangle([0, 1050, 1200, 1200], fill=CREAM + (255,)); s = "  ·  ".join(parts(st)); z = 34
        while tw(s, "BeVietnamPro-600", z) > 1110: z -= 1
        text(d, (600, 1112), s, "BeVietnamPro-600", z, GREEN, "m"); text(d, (600, 1162), "Thực Dưỡng Lành  ·  thucduonglanh.vn  ·  Hộp trong ảnh là minh họa", "BeVietnamPro-400", 23, (110, 100, 85), "m")
        im.convert("RGB").save(AD / f"qtdn-{st['id']}.jpg", quality=88, optimize=True)
    st = D["sets"][min(1, len(D["sets"]) - 1)]
    im = scene(st, 1200, 630, 865, 585, 600); d = ImageDraw.Draw(im); sh = Image.new("RGBA", (1200, 630), (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle([0, 0, 520, 630], fill=CREAM + (255,)); im.alpha_composite(sh); d = ImageDraw.Draw(im)
    text(d, (48, 92), "QUÀ TẾT DOANH NGHIỆP 2027", "BeVietnamPro-700", 24, RED)
    for i, l in enumerate(["Hết Tết,", "món quà vẫn còn", "trên bàn ăn."]): text(d, (46, 190 + i * 70), l, "PlayfairDisplay-600", 55, GREEN)
    for i, l in enumerate(["Bữa sáng, bữa cơm, ly trà chiều", "cho cả nhà người nhận."]): text(d, (48, 412 + i * 38), l, "BeVietnamPro-400", 25, (70, 66, 58))
    text(d, (48, 560), "Thực Dưỡng Lành", "BeVietnamPro-700", 27, GREEN)
    im.convert("RGB").save(AD / "qtdn-chia-se.jpg", quality=88, optimize=True)

if __name__ == "__main__":
    import sys
    if "--ve-phang" in sys.argv: main()
    else: sys.exit("Ảnh trên web nay dựng bằng scripts/anh-qua-tet-3d/. Muốn vẽ đè bằng kiểu phẳng cũ thì thêm --ve-phang.")
