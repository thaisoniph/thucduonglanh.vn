#!/usr/bin/env python3
"""Ảnh hộp quà Tết gia đình (/qua-tet/ và 3 trang set): lấy khung cảnh ảnh hộp đã dựng (qtdn-ngay-lanh.webp), thay món theo content/combos/set-qua-tet-*.json,
thay tên trên hộp và lời trên thiệp. Món lấy từ ảnh tách nền thật qt-*.webp, đúng số lượng. Hộp, thiệp, hoa, quýt là minh hoạ.
Chỉ cần Pillow, numpy. Chạy: python3 scripts/anh-qua-tet-gd.py  →  assets/img/products/qtgd2-*.webp + assets/img/ads/qtgd2-*.jpg"""
import json, math, random, sys, unicodedata
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

R = Path(__file__).resolve().parent.parent
PI, AD, FO = R / "assets/img/products", R / "assets/img/ads", R / "assets/fonts"
KEY = {"bua-an-dinh-duong-vitagreen": "bua", "ruoc-rong-bien-vi-suon-non": "ruoc", "tra-hoa-tan-dilvang-dinh-lang-che-vang": "tra", "xi-dau-2s-do-den-nguu-bang": "xidau", "dinh-duong-tu-hat-va-curcumin": "curcumin"}
HT = {"bua": 20, "ruoc": 13.2, "tra": 12.4, "xidau": 25, "curcumin": 15.8}  # chiều cao thật tương đối (như scripts/anh-qua-tet-3d/scene.py)
PX = 19.0  # điểm ảnh cho 1 đơn vị chiều cao, hàng trước
RED, GOLD = (142, 31, 25), (232, 170, 92)
SETS = {  # file set → (tên trên hộp, 3 dòng thiệp, dòng nhỏ, tên ảnh)
    "set-qua-tet-sum-vay": ("Sum Vầy", ["Chúc cả nhà", "một năm", "bình an"], "Tết Đinh Mùi 2027", "qtgd2-sum-vay"),
    "set-qua-tet-bo-me-khoe": ("An Lành", ["Bố mẹ ơi,", "mỗi sáng", "một ly nhé"], "Con của bố mẹ", "qtgd2-an-lanh"),
    "set-qua-tet-tron-nam": ("Trọn Năm", ["Bố mẹ ơi,", "cả nhà mình", "ăn lành nhé"], "Con của bố mẹ", "qtgd2-tron-nam"),
}
_f = {}
def font(fam, ch, size):
    o = ord(ch)
    sub = "vietnamese" if o in (0x102, 0x103, 0x110, 0x111, 0x128, 0x129, 0x168, 0x169, 0x1A0, 0x1A1, 0x1AF, 0x1B0) or 0x1EA0 <= o <= 0x1EF9 else "latin"
    k = (fam, sub, size)
    if k not in _f: _f[k] = ImageFont.truetype(str(FO / f"{fam}-{sub}.woff2"), size)
    return _f[k]
