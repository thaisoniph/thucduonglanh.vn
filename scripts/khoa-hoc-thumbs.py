"""Ảnh bìa video cho từng bài khoá học (assets/img/brand/khoa-hoc/bai-N.webp), ghi rõ "Bài N" + tên bài.
Ảnh YouTube tự lấy từ video dựng bằng NotebookLM có số thứ tự khác bài (bài 4 hiện số 3) → khách dễ nhầm.
Chạy lại khi đổi tên bài trong data/khoa-hoc.json: python3 scripts/khoa-hoc-thumbs.py"""
import json
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets/img/brand/khoa-hoc")
BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
REG = "/System/Library/Fonts/Supplemental/Arial.ttf"
W, H = 960, 540
GREEN, GREEN2, GOLD, CREAM = (12, 82, 51), (36, 128, 91), (226, 192, 143), (248, 238, 220)

kh = json.load(open(os.path.join(ROOT, "data/khoa-hoc.json")))
cover = Image.open(os.path.join(OUT, "bia.webp")).convert("RGB")
photo = cover.crop((0, 468, 480, 720)).resize((420, 220))  # mâm cơm ở nửa dưới bìa


def wrap(d, text, font, width):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + [cur]


n = len(kh["lessons"])
for i, x in enumerate(kh["lessons"], 1):
    im = Image.new("RGB", (W, H), GREEN)
    d = ImageDraw.Draw(im)
    d.rectangle((0, H - 14, W, H), fill=GREEN2)
    im.paste(photo, (W - 420 - 40, (H - 220) // 2 - 20))
    d.rounded_rectangle((44, 48, 44 + 170, 48 + 58), 29, fill=GOLD)
    d.text((44 + 85, 48 + 29), f"BÀI {i}/{n}", font=ImageFont.truetype(BOLD, 30), fill=GREEN, anchor="mm")
    ft = ImageFont.truetype(BOLD, 44)
    y = 140
    for ln in wrap(d, x["title"], ft, 430):
        d.text((44, y), ln, font=ft, fill="white")
        y += 56
    d.text((44, H - 70), f"Video {x.get('video_dur', '')}  ·  Giải Mã Dinh Dưỡng", font=ImageFont.truetype(REG, 24), fill=CREAM)
    im.save(os.path.join(OUT, f"bai-{i}.webp"), "WEBP", quality=82)
    print("bai", i, "ok")