def width(s, fam, size): return sum(font(fam, c, size).getlength(c) for c in s)
def text(size, s, fam, z, col, rot=0.0):
    """Lớp chữ canh giữa tâm (x, y) = giữa ảnh."""
    s = unicodedata.normalize("NFC", s); S = 3
    w = int(width(s, fam, z * S)) + 40 * S; h = z * S * 2
    im = Image.new("RGBA", (w, h), col + (0,)); d = ImageDraw.Draw(im); x = 20 * S
    for c in s:
        f = font(fam, c, z * S); d.text((x, h * .66), c, font=f, fill=col + (255,), anchor="ls"); x += f.getlength(c)
    return im.resize((w // S, h // S), Image.LANCZOS).rotate(rot, Image.BICUBIC, expand=True)
def put(im, layer, cx, cy):
    im.paste(layer, (round(cx - layer.width / 2), round(cy - layer.height / 2)), layer)

def plate():
    """Hộp rỗng: xoá 3 món trong ảnh gốc, vẽ lại lòng nắp, khay và rơm."""
    a = np.asarray(Image.open(PI / "qtdn-ngay-lanh.webp").convert("RGB")).astype(float)
    top, y0, y1 = a.copy(), 346, 632
    ref = a[322:340].mean(0)                                   # hàng sạch: đủ 2 viền vàng, không vướng hoa, không vướng món
    x0, x1 = 168, 934
    L, Rr = a[340:470, 222:300].mean((1, 2)), None
    for y in range(y0, y1):
        t = (y - y0) / (y1 - y0); k = 1.0 - .075 * t           # càng xuống càng tối nhẹ, như phần lòng nắp còn thấy
        dx = round(2 * t)
        row = np.roll(ref, dx, axis=0) * k
        keep = a[y].copy(); w = np.zeros(a.shape[1]); w[x0 + 3 + dx:x1 - 3] = 1
        if t < .06: w *= t / .06
        a[y] = keep * (1 - w[:, None]) + row * w[:, None]
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")); d = ImageDraw.Draw(im, "RGBA")
    d.line([(204, 606), (906, 602)], fill=(205, 160, 90, 190), width=2); d.line([(196, 617), (912, 613)], fill=(196, 142, 70, 220), width=3)
    # thành sau + đáy khay
    Z = 3; tray = Image.new("RGBA", (im.width * Z, im.height * Z), (122, 20, 17, 0)); t = ImageDraw.Draw(tray); q3 = lambda P: [(x * Z, y * Z) for x, y in P]
    t.polygon(q3([(178, 630), (932, 626), (941, 706), (136, 716)]), fill=(122, 20, 17, 255)); t.polygon(q3([(178, 630), (932, 626), (934, 634), (176, 638)]), fill=(176, 42, 34, 255))
    t.polygon(q3([(178, 632), (136, 716), (170, 716), (196, 650)]), fill=(158, 30, 25, 255)); t.polygon(q3([(932, 628), (941, 706), (920, 706), (914, 646)]), fill=(104, 16, 14, 255))
    rnd = random.Random(4)
    for i in range(760):                                        # rơm
        x, y = rnd.uniform(182, 918), 668 + rnd.random() ** .8 * 46; an = rnd.uniform(-.5, .5) + (math.pi if rnd.random() < .5 else 0); p = [(x, y)]
        for _ in range(6): an += rnd.uniform(-.4, .4); x += math.cos(an) * 10; y += math.sin(an) * 3.6; p.append((min(924, max(176, x)), max(660, y)))
        v = rnd.uniform(.6, 1.0); t.line([(q[0] * Z + 2, q[1] * Z + 5) for q in p], fill=(96, 44, 22, 255), width=5, joint="curve"); t.line(q3(p), fill=(int(238 * v), int(203 * v), int(146 * v), 255), width=6, joint="curve")
    tray = tray.resize(im.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(.5)); im.paste(tray.convert("RGB"), (0, 0), tray.getchannel("A"))
    front = Image.fromarray(top.astype("uint8")); m = Image.new("L", im.size, 0); ImageDraw.Draw(m).polygon([(132, 714), (944, 702), (944, 1000), (0, 1000), (0, 690), (132, 690)], fill=255)
    orange = Image.new("L", im.size, 0); ImageDraw.Draw(orange).ellipse([128, 720, 250, 868], fill=255)
    im.paste(front, (0, 0), m)
    return im, front, m

def goods(k, h):
    im = Image.open(PI / f"qt-{k}.webp").convert("RGBA"); w = round(im.width * h / im.height); im = im.resize((w, round(h)), Image.LANCZOS)
    a = np.asarray(im).astype(float); g = np.linspace(1.03, .93, a.shape[0])[:, None, None]
    a[..., :3] = np.clip((a[..., :3] * np.array([1.0, .965, .885]) * .97 + 6) * g, 0, 255)
    return Image.fromarray(a.astype("uint8"), "RGBA")

def rows(items):
    back = [k for k in items if k in ("bua", "xidau", "curcumin")]; fr = [k for k in items if k in ("ruoc", "tra")]
    if len(items) <= 3 and "xidau" not in items: return [], ["ruoc", "bua", "tra"] if "bua" in items else items
    if len(items) <= 3: return [], [k for k in ("ruoc", "xidau", "tra") if k in items]
    if back.count("bua") == 3: back = ["bua", "bua", "xidau", "bua"] + [k for k in back if k == "curcumin"]
    elif back.count("bua") == 2 and "xidau" in back: back = ["bua", "xidau", "bua"] + [k for k in back if k == "curcumin"]
    if "curcumin" in back and back.count("bua") >= 2: back.remove("curcumin"); fr.append("curcumin")
    n = fr.count("ruoc"); o = [k for k in fr if k != "ruoc"]
    fr = (["ruoc"] + o + ["ruoc"]) if n == 2 else (["ruoc"] * n + o)
    return back, fr

def scene(items, name, card, small):
    im, front, m = plate(); back, fr = rows(items)
    wd = lambda L, s: sum(Image.open(PI / f"qt-{k}.webp").width / Image.open(PI / f"qt-{k}.webp").height * HT[k] * s for k in L)
    s = PX * (1 if not back else .93)
    lim = 716
    if back: s = min(s, (lim - 10 * (len(back) - 1)) / wd(back, 1), (lim - 14 * (len(fr) - 1)) / wd(fr, 1) * 1.0)
    else: s = min(s, (lim - 30) / wd(fr, 1))
    def lay(L, base, s, gap0):
        g = [goods(k, HT[k] * s) for k in L]; tot = sum(x.width for x in g); gap = min(gap0, (lim - tot) / max(1, len(L) - 1)); x = 556 - (tot + gap * (len(L) - 1)) / 2
        for k, q in zip(L, g):
            sh = Image.new("L", im.size, 0); sh.paste(q.getchannel("A"), (round(x + 9), round(base - q.height + 12))); sh = sh.filter(ImageFilter.GaussianBlur(11)).point(lambda v: v * .34)
            im.paste((74, 34, 16), (0, 0), sh)
            sh = Image.new("L", im.size, 0); sh.paste(q.getchannel("A"), (round(x + 2), round(base - q.height + 3))); sh = sh.filter(ImageFilter.GaussianBlur(3)).point(lambda v: v * .35)
            im.paste((60, 26, 12), (0, 0), sh)
            im.paste(q, (round(x), round(base - q.height)), q); x += q.width + gap
    if back: lay(back, 690, s, 46); lay(fr, 742, s * 1.03, 60)
    else: lay(fr, 746, s, 62)
    im.paste(front, (0, 0), m)
    # tên set trên thành hộp
    a = np.asarray(im).astype(float); xa, xb = 457, 690
    for y in range(722, 806):
        l, r = a[y, xa - 5:xa - 1].mean(0), a[y, xb + 2:xb + 6].mean(0); t = np.linspace(0, 1, xb - xa)[:, None]; yy = y
        if abs(y - 765) < 6: l, r = a[748, xa - 5:xa - 1].mean(0), a[748, xb + 2:xb + 6].mean(0)
        a[y, xa:xb] = l * (1 - t) + r * t
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")); put(im, text(0, name, "PlayfairDisplay-600", 42, GOLD, .7), 573, 762)
    # thiệp
    a = np.asarray(im).astype(float); base = a[822:836, 960:1118].mean((0, 1))
    m2 = Image.new("L", im.size, 0); ImageDraw.Draw(m2).polygon([(962, 684), (1122, 692), (1118, 826), (958, 818)], fill=255); m2 = m2.filter(ImageFilter.GaussianBlur(2))
    im.paste(tuple(int(v) for v in base), (0, 0), m2)
    for i, l in enumerate(card): put(im, text(0, l, "PlayfairDisplay-600i", 25, (150, 40, 30), -2.2), 1041 - i * .8, 703 + i * 31)
    d = ImageDraw.Draw(im); d.line([(1012, 789), (1068, 791)], fill=(205, 168, 110), width=1); put(im, text(0, small, "BeVietnamPro-500", 12, (110, 84, 50), -2.2), 1038, 806)
    return im

def square(im):
    """1200x1000 → 1200x1200: nối thêm mặt bàn (gỗ mờ, soi gương)."""
    o = Image.new("RGB", (1200, 1200)); o.paste(im, (0, 0)); strip = im.crop((0, 880, 1200, 1000)).transpose(Image.FLIP_TOP_BOTTOM)
    o.paste(strip, (0, 1000)); o.paste(strip.transpose(Image.FLIP_TOP_BOTTOM).crop((0, 0, 1200, 80)), (0, 1120))
    a = np.asarray(o).astype(float); a[1000:] *= np.linspace(1, .9, 200)[:, None, None]; return Image.fromarray(a.astype("uint8"))

def main(out=None, src=None):
    P = Path(out) if out else PI; src = Path(src) if src else R / "content/combos"
    for f, (name, card, small, fn) in SETS.items():
        D = json.loads((src / f"{f}.json").read_text("utf-8")); it = []
        for x in D["items"]: it += [KEY[x["product"]]] * int(x.get("qty") or 1) * (3 if "3 h" in (x.get("variant") or "") else 1)
        im = scene(it, name, card, small); im.save(P / f"{fn}.webp", quality=88, method=6)
        q = square(im); q.save(P / f"{fn}-vuong.webp", quality=86, method=6); q.resize((600, 600), Image.LANCZOS).save(P / f"{fn}-vuong-sm.webp", quality=82, method=6)
        q.save((Path(out) if out else AD) / f"{fn}.jpg", quality=89, optimize=True); print(fn, it)
if __name__ == "__main__": main(*sys.argv[1:])
