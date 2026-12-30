#!/usr/bin/env python3
"""Sinh website tĩnh Thực Dưỡng Lành vào thư mục dist/.

Cách dùng:  python3 build.py
Dữ liệu nằm trong data/*.json, giao diện trong assets/.

Đa ngôn ngữ (xem HUONG-DAN.md mục "Đa ngôn ngữ"): tiếng Việt là bản chính ở gốc web (/...).
Mỗi ngôn ngữ khác trong LANGS được dựng bằng chính file này chạy lại với `--lang <mã>` → dist/<mã>/...
- Chữ cố định trong code: bọc bằng t("…") / tf("…{x}…", x=…), bản dịch ở data/i18n/<mã>.json (khoá = câu tiếng Việt).
  Thêm/đổi câu: chạy `python3 scripts/i18n-keys.py` để cập nhật danh sách câu cần dịch.
- Nội dung soạn ở /admin: bản dịch nằm cạnh file gốc, đuôi .<mã>.json / .<mã>.md (vd content/products/abc.en.json).
"""
import json, math, os, shutil, html, re, datetime, sys, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
DATA = ROOT / "data"

import hashlib
import unicodedata
import markdown as _md
import yaml

CONTENT = ROOT / "content"

# ---------------------------------------------------------------- ngôn ngữ
DEFAULT_LANG = "vi"
LANGS = {  # thêm ngôn ngữ: thêm 1 dòng ở đây + data/i18n/<mã>.json + locales trong admin/config.yml
    "vi": {"name": "Tiếng Việt", "short": "VI", "locale": "vi_VN"},
    "en": {"name": "English", "short": "EN", "locale": "en_US"},
}
LANG = sys.argv[sys.argv.index("--lang") + 1] if "--lang" in sys.argv else DEFAULT_LANG
if LANG not in LANGS:
    raise SystemExit(f"❌ Không có ngôn ngữ '{LANG}' trong LANGS")
IS_VI = LANG == DEFAULT_LANG
I18N = {} if IS_VI else json.loads((DATA / "i18n" / f"{LANG}.json").read_text("utf-8"))
I18N_MISSING = set()


def t(s):
    """Dịch 1 câu cố định trong code. Tiếng Việt: giữ nguyên. Chưa có bản dịch: tạm dùng tiếng Việt."""
    base = s.split("||")[0]  # "Thanh toán||payment": cùng chữ tiếng Việt nhưng nghĩa khác → khoá riêng
    if IS_VI or not s:
        return base
    v = I18N.get(s)
    if not v:
        I18N_MISSING.add(s)
        return base
    return v


def tf(s, **kw):
    """t() + thay {tên} bằng giá trị (không dùng str.format để khỏi vướng dấu ngoặc nhọn trong HTML)."""
    s = t(s)
    for k, v in kw.items():
        s = s.replace("{" + k + "}", str(v))
    return s


# Đường dẫn: bản tiếng Việt ở gốc; ngôn ngữ khác ở /<mã>/ + tên mục dịch theo SEGMENTS. Tên sản phẩm/bài viết (slug) giữ nguyên.
SEGMENTS = {"en": {"san-pham": "products", "danh-muc": "category", "nhu-cau": "needs", "khuyen-mai": "sale", "gioi-thieu": "about",
                   "lien-he": "contact", "gio-hang": "cart", "thanh-toan": "checkout", "dat-hang-thanh-cong": "order-success",
                   "yeu-thich": "wishlist", "tim-kiem": "search", "goc-song-lanh": "blog", "chuyen-muc": "category"}}
PAGE_SLUGS = {}  # trang chính sách có ô "Đường dẫn" riêng trong bản dịch: slug tiếng Việt → slug ngôn ngữ này


def lp(path, lang=None):
    """Đường dẫn tiếng Việt → đường dẫn của ngôn ngữ đang dựng (giữ ?… và #…)."""
    lang = lang or LANG
    if lang == DEFAULT_LANG or not path.startswith("/") or path.startswith(("/assets/", "/admin")):
        return path
    m = re.match(r"([^?#]*)(.*)", path)
    p, rest = m.group(1), m.group(2)
    if p.endswith(".html"):
        return f"/{lang}{p}{rest}"
    segs = [s for s in p.split("/") if s]
    seg_map = SEGMENTS.get(lang, {})
    if segs:
        segs[0] = PAGE_SLUGS.get(segs[0]) or seg_map.get(segs[0], segs[0])
        if len(segs) > 1 and segs[0] == seg_map.get("goc-song-lanh") and segs[1] == "chuyen-muc":
            segs[1] = seg_map.get("chuyen-muc", segs[1])
    return f"/{lang}/" + "".join(s + "/" for s in segs) + rest


TRANSLATABLE_SKIP = {"price", "regular_price", "web_discount", "images", "image", "category", "sku", "order", "published", "featured", "home",
                     "upsell", "needs", "slug", "free_ship", "days", "product", "qty", "variant", "url", "file", "roadmap_link",
                     "servings", "rating", "img", "video", "style", "icon", "test_cert_img", "label_imgs", "pick_img", "youtube"}


def overlay(base, tr):
    """Phủ bản dịch lên bản tiếng Việt: chỉ thay ô chữ có nội dung; giá, ảnh, mã… luôn lấy từ bản tiếng Việt."""
    if isinstance(base, dict) and isinstance(tr, dict):
        out = dict(base)
        for k, v in tr.items():
            if v in (None, "", [], {}) or (k in TRANSLATABLE_SKIP and not (isinstance(v, list) and isinstance(v[0], dict))):
                continue  # "needs" của sản phẩm (danh sách mã) bỏ qua; "needs" trong data/needs.json (danh sách thẻ) thì dịch
            out[k] = overlay(base.get(k), v)
        return out
    if isinstance(tr, list) and isinstance(base, list) and base and all(isinstance(x, dict) for x in base + tr):
        n = len(base) if not tr or len(tr) <= len(base) else len(tr)
        return [overlay(base[i] if i < len(base) else {}, tr[i] if i < len(tr) else {}) for i in range(n)]
    return tr if tr not in (None, "", [], {}) else base


def tr_path(path):
    """File bản dịch cạnh file gốc: abc.json → abc.en.json, abc.md → abc.en.md."""
    return path.with_name(f"{path.stem}.{LANG}{path.suffix}")


def is_tr_file(path):
    """abc.en.json là file bản dịch (không phải nội dung riêng)."""
    return len(path.suffixes) >= 2 and path.suffixes[-2].lstrip(".") in LANGS


def load_json(path):
    """Đọc file dữ liệu; ngôn ngữ khác: phủ bản dịch nếu có. Trả về (dữ liệu, có bản dịch không)."""
    d = json.loads(path.read_text("utf-8"))
    if IS_VI:
        return d, True
    tp = tr_path(path)
    if not tp.exists():
        return d, False
    return overlay(d, json.loads(tp.read_text("utf-8"))), True


def load_front(path):
    """Như load_json cho bài viết / trang .md: ngôn ngữ khác chỉ lấy bài đã có bản dịch (None = chưa dịch)."""
    if IS_VI:
        return read_front(path)
    tp = tr_path(path)
    if not tp.exists():
        return None
    meta, body = read_front(path)
    m2, b2 = read_front(tp)
    return overlay(meta, m2), (b2 or body)


_A_TAG = re.compile(r"<a\b[^>]*>", re.I)
_A_HREF = re.compile(r'\bhref="([^"]*)"', re.I)


def new_tab(html_text, internal=False):
    """Thêm target="_blank" cho link: luôn với link ra trang ngoài; internal=True thì cả link nội bộ
    (dùng cho nội dung bài viết / mô tả). Bỏ qua link #neo, tel:, mailto:, link đã có target."""
    def fix(m):
        tag = m.group(0)
        h = _A_HREF.search(tag)
        if not h or re.search(r"\b(target|data-lightbox)=", tag, re.I):
            return tag
        href = h.group(1)
        if not href or href.startswith(("#", "tel:", "mailto:", "sms:", "javascript:")):
            return tag
        external = href.startswith(("http://", "https://", "//")) and not href.split("//", 1)[1].startswith(globals().get("DOMAIN", "https://thucduonglanh.vn").split("//", 1)[-1])
        if not (external or internal):
            return tag
        extra = ' target="_blank"' + ("" if re.search(r"\brel=", tag, re.I) else ' rel="noopener"')
        return tag[:-1] + extra + ">"
    return _A_TAG.sub(fix, html_text)


def md(text):
    """Markdown -> HTML (dùng cho nội dung soạn trong trang quản trị). Link trong nội dung mở tab mới."""
    out = _md.markdown(text or "", extensions=["extra", "sane_lists"])
    return new_tab(out.replace("<img ", '<img loading="lazy" '), internal=True)


def md_inline(text):
    out = md(text).strip()
    if out.startswith("<p>") and out.endswith("</p>") and out.count("<p>") == 1:
        out = out[3:-4]
    return out


def read_front(path):
    raw = path.read_text("utf-8")
    meta, body = {}, raw
    if raw.startswith("---"):
        _, fm, body = raw.split("---", 2)
        meta = yaml.safe_load(fm) or {}
    return meta, body.strip()


def num(v):
    try:
        v = int(float(v))
        return v if v > 0 else None
    except (TypeError, ValueError):
        return None


def _git_dates():
    """Ngày sửa gần nhất của từng file theo lịch sử git (đường dẫn tương đối → "YYYY-MM-DD"), dùng cho lastmod trong sitemap
    và ngày cập nhật bài viết. Bản sao git rút gọn (shallow, chỉ 1 commit) không biết ngày thật → trả {} (bỏ lastmod)."""
    try:
        if subprocess.run(["git", "rev-parse", "--is-shallow-repository"], cwd=ROOT, capture_output=True, text=True, timeout=10).stdout.strip() != "false":
            return {}
        out = subprocess.run(["git", "log", "--format=@%cs", "--name-only", "--no-renames"], cwd=ROOT, capture_output=True, text=True, timeout=60).stdout
    except Exception:
        return {}
    dates, cur = {}, None
    for line in out.splitlines():
        if line.startswith("@"):
            cur = line[1:]
        elif line and cur and line not in dates:
            dates[line] = cur
    return dates


GIT_DATES = _git_dates()


def src_date(*paths):
    """Ngày sửa mới nhất trong các file nguồn (Path hoặc đường dẫn tương đối); không biết thì None."""
    ds = [GIT_DATES.get(str(Path(x).resolve().relative_to(ROOT)) if Path(x).is_absolute() else str(x)) for x in paths]
    return max([d for d in ds if d], default=None)


SITE = {**json.loads((DATA / "config.json").read_text("utf-8")), **load_json(DATA / "site.json")[0]}
HOME = load_json(DATA / "home.json")[0]
_bf = DATA / "brochure.json"
BROCHURE = json.loads(_bf.read_text("utf-8")) if _bf.exists() and IS_VI else {}  # hồ sơ thương hiệu chỉ có bản tiếng Việt
BR_PATH = "/ho-so-thuong-hieu/"
CATS = load_json(DATA / "categories.json")[0]["categories"]
if not IS_VI:
    # Phần chỉ có tiếng Việt (nhóm Zalo, cộng đồng, ebook, cẩm nang): ẩn ở ngôn ngữ khác
    SITE.update(zalo_group="", community=[], community_group="", ebook={}, camnang={})
    SITE["web_offer"] = {**(SITE.get("web_offer") or {}), "gift_enabled": False}

PRODUCTS = []
for f in sorted((CONTENT / "products").glob("*.json")):
    if is_tr_file(f):
        continue
    p0 = json.loads(f.read_text("utf-8"))
    p, has_tr = load_json(f)
    if p.get("published") is False:
        continue
    p["slug"], p["_tr"], p["name_vi"], p["unit_vi"], p["short_vi"] = f.stem, has_tr, p0.get("name", ""), p0.get("unit", ""), p0.get("short_name") or p0.get("name", "")
    p["price"], p["regular_price"] = num(p.get("price")), num(p.get("regular_price"))
    vi_names = [v.get("name") for v in (p0.get("variants") or [])]
    p["variants"] = [{**v, "name_vi": vi_names[i] if i < len(vi_names) else v.get("name"), "price": num(v.get("price")), "regular_price": num(v.get("regular_price")), "servings": num(v.get("servings"))}
                     for i, v in enumerate((p.get("variants") or [])[:len(vi_names)]) if v.get("name")]
    p["servings"] = num(p.get("servings"))  # số gói/phần trong 1 hộp → dòng "≈ …đ/gói" (để trống = không hiện)
    if p["variants"] and p["price"] is None:
        p["price"], p["regular_price"] = p["variants"][0]["price"], p["variants"][0]["regular_price"]
    p["images"] = [i for i in (p.get("images") or []) if i] or ["/assets/img/brand/og-image.jpg"]
    p["summary_md"] = p.get("summary") or ""
    p["summary"] = md_inline(p["summary_md"])
    p["highlights"] = [h for h in (p.get("highlights") or []) if h]
    PRODUCTS.append(p)
# Gói giải pháp / combo (/admin → Gói giải pháp): bán như 1 sản phẩm, gồm nhiều sản phẩm lẻ
for f in sorted((CONTENT / "combos").glob("*.json")) if (CONTENT / "combos").exists() else []:
    if is_tr_file(f):
        continue
    p, has_tr = load_json(f)
    if p.get("published") is False or not [i for i in (p.get("items") or []) if i.get("product")]:
        continue
    p.update(slug=f.stem, _tr=has_tr, name_vi=json.loads(f.read_text("utf-8")).get("name", ""), category="goi-giai-phap", combo=True, variants=[], regular_price=None, price=num(p.get("price")))
    p.setdefault("sku", "COMBO-" + f.stem.upper()[:20])
    p["images"] = [i for i in (p.get("images") or []) if i] or ["/assets/img/brand/og-image.jpg"]
    p["summary_md"] = p.get("summary") or ""
    p["summary"] = md_inline(p["summary_md"])
    p["highlights"] = [h for h in (p.get("highlights") or []) if h]
    PRODUCTS.append(p)
PRODUCTS.sort(key=lambda p: (p.get("order") or 999, p["name"]))

# Ưu đãi chỉ có trên web (Cài đặt → Ưu đãi website): giá nhập trong /admin là giá gốc, web tự giảm X% và gạch giá gốc.
WEB_OFFER = (lambda o: {**o, "enabled_pct": bool(o.get("enabled")), "percent": (num(o.get("percent")) or 0) if o.get("enabled") else 0})(SITE.get("web_offer") or {})
_tvf = DATA / "thanh-vien.json"
TV = json.loads(_tvf.read_text("utf-8")) if _tvf.exists() else {}
TV_PATH = TV.get("path", "") if TV.get("enabled") and TV.get("plans") else ""  # tầng 4 (VIP) phễu Bữa ăn: gói thành viên trả trước, giao theo đợt (28/11/2026); draft = ẩn, chưa vào menu / sitemap
_khf = DATA / "khoa-hoc.json"
KH = json.loads(_khf.read_text("utf-8")) if _khf.exists() else {}
KH_PATH = KH.get("path", "") if KH.get("enabled") and KH.get("lessons") else ""  # khoá học quà tặng (28/11/2026): bài 1 xem tự do, bài 2–5 mở bằng tên + số Zalo
KH_IMG = "/assets/img/brand/khoa-hoc"


def web_price(x, pct):
    return max(1000, int(x * (100 - pct) // 100000) * 1000)  # làm tròn xuống nghìn: khách luôn được giảm ít nhất X%


def pct_of(raw, default):
    """Ô "Giảm trên web (%)" của sản phẩm / quy cách: để trống = theo mức chung, 0 = không giảm."""
    if raw is None or str(raw).strip() == "":
        return default
    try:
        return max(0, min(90, int(float(raw))))
    except (TypeError, ValueError):
        return default


def apply_web_offer(it, pct):
    """it có price / regular_price. Sản phẩm đang giảm giá riêng: chỉ cộng dồn khi bật stack_sale."""
    it["web_off"] = 0
    if not WEB_OFFER["enabled_pct"] or not pct or not it.get("price"):
        return
    on_sale = it.get("regular_price") and it["regular_price"] > it["price"]
    if on_sale and not WEB_OFFER.get("stack_sale"):
        return
    it["regular_price"] = it["regular_price"] if on_sale else it["price"]
    it["price"] = web_price(it["price"], pct)
    it["web_off"] = 0 if on_sale else pct  # nhãn hiện đúng X% dù giá đã làm tròn xuống


for p in PRODUCTS:
    p["base_price"], p["base_variants"] = p["price"], [dict(v) for v in p["variants"]]
    p["on_sale"] = bool(p.get("regular_price") and p["price"] and p["regular_price"] > p["price"])
    pp = pct_of(p.get("web_discount"), 0 if p.get("combo") else WEB_OFFER["percent"])  # gói: giá gói đã là giá ưu đãi
    apply_web_offer(p, pp)
    for v in p["variants"]:
        apply_web_offer(v, pct_of(v.get("web_discount"), pp))
    p["web_off_max"] = max([p["web_off"]] + [v["web_off"] for v in p["variants"]])


def variant_units(p):
    """Số đơn vị (hộp/lon…) trong từng quy cách, so với quy cách ĐẦU TIÊN (= hộp lẻ, luôn để đầu danh sách):
    "Mua 3 tặng 1" → 4, "Combo 3 hộp" → 3; không đọc được tên thì so số gói (servings) với hộp lẻ; vẫn không ra số nguyên → None.
    Dùng cho nhãn "≈ giá/hộp · Lợi nhất" trên nút quy cách và gợi ý "nâng lên combo" trong giỏ (main.js comboNudge)."""
    import unicodedata
    vs = p.get("variants") or []
    s0 = num(vs[0].get("servings")) if vs else None
    for i, v in enumerate(vs):
        n = unicodedata.normalize("NFC", v.get("name_vi") or v.get("name") or "").lower()
        m, c, u = re.search(r"mua\s*(\d+)\s*tặng\s*(\d+)", n), re.search(r"combo\s*(\d+)", n), None
        if i == 0:
            u = 1
        elif m:
            u = int(m.group(1)) + int(m.group(2))
        elif c:
            u = int(c.group(1))
        elif re.search(r"\b\d+\s*(?:hũ|hộp|chai|lon)\b", n):  # "Gói 5 hũ", "5 hộp tiết kiệm"
            u = int(re.search(r"\b(\d+)\s*(?:hũ|hộp|chai|lon)\b", n).group(1))
        elif s0 and num(v.get("servings")) and num(v["servings"]) % s0 == 0:
            u = int(num(v["servings"]) // s0)
        v["units"] = u
    # sách Hiệu ứng chim mồi / Tư duy nhanh và chậm (anh Sơn duyệt 11/12/2026): đa số khách giữ lựa chọn mặc định → chọn sẵn combo nhỏ nhất (liệu trình), khách vẫn đổi được
    multi = [(v["units"], i) for i, v in enumerate(vs) if (v.get("units") or 0) >= 2 and v.get("price")]
    p["vdef"] = min(multi)[1] if multi else 0


# 🎁 Tự áp giá gói (24/12/2026, anh Sơn duyệt cho Ruốc): khách mua lẻ đủ số hũ của gói → giỏ tự tính giá gói (main.js lineCalc). Sản phẩm khác không đổi.
# {slug: số hũ của gói}. Nhận theo SỐ HŨ, giá lấy ở /admin → đổi tên ("Mua 4 tặng 1", "Combo 5 hộp", "Gói 5 hũ") hay đổi giá vẫn chạy; tên gói phải có số.
AUTO_BUNDLE = {"ruoc-rong-bien-vi-suon-non": 5}


for p in PRODUCTS:
    variant_units(p)
    au = [i for i, v in enumerate(p["variants"]) if i and v.get("price") and v.get("units") and v["units"] == AUTO_BUNDLE.get(p["slug"])]
    p["auto"] = au[0] if au else 0
    if p["slug"] in AUTO_BUNDLE and not au: print(f"⚠️  {p['slug']}: không thấy gói {AUTO_BUNDLE[p['slug']]} hũ → giỏ không tự áp giá gói")
_BY_SLUG = {p["slug"]: p for p in PRODUCTS}
QTGD = json.loads((DATA / "qua-tet-gd.json").read_text("utf-8"))  # lời riêng của trang quà Tết gia đình /qua-tet/
QTGD_SLUGS = [x["slug"] for x in QTGD["sets"]]
for p in PRODUCTS:
    if not p.get("combo"):
        continue
    parts = []
    for it in p.get("items") or []:
        q, qty = _BY_SLUG.get(it.get("product")), max(1, num(it.get("qty")) or 1)
        if not q or q.get("combo"):
            continue
        _vn = lambda x: unicodedata.normalize("NFC", str(x or "")).strip().lower()  # tên loại có thể lưu dấu tách rời (NFD)
        vi = next((k for k, v in enumerate(q["variants"]) if it.get("variant") and _vn(v["name_vi"]) == _vn(it["variant"])), 0 if q["variants"] else -1)
        bv = q["base_variants"][vi] if vi >= 0 else {"price": q["base_price"], "regular_price": q.get("regular_price")}
        base = max(bv["price"] or 0, bv.get("regular_price") or 0)  # giá lẻ niêm yết (giá gốc nếu sản phẩm đang giảm)
        if p["slug"] in QTGD_SLUGS:  # set quà Tết: so với giá đang bán trên web, không so giá niêm yết cũ (30/12/2026)
            base = (q["variants"][vi]["price"] if vi >= 0 else q["price"]) or 0
        web = q["variants"][vi]["price"] if vi >= 0 else q["price"]
        unit = q["variants"][vi]["name"] if vi >= 0 else q.get("unit", "")
        unit_vi = q["variants"][vi]["name_vi"] if vi >= 0 else ""
        parts.append({"p": q, "it": it, "qty": qty, "unit": unit, "label_vi": f'{qty} {q["short_vi"]}' + (f' {unit_vi.split("(")[0].strip()}' if vi >= 0 else ""), "base": (base or 0) * qty, "web": (web or 0) * qty, "label": f'{qty} {q.get("short_name") or q["name"]}' + (f' {unit.split("(")[0].strip()}' if vi >= 0 else "")})
    p["parts"] = parts
    p["parts_base"], p["parts_web"] = sum(x["base"] for x in parts), sum(x["web"] for x in parts)
    p["unit"] = t("Gồm ") + " + ".join(x["label"] for x in parts)
    p["unit_vi"] = "Gồm " + " + ".join(x["label_vi"] for x in parts)  # đơn hàng gửi về CRM luôn tiếng Việt
    p["on_sale"] = False
    if p.get("price") and p["parts_base"] > p["price"] and not p["web_off"]:
        p["regular_price"] = p["parts_base"]  # gạch giá gốc mua lẻ
    p["base_price"] = p["price"]
WEB_OFF_MAX = max([p["web_off_max"] for p in PRODUCTS] or [0])
WEB_OFF_SAME = len({p["web_off_max"] for p in PRODUCTS if p["web_off_max"]}) <= 1 and all(p["web_off_max"] for p in PRODUCTS if not p.get("combo"))


def upto(pct):
    return f"{pct}%" if WEB_OFF_SAME else tf("đến {pct}%", pct=pct)
CATS = [c for c in CATS if c.get("slug")]
_cat_slugs = {c["slug"] for c in CATS}
for p in PRODUCTS:
    if p.get("category") not in _cat_slugs:
        p["category"] = CATS[0]["slug"]
# Ngôn ngữ khác: chỉ hiện sản phẩm đã có bản dịch (PRODUCTS). PRODUCTS_ALL vẫn đủ để giỏ hàng / gói không mất món chưa dịch.
PRODUCTS_ALL = PRODUCTS
PRODUCTS = [p for p in PRODUCTS_ALL if p["_tr"]]

_posts = []
for f in sorted((CONTENT / "posts").glob("*.md")):
    if is_tr_file(f) or not (fr := load_front(f)):
        continue
    meta, body = fr
    if meta.get("published") is False:
        continue
    d = meta.get("date") or datetime.date.today()
    d = d.date() if isinstance(d, datetime.datetime) else d
    d = d.isoformat() if isinstance(d, datetime.date) else str(d)[:10]
    try:  # 25/11/2026: ngày ghi sai (2026-11-5, chữ) trước đây làm dừng cả lần build → không bài nào lên được. Sửa được thì sửa (thêm số 0), không được thì lấy hôm nay + báo
        d = datetime.date(*map(int, re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})", d).groups())).isoformat()
    except Exception:
        print(f"⚠️ Bài {f.name}: ngày '{d}' không đúng dạng năm-tháng-ngày, tạm lấy hôm nay")
        d = datetime.date.today().isoformat()
    _posts.append({"slug": f.stem, "title": meta.get("title", f.stem), "date": d, "category": meta.get("category", ""), "modified": max(d, src_date(f, tr_path(f)) or d),
                   "image": meta.get("image") or "/assets/img/brand/og-image.jpg", "excerpt": meta.get("excerpt", ""), "content": md(body),
                   "experience": str(meta.get("experience") or "").strip(), "experience_by": str(meta.get("experience_by") or "").strip()})  # 🌿 Trải nghiệm thật (E-E-A-T, 14/11/2026)
POSTS = {"categories": load_json(DATA / "post-categories.json")[0]["categories"], "posts": _posts}

PAGES = []
for f in (CONTENT / "pages").glob("*.md"):
    if is_tr_file(f) or not (fr := load_front(f)):
        continue
    meta, body = fr
    if not IS_VI and meta.get("url_slug"):
        PAGE_SLUGS[f.stem] = re.sub(r"[^a-z0-9-]+", "-", str(meta["url_slug"]).lower()).strip("-")
    PAGES.append({"slug": f.stem, "title": meta.get("title", f.stem), "order": meta.get("order", 99), "content": md(body)})
PAGES.sort(key=lambda x: (x["order"], x["title"]))

_nf = DATA / "needs.json"  # "Chọn theo nhu cầu" (Cài đặt → Chọn theo nhu cầu); sản phẩm gắn ở ô "Nhu cầu"
NEEDS = [n for n in (load_json(_nf)[0].get("needs") or [] if _nf.exists() else []) if n.get("slug") and n.get("name")]
for n in NEEDS:
    n["items"] = [p for p in PRODUCTS if n["slug"] in (p.get("needs") or [])]
    n["url"] = f'/san-pham/{n["items"][0]["slug"]}/' if len(n["items"]) == 1 else f'/nhu-cau/{n["slug"]}/'  # 1 sản phẩm → vào thẳng trang sản phẩm
NEEDS = [n for n in NEEDS if n["items"]]
CAT_BY = {c["slug"]: c for c in CATS}
PROD_BY = {p["slug"]: p for p in PRODUCTS_ALL}
PCATS = {c["slug"]: c for c in POSTS["categories"]}
VERSION = datetime.datetime.now().strftime("%Y%m%d%H%M")
DOMAIN = SITE["domain"].rstrip("/")
BRAND = SITE["brand"]

_IMG_CACHE = {}


def img_url(src, width=1000):
    """Trả về ảnh WebP đã tối ưu (tự tạo nếu ảnh gốc lớn hoặc không phải WebP)."""
    if not src or src.startswith("http"):
        return src or ""
    key = (src, width)
    if key in _IMG_CACHE:
        return _IMG_CACHE[key]
    path = ROOT / src.lstrip("/")
    result = src
    if path.exists():
        stem = path.with_suffix("")
        sm = Path(str(stem) + "-sm.webp")
        if width <= 600 and sm.exists():
            result = "/" + sm.relative_to(ROOT).as_posix()
        else:
            try:
                from PIL import Image
                with Image.open(path) as im:
                    ok = path.suffix.lower() == ".webp" and im.width <= width * 1.25 and path.stat().st_size < 400_000
                    if not ok:
                        h = hashlib.md5((src + str(path.stat().st_mtime)).encode()).hexdigest()[:8]
                        name = re.sub(r"[^a-z0-9-]+", "-", stem.name.lower()).strip("-")[:50] or "img"
                        out = DIST / "assets/img/auto" / f"{name}-{h}-{width}.webp"
                        if not out.exists():
                            out.parent.mkdir(parents=True, exist_ok=True)
                            im2 = im.convert("RGBA")
                            bg = Image.new("RGB", im2.size, "#ffffff")
                            bg.paste(im2, mask=im2.getchannel("A"))
                            bg.thumbnail((width, width), Image.LANCZOS)
                            bg.save(out, "WEBP", quality=82, method=6)
                        result = "/" + out.relative_to(DIST).as_posix()
            except Exception as e:
                print("  ! Không xử lý được ảnh", src, e)
    else:
        print("  ! Thiếu ảnh:", src)
    _IMG_CACHE[key] = result
    return result


def esc(s):
    return html.escape(str(s or ""), quote=True)


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s or "")


def money(n):
    if n is None:
        return t("Liên hệ")
    return f"{int(n):,}".replace(",", "." if IS_VI else ",") + " ₫"  # tiếng Anh: 189,000 ₫ (dấu chấm dễ đọc nhầm thành số lẻ)


def pimg(src, small=False):
    return img_url(src, 480 if small else 1000)


def tel(s):
    return re.sub(r"\D", "", s or "")


def fill(s):
    return (s.replace("{brand}", BRAND).replace("{company}", SITE["company"])
             .replace("{hotline}", SITE["hotline"]).replace("{email}", SITE["email"])
             .replace("{address}", SITE["address"]).replace("{domain}", DOMAIN)
             .replace("<p>{uu_dai_web}</p>", uu_dai_html()).replace("{uu_dai_web}", uu_dai_html()))


def uu_dai_html():
    """Danh sách ưu đãi web cho trang nội dung (chèn bằng {uu_dai_web} trong bài / trang chính sách)."""
    w, out = WEB_OFFER, []
    if w.get("headline"):
        out.append(f"<li><strong>{esc(w['headline'])}.</strong></li>")
    if WEB_OFF_MAX:
        out.append(f"<li><strong>{t('Một số sản phẩm giảm thêm ') if w.get('headline') else t('Giảm ')}{upto(WEB_OFF_MAX)}</strong>{t(' khi đặt trên website (mức giảm ghi ở từng sản phẩm, đã trừ trực tiếp vào giá).')}</li>")
    if w.get("gift_enabled") and w.get("gift_title"):
        link = (f' – <a href="{KH_PATH}?tu=uu_dai">{t("học thử bài 1 tại đây")}</a>' if KH_PATH and IS_VI  # quà = khoá học trên web (28/11/2026)
                else f' – <a href="{ZALO_GATE}?tu=uu_dai">{t("tham gia tại đây")}</a>' if SITE.get("zalo_group") and w.get("gift_how") else "")
        out.append(f"<li><strong>{t('Tặng')} {esc(w['gift_title'])}</strong>" + (f" {t('trị giá')} {esc(w['gift_value'])}" if w.get("gift_value") else "") + (f" {esc(w['gift_how'])}" if w.get("gift_how") else "") + link + ".</li>")
    return f'<ul class="uu-dai">{"".join(out)}</ul>' if out else ""


def discount(p):
    if p.get("web_off"):
        return p["web_off"]
    if p.get("price") and p.get("regular_price") and p["regular_price"] > p["price"]:
        return round((1 - p["price"] / p["regular_price"]) * 100)
    return 0


def zalo_link(text=""):
    return f"https://zalo.me/{tel(SITE['zalo'])}"


# ---------------------------------------------------------------- icons
I = {
    "phone": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
    "search": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    "cart": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.3"/><circle cx="17" cy="20.5" r="1.3"/></svg>',
    "heart": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 2.8 1.4-1.7 2.9-2.8 4.9-2.8 3.5 0 5.6 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>',
    "menu": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    "close": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    "down": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    "right": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    "left": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
    "globe": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    "check": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    "bolt": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    "truck": '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 12h24v20H4zM28 19h8l6 7v6H28z"/><circle cx="13" cy="35" r="4" fill="#fff"/><circle cx="35" cy="35" r="4" fill="#fff"/></svg>',
    "leaf": '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M40 8C18 8 8 18 8 32c0 3 1 6 2 8 2-10 9-17 18-20-8 5-13 12-15 21 20 2 27-13 27-33z"/></svg>',
    "shield": '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M24 4 8 10v12c0 10 7 18 16 22 9-4 16-12 16-22V10z"/><path d="m16 24 6 6 10-12" stroke-linecap="round"/></svg>',
    "chat": '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M8 10h32v22H22l-9 7v-7H8z"/><path d="M16 20h16M16 26h10" stroke-linecap="round"/></svg>',
    "return": '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18H34a8 8 0 0 1 0 16H18"/><path d="m20 11-7 7 7 7"/></svg>',
    "wallet": '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="6" y="12" width="36" height="26" rx="4"/><path d="M32 22h10v8H32a4 4 0 0 1 0-8zM10 12l20-6 3 6"/></svg>',
    "pin": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    "mail": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    "clock": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2" stroke-linecap="round"/></svg>',
    "play": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    "zoom": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/></svg>',
    "up": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
    "trash": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    "facebook": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4a20 20 0 0 0-2.3-.1c-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.4V21z"/></svg>',
    "tiktok": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v2.6c-1.4.1-2.6-.3-3.9-1.1v5.9c0 7.4-8.1 9.7-11.3 4.4-2.1-3.4-.8-9.4 5.9-9.6v2.8c-.5.1-1 .2-1.5.4-1.5.5-2.3 1.4-2.1 3 .5 3.1 6.2 4 5.7-2V3z"/></svg>',
    "youtube": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.7 19 12 19 12 19s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/></svg>',
    "shopee": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a4 4 0 0 0-4 4H4.3l1.1 13a2 2 0 0 0 2 1.8h9.2a2 2 0 0 0 2-1.8l1.1-13H16a4 4 0 0 0-4-4zm0 1.6a2.4 2.4 0 0 1 2.4 2.4H9.6A2.4 2.4 0 0 1 12 4.1zm.1 5.4c1.4 0 2.4.6 2.8 1l-.7 1c-.5-.4-1.2-.7-2-.7-.9 0-1.4.4-1.4.9 0 1.5 4.4.8 4.4 3.8 0 1.4-1.2 2.5-3.1 2.5-1.3 0-2.4-.5-3.2-1.1l.7-1.1c.7.5 1.6.9 2.5.9 1 0 1.6-.4 1.6-1.1 0-1.6-4.4-.9-4.4-3.8 0-1.3 1.2-2.3 2.8-2.3z"/></svg>',
    "zalo": '<svg viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#0068ff"/><text x="24" y="30" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="15" fill="#fff">Zalo</text></svg>',
    "lazada": '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 3 7v10l9 5 9-5V7zm0 2.3L18.8 8 12 11.7 5.2 8z"/></svg>',
}


def ic(name, cls="ic"):
    return f'<span class="{cls}" aria-hidden="true">{I[name]}</span>'


# ---------------------------------------------------------------- layout
HAS_SALE = any(p["on_sale"] for p in PRODUCTS)  # chỉ khuyến mãi riêng, không tính ưu đãi web
SALE_NAV = [(t("Khuyến Mãi"), "/khuyen-mai/", [])] if HAS_SALE else []
NAV = [
    (t("Trang Chủ"), "/", []),
    (t("Giới Thiệu"), "/gioi-thieu/", [(t("Câu chuyện thương hiệu"), "/gioi-thieu/", []), (t("Hồ sơ thương hiệu"), BR_PATH, [])] if BROCHURE else []),
    (t("Sản Phẩm"), "/san-pham/", [(c["name"], f"/danh-muc/{c['slug']}/", []) for c in CATS] + SALE_NAV),
    (t("Góc Sống Lành"), "/goc-song-lanh/", [(c["name"], f"/goc-song-lanh/chuyen-muc/{c['slug']}/", []) for c in POSTS["categories"] if any(p["category"] == c["slug"] for p in POSTS["posts"]) or IS_VI]),
    (t("Liên Hệ"), "/lien-he/", []),
]
if not POSTS["posts"] and not IS_VI:
    NAV = [x for x in NAV if x[1] != "/goc-song-lanh/"]  # ngôn ngữ khác chưa có bài viết nào thì ẩn mục
if (SITE.get("camnang") or {}).get("url") or (SITE.get("ebook") or {}).get("url"):
    NAV.insert(-1, ("Quà Tặng", "/qua-tang/", [("🎁 Tất cả quà tặng", "/qua-tang/", [])] + ([("🎓 Khoá học dinh dưỡng", KH_PATH, [])] if KH_PATH and IS_VI else []) + ([("📖 Cẩm nang sống khỏe", SITE["camnang"]["url"], [])] if (SITE.get("camnang") or {}).get("url") else []) + ([("🦴 Ebook cơ xương khớp", SITE["ebook"]["url"], [])] if (SITE.get("ebook") or {}).get("url") else [])
                    + ([("🖐 Trò chơi: Bạn còn mấy ngón tay?", "/ngon-tay-song-lanh/", []), ("🌱 Tôi chọn sống lành", "/toi-chon-song-lanh/", [])] if IS_VI else [])))  # trang gom quà tặng + trò chơi + lời cam kết (17/10/2026)


def nav_html(active, cls):
    out = [f'<ul class="{cls}">']
    for label, href, children in NAV:
        if href == TET_ANCHOR:  # 🧧 lối vào quà Tết trong đợt chiến dịch, tự ẩn khi hết hạn (main.js initTetNoiBat)
            out.append(f'<li class="has-sub nav-tet-li" data-tet-den="{TET_DEN["den_gia_dinh"]}"><a href="{href}" class="nav-tet" data-cta="tet_{cls}">{label}{ic("down","caret")}</a>'
                       f'<button class="sub-toggle" aria-label="{t("Mở menu con")}">{I["down"]}</button><ul class="sub">'
                       f'<li data-tet-den="{TET_DEN["den_cong_ty"]}"><a href="{QTDN_PATH}" data-cta="tet_{cls}_cty">Tặng nhân viên, đối tác</a></li><li><a href="{QTET_PATH}" data-cta="tet_{cls}_gd">Biếu bố mẹ, người thân</a></li></ul></li>')
            continue
        is_active = (active == href) or (href != "/" and active.startswith(href)) or (
            href == "/san-pham/" and (active.startswith("/danh-muc/") or active.startswith("/khuyen-mai/")))
        a_cls = ' class="' + " ".join(c for c in ("active" if is_active else "", "nav-gift" if href == "/qua-tang/" else "") if c) + '"' if is_active or href == "/qua-tang/" else ""
        if children:
            out.append(f'<li class="has-sub"><a href="{href}"{a_cls}>{label}{ic("down","caret")}</a>'
                       f'<button class="sub-toggle" aria-label="{t("Mở menu con")}">{I["down"]}</button><ul class="sub">')
            for cl, ch, _ in children:
                out.append(f'<li><a href="{ch}">{esc(cl)}</a></li>')
            out.append("</ul></li>")
        else:
            out.append(f'<li><a href="{href}"{a_cls}>{"🎁 " if href == "/qua-tang/" else ""}{label}</a></li>')
    out.append("</ul>")
    return "".join(out)


def header(active):
    hot2 = f' - <a href="tel:{tel(SITE["hotline2"])}">{esc(SITE["hotline2"])}</a>' if SITE.get("hotline2") else ""
    offer = ""
    if WEB_OFFER.get("headline"):
        offer = f'<span class="tb-offer">🎁 <span class="tb-long">{esc(WEB_OFFER["headline"])}</span><span class="tb-short">{esc(WEB_OFFER.get("headline_short") or WEB_OFFER["headline"])}</span></span><span>&nbsp;·&nbsp;</span>'
    elif WEB_OFF_MAX:
        offer = f'<span class="tb-offer">🎁 {t("Giảm")} {upto(WEB_OFF_MAX)} <span class="tb-long">{t("khi đặt trên website")}</span><span class="tb-short">{t("khi đặt trên web")}</span></span><span>&nbsp;·&nbsp;</span>'
    free = ""
    if SITE.get('free_ship_threshold') and SITE.get('shipping_fee'):
        free = f'<span class="tb-free">🚚 <span class="tb-long">{t("Miễn phí vận chuyển đơn")}</span><span class="tb-short">Freeship</span> {t("từ")} ' + money(SITE['free_ship_threshold']).replace(' ₫', 'đ') + '</span><span class="tb-hot">&nbsp;·&nbsp;</span>'
    if active == QTDN_PATH and QTDN.get("giao"):  # trang quà công ty có chính sách giao riêng (data/qua-tet-dn.json → giao), không hiện mức freeship chung
        free = f'<span class="tb-free">🚚 {esc(QTDN["giao"]["ngan"])}</span><span class="tb-hot">&nbsp;·&nbsp;</span>'
    blank = ' target="_blank" rel="noopener"' if SITE.get("community_group") else ""
    community = f'<a href="{esc(SITE.get("community_group") or "/goc-song-lanh/")}"{blank}>{t("Cộng Đồng Sống Khỏe")} {ic("globe","ic ic-sm")}</a>' if IS_VI or SITE.get("community_group") else ""
    return f'''{tet_strip(active)}
<div class="topbar"><div class="container topbar-in">
  <div class="tb-left">{offer}{free}<span class="tb-hot">Hotline<span class="tb-brand"> {BRAND}</span>: {ic("phone","ic ic-sm")} <a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a>{hot2}</span></div>
  <div class="tb-right">{community}</div>
</div></div>
<header class="site-header" id="siteHeader"><div class="container header-in">
  <button class="icon-btn burger" id="burger" aria-label="{t("Mở menu")}" aria-expanded="false" aria-controls="offcanvas">{I["menu"]}</button>
  <a class="logo" href="/" aria-label="{BRAND} – {t("Trang chủ")}"><img src="/assets/img/brand/logo.webp" srcset="/assets/img/brand/logo.webp 1x, /assets/img/brand/logo@2x.webp 2x" width="{LOGO_W}" height="180" alt="Logo {BRAND}"></a>
  <nav class="main-nav" aria-label="{t("Menu chính")}">{nav_html(active, "menu")}</nav>
  <div class="header-icons">
    {music_btn()}<button class="icon-btn" id="searchOpen" aria-label="{t("Tìm kiếm")}" aria-expanded="false" aria-controls="searchLayer">{I["search"]}</button>
    <a class="icon-btn" href="/gio-hang/" id="cartOpen" aria-label="{t("Giỏ hàng")}">{I["cart"]}<span class="count" data-cart-count>0</span></a>
    <a class="icon-btn hide-sm" href="/yeu-thich/" aria-label="{t("Sản phẩm yêu thích")}">{I["heart"]}<span class="count" data-wish-count>0</span></a>
    <!--ALT-SW-->
  </div>
</div></header>
<div class="offcanvas" id="offcanvas" aria-hidden="true"><div class="oc-panel">
  <div class="oc-head"><img src="/assets/img/brand/logo.webp" alt="{BRAND}" height="56"><button class="icon-btn" data-oc-close aria-label="{t("Đóng")}">{I["close"]}</button></div>
  {nav_html(active, "oc-menu")}
  {f'<a class="oc-zalo" href="{ZALO_GATE}?tu=menu" data-cta="zalo_group_menu">{I["zalo"]}<span><b>Nhóm Zalo Sống khỏe</b>{(esc(WEB_OFFER["gift_title"]) + (" – trị giá " + esc(WEB_OFFER["gift_value"]) if WEB_OFFER.get("gift_value") else "") + " 🎁 tặng thành viên") if WEB_OFFER.get("gift_enabled") and WEB_OFFER.get("gift_title") else "Tham gia miễn phí – chia sẻ món lành, ưu đãi thành viên"}</span></a>' if SITE.get("zalo_group") else ""}
  <div class="oc-foot">{f'<a href="/qua-tang/?tu=menu" data-cta="gift_menu">🎁 Nhận quà tặng miễn phí</a>' if gift_list() else ""}<a href="/yeu-thich/">{ic("heart")} {t("Sản phẩm yêu thích")}</a><a href="tel:{tel(SITE["hotline"])}">{ic("phone")} {esc(SITE["hotline"])}</a><!--ALT-OC--></div>
</div></div>
<div class="search-layer" id="searchLayer" aria-hidden="true"><div class="search-box">
  <form action="/tim-kiem/" method="get" role="search"><span class="s-ic">{I["search"]}</span><input type="search" name="q" id="searchInput" placeholder="{t("Tìm sản phẩm...")}" autocomplete="off" aria-label="{t("Tìm sản phẩm")}"><button type="button" class="icon-btn" data-search-close aria-label="{t("Đóng")}">{I["close"]}</button></form>
  <div class="search-results" id="searchResults"></div>
</div></div>'''


def social_links(cls="socials"):
    items = []
    names = {"shopee": "Shopee", "lazada": "Lazada", "tiktok_shop": "TikTok Shop", "facebook": "Facebook", "tiktok": "TikTok", "youtube": "YouTube"}
    icons = {"tiktok_shop": "tiktok"}
    for k, url in SITE["socials"].items():
        if url and k not in ("shopee", "lazada", "tiktok_shop"):  # sàn TMĐT: không dẫn khách khỏi web (phí sàn cao)
            items.append(f'<a class="s-{k}" href="{esc(url)}" target="_blank" rel="noopener" aria-label="{names.get(k,k)}" title="{names.get(k,k)}">{I[icons.get(k,k)]}</a>')
    items.append(f'<a class="s-zalo" href="{esc(SITE.get("zalo_oa") or zalo_link())}" target="_blank" rel="noopener" aria-label="Zalo OA" title="Zalo OA">{I["zalo"]}</a>')
    return f'<div class="{cls}">' + "".join(items) + "</div>"


def slogan_html():
    """Slogan chân trang: mỗi cụm không bị ngắt giữa chừng khi xuống dòng."""
    return " · ".join(f"<span>{esc(x.strip())}</span>" for x in re.split(r"\s*[–-]\s*", SITE["slogan"]) if x.strip())


def footer():
    support = "".join(f'<li><a href="/{p["slug"]}/">{esc(p["title"])}</a></li>' for p in PAGES)
    about = "".join(f'<li><a href="{h}">{l}</a></li>' for l, h, _ in NAV if h != TET_ANCHOR)
    if BROCHURE:
        about = about.replace('<li><a href="/gioi-thieu/">Giới Thiệu</a></li>', f'<li><a href="/gioi-thieu/">Giới Thiệu</a></li><li><a href="{BR_PATH}">Hồ sơ thương hiệu</a></li>')
    bct = f'<a href="{esc(SITE["bo_cong_thuong_url"])}" target="_blank" rel="noopener" class="bct" title="{t("Đã xác nhận với Bộ Công Thương")}"><img src="https://fileserver.online.gov.vn/uploads/Resources/iconxacnhan/DaThongBao.png" alt="{t("Đã xác nhận với Bộ Công Thương")}" style="height:44px;width:auto" loading="lazy"></a>' if SITE.get("bo_cong_thuong_url") else ""
    if IS_VI:
        about += (f'<li><a href="{REF_PATH}">Giới thiệu bạn bè, <span style="white-space:nowrap">nhận quà</span> <small style="white-space:nowrap">(khách đã mua)</small></a></li>' if REF_PATH else "") + (f'<li><a href="{CTVJ_PATH}">Làm cộng tác viên, <span style="white-space:nowrap">nhận hoa hồng</span></a></li>' if CTVJ_PATH else "") + (f'<li><a href="{DLJ_PATH}">Làm đại lý, <span style="white-space:nowrap">chiết khấu đến {int(num(DLJ.get("pct3")) or 0)}%</span></a></li>' if DLJ_PATH else "") + '<li><a href="https://congsu.thucduonglanh.vn/" target="_blank" rel="noopener">Tuyển dụng</a></li>'
    year = datetime.date.today().year
    return f'''
<footer class="site-footer">
  <div class="container footer-grid">
    <div class="f-col f-brand">
      <a href="/" class="f-logo"><img src="/assets/img/brand/logo-gold-footer.webp" alt="{BRAND}" width="220" height="160" loading="lazy"></a>
      <p class="f-slogan">{slogan_html()}</p>
      <p class="f-company">{esc(SITE["company"])}</p>
      <p>{tf("Giấy chứng nhận đăng ký doanh nghiệp số {code} đăng ký lần đầu ngày {date}", code=esc(SITE["tax_code"]), date=esc(SITE["tax_date"]))}</p>
      {bct}
    </div>
    <div class="f-col"><h4>{t("Về chúng tôi")}</h4><ul>{about}</ul></div>
    <div class="f-col f-contact"><h4>{t("Văn phòng")}</h4>
      <p><b>{tf("Địa chỉ {brand}:", brand=BRAND)}</b><br>{esc(SITE["address"])}</p>
      <p><b>Email:</b><br><a href="mailto:{esc(SITE["email"])}">{esc(SITE["email"])}</a></p>
      <p><b>{t("Số điện thoại:")}</b><br><a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a></p>
      <p><b>{t("Giờ làm việc:")}</b><br>{esc(SITE["opening_hours"])}</p>
    </div>
    <div class="f-col"><h4>{t("Hỗ trợ")}</h4><ul>{support}</ul></div>
  </div>
  <div class="container f-social"><h4>{t("Kết nối với chúng tôi")}</h4>{social_links()}</div>
  <div class="f-bottom"><div class="container">© Copyright {year} {BRAND} | {t("Đã đăng ký bản quyền")}</div></div>
</footer>
{float_widget()}
{gift_popup()}
<div class="minicart" id="minicart" aria-hidden="true"><div class="mc-panel">
  <div class="mc-head"><h3>{t("Giỏ hàng")}</h3><button class="icon-btn" data-mc-close aria-label="{t("Đóng")}">{I["close"]}</button></div>
  <div class="mc-body" id="mcBody"></div>
  <div class="mc-foot"><div id="mcHint"></div><div class="mc-total"><span>{t("Tạm tính")}</span><b id="mcTotal">0 ₫</b></div>
  <a href="/gio-hang/" class="btn btn-outline btn-block">{t("Xem giỏ hàng")}</a><a href="/thanh-toan/" class="btn btn-block">{t("Thanh toán")}</a></div>
</div></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div class="cookie-bar" id="cookieBar" hidden role="dialog" aria-label="{t("Thông báo cookie")}"><p><span class="cb-long">{t('🍪 Anh/chị cho phép dùng cookie nhé? Nhờ đó Thực Dưỡng Lành gợi ý sản phẩm, ưu đãi hợp với anh/chị (cả trên Facebook, Google) và làm website tốt hơn. <a href="/chinh-sach-bao-mat/">Chi tiết</a>')}</span><span class="cb-short">{t('🍪 Cho phép cookie để gợi ý sản phẩm, ưu đãi hợp với anh/chị (cả trên Facebook, Google)? <a href="/chinh-sach-bao-mat/">Chi tiết</a>')}</span></p><div><button type="button" class="btn btn-sm cb-yes" data-consent="yes">{t("Đồng ý")}</button><button type="button" class="cb-no" data-consent="no">{t("Không, cảm ơn")}</button></div></div>
<button class="to-top" id="toTop" aria-label="{t("Lên đầu trang")}">{I["up"]}</button>{gift_dock()}'''


def music_tracks():
    """Nhạc nền (data/site.json → music, /admin → Cài đặt): các bài đang bật, theo thứ tự trong danh sách. Tắt cả mục → rỗng."""
    m = SITE.get("music") or {}
    if not m.get("enabled"):
        return []
    out = []
    for x in m.get("tracks") or []:
        f = (x.get("file") or "").strip()
        if not f or x.get("on", True) is False:
            continue
        if re.search(r"drive\.google\.com|docs\.google\.com", f):  # Drive không cho web khác phát thẳng → bỏ qua để khỏi mất nhạc
            print(f"⚠️ Nhạc nền: bỏ qua bài '{x.get('title')}' vì là link Google Drive (phải tải file lên /admin)")
            continue
        out.append({"t": x.get("title") or "", "src": f})
    return out


def music_btn():
    """Nút ♪ bật/tắt nhạc nền trên đầu trang (main.js initMusic). Không có bài → không có nút."""
    if not music_tracks():
        return ""
    note = '<svg class="mu-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M3 3l18 18"/></svg>'
    eq = '<span class="mu-on" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
    return f'<button class="icon-btn mu-btn" id="muBtn" type="button" aria-pressed="false" aria-label="{t("Bật nhạc nền")}" title="{t("Nhạc nền")}">{note}{eq}</button>'


def float_widget():
    # Hộp tư vấn góc phải (23/10/2026): ít lựa chọn cho khách dễ chọn. Câu chào tự đổi + các nút sửa ở /admin → Cài đặt website → Hộp tư vấn nổi (data/site.json float_chat).
    fc = (SITE.get("float_chat") or {}) if IS_VI else {}  # bản dịch chưa có câu chào riêng → giữ 1 câu dịch sẵn + sản phẩm nổi bật
    links = [x for x in (fc.get("links") or []) if x.get("label") and x.get("url")]
    if links:
        chips = "".join(f'<a class="fw-chip" href="{esc(x["url"])}" data-cta="float_chip">{esc(x["label"])}</a>' for x in links)
    else:
        chips = "".join(f'<a class="fw-chip" href="/san-pham/{p["slug"]}/">{esc(p.get("short_name") or p["name"])}</a>' for p in PRODUCTS if p.get("featured"))
    msgs = [m.strip() for m in (fc.get("messages") or []) if m and m.strip()] or [t("Anh/chị đang tìm hiểu sản phẩm nào ạ? Em sẵn sàng tư vấn ngay cho anh/chị nhé!")]
    rot = f' data-fw-msgs="{esc(json.dumps(msgs, ensure_ascii=False))}" data-fw-sec="{max(3, int(fc.get("seconds") or 7))}"' if len(msgs) > 1 else ""
    cb = chat_cfg()  # 💬 trợ lý chat: logo tròn / lời chào mở khung chat, thêm nút "Hỏi An Lành" (máy tính: đầu danh sách; điện thoại: trong nút Tư vấn)
    ai_chip = f'<button type="button" class="fw-chip fw-ai" data-chat data-chat-from="float_chip">💬 Hỏi {esc(cb["name"])} · trả lời ngay</button>' if cb else ""
    ai_dial = f'<button type="button" class="fw-btn fw-aib" data-chat data-chat-from="dial" aria-label="Hỏi trợ lý {esc(cb["name"])}"><span class="fw-aic">💬</span><span class="fw-tx">Hỏi trợ lý {esc(cb["name"])}</span></button>' if cb else ""
    chat_attr = ' data-chat data-chat-from="float_main"' if cb else ""
    return f'''
<div class="float-widget" id="floatWidget">
  <div class="fw-pop" id="fwPop">
    <button class="fw-x" id="fwClose" aria-label="{t("Ẩn")}">{I["close"]}</button>
    <div class="fw-msg"{chat_attr.replace("float_main", "float_msg")}><div class="fw-name"><img src="/assets/img/brand/emblem.png" alt="" width="22" height="22">{BRAND}</div>
    <p class="fw-say" aria-live="polite"{rot}>{esc(msgs[0])}</p></div>
    <div class="fw-chips">{ai_chip}{f'<a class="fw-chip fw-gift" href="{esc(CN_PATH)}?tu=float" data-cta="camnang_float">🎁 Nhận cẩm nang sống khỏe</a>' if CN_PATH else f'<a class="fw-chip fw-gift" href="{esc(ebook_href("float"))}"{ebook_target()} data-cta="ebook_float">🎁 Nhận ebook miễn phí</a>' if ebook_href("float") else ""}{chips}<a class="fw-chip" href="{zalo_link()}" target="_blank" rel="noopener">{t("Liên hệ tư vấn")}</a></div>
  </div>
  {ai_dial}<a class="fw-btn fw-phone" href="tel:{tel(SITE["hotline"])}" aria-label="{t("Gọi")} {esc(SITE["hotline"])}">{I["phone"]}<span class="fw-tx">{t("Gọi")} {esc(SITE["hotline"])}</span></a>
  <a class="fw-btn fw-zalo" href="{zalo_link()}" target="_blank" rel="noopener" aria-label="Chat Zalo">{I["zalo"]}<span class="fw-tx">{t("Nhắn Zalo")}</span></a>
  <button type="button" class="fw-dial" id="fwDial" aria-expanded="false"><span class="fw-d-on">💬 {t("Tư vấn")}</span><span class="fw-d-off">✕ {t("Đóng")}</span></button>
  <button class="fw-btn fw-main" id="fwToggle"{chat_attr} aria-label="{t("Mở hộp tư vấn")}"><img src="/assets/img/brand/icon-180.png" alt="" width="56" height="56"></button>
</div>'''


def layout(path, title, desc, body, og=None, jsonld=None, body_class="", noindex=False, preload="", og_type="website", extra_head=""):
    full_title = title if BRAND in title else f"{title} | {BRAND}"
    url = DOMAIN + path
    og_img = DOMAIN + (og or "/assets/img/brand/og-image.jpg")
    ld = ""
    for block in (jsonld or []):
        ld += '<script type="application/ld+json">' + json.dumps(block, ensure_ascii=False) + "</script>"
    robots = '<meta name="robots" content="noindex,follow">' if noindex else ""
    alt_links = "" if noindex else alt_head(path) if IS_VI else "<!--ALT-HEAD-->"
    page = f'''<!doctype html>
<html lang="{LANG}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(full_title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">{alt_links}{robots}{f'<link rel="preload" as="image" href="{preload}" fetchpriority="high">' if preload else ""}
<meta property="og:type" content="{og_type}"><meta property="og:site_name" content="{BRAND}">{extra_head}
<meta property="og:title" content="{esc(full_title)}"><meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{og_img}"><meta property="og:locale" content="{LANGS[LANG]["locale"]}">
{f'<meta name="google-site-verification" content="{esc(SITE["google_site_verification"])}">' if SITE.get("google_site_verification") and path == "/" else ""}{f'<meta name="msvalidate.01" content="{esc(SITE["bing_site_verification"])}">' if SITE.get("bing_site_verification") and path == "/" else ""}{f'<meta name="facebook-domain-verification" content="{esc(SITE["facebook_domain_verification"])}">' if SITE.get("facebook_domain_verification") and path == "/" else ""}
<meta name="theme-color" content="#24805B">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/brand/icon-32.png">
<link rel="apple-touch-icon" href="/assets/img/brand/icon-180.png">
<link rel="stylesheet" href="/assets/fonts/fonts.css?v={VERSION}">
<link rel="stylesheet" href="/assets/css/style.css?v={VERSION}">
{ld}
</head>
<body class="{body_class}">
<a class="skip" href="#main">{t("Bỏ qua đến nội dung")}</a>
{header(path)}
<main id="main">
{body}
</main>
{footer()}
<script src="/assets/js/{DATA_JS}?v={VERSION}"></script>
<script src="/assets/js/main.js?v={VERSION}" defer></script>
<script src="/assets/js/le-hoi.js?v={VERSION}" data-z="50" data-off="/(gio-hang|thanh-toan|dat-hang-thanh-cong|cart|checkout|order-success)/" defer></script>
</body>
</html>'''
    if IS_VI:
        page = page.replace("<!--ALT-SW-->", alt_switch(path, "sw")).replace("<!--ALT-OC-->", alt_switch(path, "oc"))
    return page


# ---------------------------------------------------------------- liên kết giữa các ngôn ngữ
DATA_JS = "data.js" if IS_VI else f"data-{LANG}.js"
ALT_ROUTES = {}  # {mã ngôn ngữ: {đường dẫn tiếng Việt: đường dẫn ngôn ngữ đó}} – bản tiếng Việt đọc từ kết quả dựng các ngôn ngữ khác


def alt_url(lang, vi_path):
    """Trang tương ứng ở ngôn ngữ khác; chưa có bản dịch → trang chủ ngôn ngữ đó."""
    if lang == DEFAULT_LANG:
        return vi_path
    if lang == LANG:
        return lp(vi_path)
    return ALT_ROUTES.get(lang, {}).get(vi_path) or lp("/", lang)


def has_alt(lang, vi_path):
    return lang == DEFAULT_LANG or lang == LANG or vi_path in ALT_ROUTES.get(lang, {})


def alt_head(vi_path):
    """<link hreflang> cho Google: mỗi trang khai báo các bản ngôn ngữ đang có."""
    langs = [l for l in LANGS if has_alt(l, vi_path)]
    if len(langs) < 2:
        return ""
    out = "".join(f'<link rel="alternate" hreflang="{l}" href="{DOMAIN}{alt_url(l, vi_path)}">' for l in langs)
    return out + f'<link rel="alternate" hreflang="x-default" href="{DOMAIN}{vi_path}">'


def alt_switch(vi_path, where):
    """Nút đổi ngôn ngữ: "sw" = nút nhỏ trên thanh đầu trang (VI / EN), "oc" = dòng trong menu điện thoại."""
    out = ""
    for l, meta in LANGS.items():
        if l == LANG:
            continue
        href = esc(alt_url(l, vi_path))
        if where == "sw":
            out += f'<a class="icon-btn lang-btn" href="{href}" hreflang="{l}" lang="{l}" title="{esc(meta["name"])}" data-cta="lang_{l}">{meta["short"]}</a>'
        else:
            out += f'<a href="{href}" hreflang="{l}" lang="{l}" data-cta="lang_{l}">{ic("globe")} {esc(meta["name"])}</a>'
    return out


# ---------------------------------------------------------------- components
def card_item(p):
    """Giá hiện trên thẻ: quy cách rẻ nhất (thẻ ghi "Từ …") hoặc chính sản phẩm."""
    vs = [v for v in p.get("variants", []) if v.get("price") is not None]
    return min(vs, key=lambda v: v["price"]) if len(vs) > 1 else p


def per_serving(it, p=None):
    """Dòng neo giá "≈ 22.500đ/gói" khi biết số gói/phần trong hộp (làm tròn 500đ)."""
    n, price = it.get("servings"), it.get("price")
    if not n or not price:
        return ""
    unit = it.get("serving_unit") or (p or it).get("serving_unit") or t("phần")
    return f'≈ {money(round(price / n / 500) * 500).replace(" ₫", "đ")}/{esc(unit)}'


def price_html(p, cls="price", from_=False, off=False):
    if from_ and len([v for v in p.get("variants", []) if v.get("price") is not None]) > 1:
        v = card_item(p)
        old = f'<del>{money(v["regular_price"])}</del>' if discount(v) else ""
        return f'<div class="{cls}"><span class="from">{t("Từ")}</span>{old}<ins>{money(v["price"])}</ins></div>'
    if p.get("price") is None:
        return f'<div class="{cls}"><ins class="contact">{t("Liên hệ")}</ins></div>'
    d = discount(p)
    old = f'<del>{money(p["regular_price"])}</del>' if d else ""
    tag = f'<span class="p-off">-{d}%</span>' if d and off else ""
    return f'<div class="{cls}">{old}<ins>{money(p["price"])}</ins>{tag}</div>'


CHIP_RE = re.compile(r"^(không |thuần chay|đường cỏ ngọt|ít đường|no |non-|free |vegan|plant-based|stevia|low sugar|less sugar)", re.I)


def card_chips(p):
    """Chip thuộc tính trên thẻ sản phẩm: chỉ lấy từ "Huy hiệu chứng nhận" đã nhập trong /admin (vd Thuần chay, Không đường tinh luyện), tối đa 2."""
    out = []
    for b in p.get("badges") or []:
        c = re.split(r"\s*[(,–]", (b or "").strip())[0].strip()  # chip ngắn: bỏ phần giải thích sau ( , –
        if c and CHIP_RE.match(c) and not c.lower().startswith(("không phát hiện", "not detected", "no detect")) and len(c) <= 28:
            out.append(c)
    return out[:2]


def product_card(p, lazy=True):
    d = discount(card_item(p))
    badge = f'<span class="badge-sale">-{d}%</span>' if d else (f'<span class="badge-tag">{esc(p["badge"])}</span>' if p.get("badge") else "")
    loading = ' loading="lazy"' if lazy else ""
    img2 = p["images"][1] if len(p["images"]) > 1 else p["images"][0]
    if p.get("price") is not None and not p.get("variants"):
        action = f'<button class="pc-add" data-add="{p["slug"]}" aria-label="{tf("Thêm {name} vào giỏ", name=esc(p["name"]))}">{I["cart"]}<span>{t("Thêm vào giỏ")}</span></button>'
    else:
        label = t("Chọn loại") if p.get("variants") and p.get("price") is not None else t("Xem chi tiết")
        pick = f' data-pick="{p["slug"]}"' if p.get("variants") and p.get("price") is not None else ""  # main.js: mở khung chọn loại + thêm vào giỏ ngay tại chỗ
        action = f'<a class="pc-add" href="/san-pham/{p["slug"]}/"{pick}>{I["right"]}<span>{label}</span></a>'
    return f'''<article class="p-card">
  <a class="pc-media" href="/san-pham/{p["slug"]}/" aria-label="{esc(p["name"])}">
    {badge}
    <img class="pc-img" src="{pimg(p["images"][0], True)}" alt="{esc(p["name"])}" width="480" height="480"{loading}>
    <img class="pc-img2" src="{pimg(img2, True)}" alt="" width="480" height="480" loading="lazy">
  </a>
  <button class="pc-wish" data-wish="{p["slug"]}" aria-label="{t("Yêu thích")}">{I["heart"]}</button>
  <div class="pc-body">
    <h3 class="pc-title"><a href="/san-pham/{p["slug"]}/">{esc(p["name"])}</a></h3>{stars_html(p, "stars pc-stars")}{"<p class=pc-chips>" + "".join(f"<span>{esc(c)}</span>" for c in card_chips(p)) + "</p>" if card_chips(p) else ""}
    {price_html(p, "price pc-price", from_=True)}
  </div>
  {action}
</article>'''


def grid(products, cls="p-grid"):
    if not products:
        return f'<p class="empty">{t("Chưa có sản phẩm trong mục này.")}</p>'
    return f'<div class="{cls}">' + "".join(product_card(p) for p in products) + "</div>"


def breadcrumb(items):
    parts = [f'<a href="/">{t("Trang chủ")}</a>']
    ld = [{"@type": "ListItem", "position": 1, "name": t("Trang chủ"), "item": DOMAIN + "/"}]
    for i, (label, href) in enumerate(items, 2):
        if href:
            parts.append(f'<a href="{href}">{esc(label)}</a>')
        else:
            parts.append(f'<span aria-current="page">{esc(label)}</span>')
        ld.append({"@type": "ListItem", "position": i, "name": label, **({"item": DOMAIN + href} if href else {})})
    return (f'<nav class="breadcrumb" aria-label="Breadcrumb">' + '<span class="sep">/</span>'.join(parts) + "</nav>",
            {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": ld})


def page_hero(title, sub=""):
    s = f"<p>{sub}</p>" if sub else ""
    return f'<section class="page-hero"><div class="container"><h1>{esc(title)}</h1>{s}</div></section>'


def ebook_href(medium):
    """Link trang tặng ebook kèm vị trí bấm trên web. Trang trong web (/ebook/) dùng ?tu= thay cho UTM
    để không ghi đè nguồn khách thật (Facebook, TikTok…) đang lưu cho đơn hàng."""
    eb = SITE.get("ebook") or {}
    if not eb.get("url"):
        return ""
    sep = "&" if "?" in eb["url"] else "?"
    if eb["url"].startswith("/"):
        return f'{eb["url"]}{sep}tu={medium}'
    return f'{eb["url"]}{sep}utm_source=website&utm_medium={medium}&utm_campaign=ebook'


def ebook_target():
    eb = SITE.get("ebook") or {}
    return "" if str(eb.get("url", "")).startswith("/") else ' target="_blank" rel="noopener"'


def ebook_cta(medium):
    """Khung mời nhận ebook: cả khung bấm được, một chạm sang trang ebook."""
    eb, href = SITE.get("ebook") or {}, ebook_href(medium)
    if not href:
        return ""
    img = f'<img src="{esc(eb["image"])}" alt="" width="300" height="497" loading="lazy">' if eb.get("image") else ""
    return f'''<a class="eb-cta" href="{esc(href)}"{ebook_target()} data-cta="ebook_{medium}">
  <span class="eb-img">{img}</span>
  <span class="eb-text"><span class="eb-tag">🎁 Quà tặng miễn phí</span><b>{esc(eb.get("title", "Nhận ebook miễn phí"))}</b><span class="eb-sub">{esc(eb.get("sub", ""))}</span></span>
  <span class="btn eb-btn">{esc(eb.get("button") or "Nhận ebook miễn phí")}</span>
</a>'''


EBOOK_PATH = "/ebook/"


def page_ebook():
    """Trang nhận ebook: khách để lại tên + SĐT → mở ngay ebook (Heyzine) + mời vào nhóm Zalo. Dữ liệu về Sheet/CRM như form Liên hệ."""
    eb = SITE.get("ebook") or {}
    gift = WEB_OFFER.get("gift_title", "") if WEB_OFFER.get("gift_enabled") else ""
    gift_val = f' (trị giá {esc(WEB_OFFER["gift_value"])})' if gift and WEB_OFFER.get("gift_value") else ""
    group = SITE.get("zalo_group", "")
    stats = [c for c in (SITE.get("community") or []) if re.search(r"\d", c.get("stat", ""))]
    proof = " · ".join(f'<b>{esc(c["stat"].split(" ")[0])}</b> {esc(" ".join(c["stat"].split(" ")[1:]))}' for c in stats[:2])
    topics = [("🦴", "Thoái hóa khớp"), ("💪", "Đau mỏi cơ – cứng cơ"), ("🦶", "Gout cấp và mạn"), ("🥛", "Loãng xương"), ("🤲", "Viêm khớp dạng thấp"), ("🦵", "Đau thần kinh tọa")]
    topic_html = "".join(f'<li><span>{i}</span>{esc(t)}</li>' for i, t in topics)
    pages = [("an-gi-khop", "Nên ăn gì, nên tránh gì cho từng vấn đề"), ("mon-an", "Món ăn có định lượng và cách làm từng bước"), ("gout", "Giải thích dễ hiểu theo Tây y và Đông y")]
    page_html = "".join(f'<figure><img src="/assets/img/brand/ebook-trang-{k}.webp" alt="Trang ebook: {esc(c)}" width="560" height="800" loading="lazy"><figcaption>{esc(c)}</figcaption></figure>' for k, c in pages)
    gift_li = f'<li><span>🎁</span><div><b>{esc(gift)}{gift_val}</b>Quà tặng thành viên nhóm.</div></li>' if gift else ""
    body = f'''<section class="ebh" id="nhan-ebook"><div class="container ebh-in">
  <div class="ebh-head">
    <span class="eyebrow">🎁 Quà tặng miễn phí</span>
    <h1>Ăn gì để cơ xương khớp khỏe hơn mỗi ngày?</h1>
    <p class="ebh-sub">Nhận ngay ebook <b>“Dinh Dưỡng cho Cơ Xương Khớp”</b> kèm <b>video thực đơn 7 ngày</b>. Xem trực tiếp trên điện thoại, không cần tải về.</p>
  </div>
  <div class="ebh-cover"><img src="{esc(eb.get("image") or "/assets/img/brand/ebook-co-xuong-khop.webp")}" alt="Bìa ebook Dinh Dưỡng cho Cơ Xương Khớp" width="720" height="900" fetchpriority="high"></div>
  <ul class="ebh-list">
    <li>Hiểu đúng <b>6 vấn đề cơ xương khớp</b> thường gặp, giải thích theo cả Tây y và Đông y</li>
    <li><b>Nên ăn gì, nên tránh gì</b> cho từng vấn đề</li>
    <li><b>Hơn 20 món</b> cháo, canh, trà, sinh tố dễ nấu, có định lượng và cách làm</li>
    <li><b>Video thực đơn 7 ngày</b> để làm theo ngay</li>
  </ul>
  {gift_form("ebook")}
</div></section>

<section class="section"><div class="container">
  <h2 class="sec-title">Trong ebook có gì?</h2>
  <ul class="eb-topics">{topic_html}</ul>
  <div class="eb-pages">{page_html}</div>
</div></section>

{f"""<section class="section bg-soft"><div class="container narrow">
  <h2 class="sec-title">Vào nhóm Zalo <span class="accent">Sống khỏe cùng {BRAND}</span></h2>
  <ul class="eb-why">
    {gift_li}
    <li><span>🥗</span><div><b>Thực đơn và món lành mỗi ngày</b>Gợi ý dễ làm, phù hợp bữa cơm gia đình.</div></li>
    <li><span>💬</span><div><b>Hỏi đáp trực tiếp</b>Đội ngũ {BRAND} giải đáp thắc mắc về dinh dưỡng.</div></li>
    <li><span>🏷️</span><div><b>Ưu đãi riêng cho thành viên</b>Thông báo chương trình sớm nhất.</div></li>
  </ul>
  {f'<p class="eb-proof">Cộng đồng {BRAND}: {proof}</p>' if proof else ""}
</div></section>""" if group else ""}

<section class="section center"><div class="container narrow">
  <h2 class="sec-title">Bắt đầu ăn lành cho khớp khỏe từ hôm nay</h2>
  <a class="btn btn-lg btn-buy" href="#nhan-ebook" data-cta="ebook_bottom">📖 Nhận ebook miễn phí</a>
  <p class="eb-disc">Ebook là tài liệu tham khảo về dinh dưỡng và chế độ ăn, không thay thế chẩn đoán hay tư vấn của bác sĩ. Người đang có bệnh lý nên hỏi ý kiến bác sĩ trước khi thay đổi chế độ ăn.</p>
</div></section>'''
    desc = "Tặng miễn phí ebook Dinh Dưỡng cho Cơ Xương Khớp: nên ăn gì, nên tránh gì, hơn 20 món dễ nấu tại nhà và video thực đơn 7 ngày."
    return layout(EBOOK_PATH, "Tặng ebook Dinh Dưỡng cho Cơ Xương Khớp + video thực đơn 7 ngày", desc, body, og="/assets/img/brand/og-ebook.jpg", body_class="page-ebook")


# ---------------------------------------------------------------- quà tặng: cẩm nang sống khỏe + trang /qua-tang/
CN = SITE.get("camnang") or {}
CN_PATH = CN["url"] if str(CN.get("url", "")).startswith("/") and CN.get("reader") else ""
CN_READ = CN["reader"] if CN_PATH else ""  # trang sách: ai cũng đọc thử 5 trang đầu, sang trang 6 mới xin tên + số Zalo (18/10/2026). Link có data-cn-read: khách đã để số → main.js thêm ?ma= để mở trọn bộ
GIFT_PATH = "/qua-tang/"
CN_IMG = "/assets/img/brand/cam-nang"
CN_CONCERNS = ["Ăn uống lành mạnh cho cả nhà", "Đường huyết", "Huyết áp – tim mạch", "Cơ xương khớp", "Tiêu hóa – dạ dày", "Giấc ngủ – căng thẳng",
               "Cân nặng – vóc dáng", "Chăm sóc cha mẹ lớn tuổi", "Ăn chay – thực dưỡng", "Vấn đề khác"]


def gift_list():
    """Các món quà đang bật: khoá học, cẩm nang, ebook."""
    out = []
    if KH_PATH and IS_VI:
        out.append({"key": "khoahoc", "href": KH_PATH, "title": KH.get("title", "Khoá học dinh dưỡng"), "sub": KH.get("card_sub", ""), "button": "Học thử bài 1 miễn phí",
                    "image": f"{KH_IMG}/bia.webp", "tag": f"Mới · {len(KH['lessons'])} bài · có video", "for": "Người nấu ăn cho cả nhà, muốn ăn lành mà không kiêng khem"})
    if CN_PATH:
        out.append({"key": "camnang", "href": CN_READ, "title": CN.get("title") or "Cẩm nang sống khỏe", "sub": CN.get("sub", ""), "button": "Đọc thử 5 trang miễn phí",
                    "image": CN.get("image") or f"{CN_IMG}/cover-art.webp", "tag": "Mới · 32 trang · có sách nói", "for": "Ăn uống & sống khỏe cho cả nhà, nhất là từ tuổi 45"})
    eb = SITE.get("ebook") or {}
    if ebook_href("x"):
        out.append({"key": "ebook", "href": eb["url"], "title": eb.get("title", "Ebook miễn phí"), "sub": eb.get("sub", ""), "button": eb.get("button") or "Nhận ebook miễn phí",
                    "image": eb.get("image", ""), "tag": "Ebook + video thực đơn 7 ngày", "for": "Người quan tâm cơ xương khớp, gout, loãng xương"})
    return out


def gift_href(g, medium):
    return f'{g["href"]}{"&" if "?" in g["href"] else "?"}tu={medium}'


def gift_cards(medium, skip=""):
    cards = ""
    for g in gift_list():
        if g["key"] == skip:
            continue
        cards += f'''<a class="gf-card gf-{g["key"]}" href="{esc(gift_href(g, medium))}" data-cta="gift_{g["key"]}_{medium}"{" data-cn-read" if g["key"] == "camnang" else ""}>
  <span class="gf-img"><img src="{esc(g["image"])}" alt="Bìa {esc(g["title"])}" width="240" height="360" loading="lazy"></span>
  <span class="gf-body"><span class="gf-tag">{esc(g["tag"])}</span><b>{esc(g["title"])}</b><span class="gf-sub">{esc(g["sub"])}</span>
  <span class="gf-for">👤 Phù hợp: {esc(g["for"])}</span><span class="btn gf-btn">{esc(g["button"])} →</span></span>
</a>'''
    return cards


def gifts_block(medium):
    """Khối quà tặng trang chủ: 2 món quà cạnh nhau, khách chọn món cần."""
    gl = gift_list()
    if not gl:
        return ""
    if len(gl) == 1 and gl[0]["key"] == "ebook":
        return ebook_cta(medium)
    return f'''<div class="gifts" id="qua-tang">
  <div class="gifts-head"><span class="gifts-eye">🎁 Quà tặng sức khỏe miễn phí</span><h2>Chọn tài liệu anh/chị cần, đọc ngay trên điện thoại</h2></div>
  <div class="gf-grid gf-n{len(gl)}">{gift_cards(medium)}</div>
</div>'''


def cn_cta(medium):
    """Khung mời đọc cẩm nang (cuối bài viết)."""
    if not CN_PATH:
        return ebook_cta(medium)
    return f'''<a class="eb-cta" href="{esc(CN_READ)}?tu={medium}" data-cta="camnang_{medium}" data-cn-read>
  <span class="eb-img"><img src="{esc(CN.get("image") or f"{CN_IMG}/cover-art.webp")}" alt="" width="240" height="360" loading="lazy"></span>
  <span class="eb-text"><span class="eb-tag">🎁 Quà tặng miễn phí</span><b>{esc(CN.get("title", ""))}</b><span class="eb-sub">{esc(CN.get("sub", ""))}</span></span>
  <span class="btn eb-btn">{esc(CN.get("button") or "Đọc cẩm nang miễn phí")}</span>
</a>'''


def gift_popup():
    """Popup tặng quà khi khách sắp rời web mà chưa mua (JS initGiftPop quyết định có hiện hay không).
    28/11/2026 (phễu Bữa ăn chủ lực): có khoá học thì mời khoá học, không thì cẩm nang."""
    if KH_PATH and IS_VI:
        L = KH["lessons"]
        lis = "".join(f"<li>{esc(x['title'])}</li>" for x in L[:3])
        return f'''<div class="gp" id="giftPop" hidden role="dialog" aria-modal="true" aria-labelledby="gpTitle" data-href="{esc(KH_PATH)}">
  <div class="gp-box">
    <button type="button" class="gp-x" data-gp-close aria-label="Đóng">{I["close"]}</button>
    <div class="gp-img"><img src="{KH_IMG}/bia.webp" alt="Bìa {esc(KH.get("title", ""))}" width="320" height="480" loading="lazy"></div>
    <div class="gp-body">
      <span class="gp-eye">🎁 Khoan đã, có quà cho anh/chị</span>
      <h2 id="gpTitle">Tặng miễn phí {esc(KH.get("title", ""))}</h2>
      <ul>{lis}</ul>
      <p class="gp-meta">{len(L)} bài video ngắn · có câu hỏi ôn · học xong nhận giấy chứng nhận</p>
      <a class="btn btn-lg btn-buy gp-go" href="{esc(KH_PATH)}?tu=popup" data-cta="khoahoc_popup">▶ Học thử bài 1 miễn phí →</a>
      {f'<a class="gp-quiz" href="{QUIZ_PATH}?tu=popup" data-cta="quiz_popup">Hoặc chơi thử 1 phút: 🖐 Bạn còn mấy ngón tay? →</a>' if QUIZ.get("questions") else ""}
      <button type="button" class="gp-no" data-gp-close>Để sau</button>
    </div>
  </div>
</div>'''
    if not CN_PATH or CN.get("popup") is False:
        return ""
    return f'''<div class="gp" id="giftPop" hidden role="dialog" aria-modal="true" aria-labelledby="gpTitle" data-href="{esc(CN_PATH)}">
  <div class="gp-box">
    <button type="button" class="gp-x" data-gp-close aria-label="Đóng">{I["close"]}</button>
    <div class="gp-img"><img src="{CN_IMG}/bia-3d.webp" alt="Bìa cẩm nang Thực Dưỡng Lành" width="320" height="360" loading="lazy"></div>
    <div class="gp-body">
      <span class="gp-eye">🎁 Khoan đã, có quà cho anh/chị</span>
      <h2 id="gpTitle">Tặng miễn phí cẩm nang “Sống khỏe chủ động”</h2>
      <ul><li>Mâm cơm Việt cân bằng: ăn đủ, đa dạng, không ăn kiêng cực đoan</li><li>Gạo lứt, ngũ cốc nguyên hạt và cách chuyển đổi từng bước</li><li>Vận động, giữ cơ sau tuổi 45 + nhật ký 7 ngày</li></ul>
      <p class="gp-meta">32 trang có minh họa · nghe sách nói · tải PDF in cho cha mẹ</p>
      <a class="btn btn-lg btn-buy gp-go" href="{esc(CN_READ)}?tu=popup" data-cta="camnang_popup" data-cn-read>📖 Đọc thử 5 trang miễn phí →</a>
      {f'<a class="gp-quiz" href="{QUIZ_PATH}?tu=popup" data-cta="quiz_popup">Hoặc chơi thử 1 phút: 🖐 Bạn còn mấy ngón tay? →</a>' if QUIZ.get("questions") else ""}
      <button type="button" class="gp-no" data-gp-close>Để sau</button>
    </div>
  </div>
</div>'''


EB_CONCERNS = ["Thoái hóa khớp", "Đau mỏi cơ – cứng cơ", "Gout", "Loãng xương", "Viêm khớp dạng thấp", "Đau thần kinh tọa", "Chăm sóc cha mẹ lớn tuổi", "Vấn đề khác"]


def wvc_box():
    """Mã ưu đãi chào mừng (data/site.json → welcome_voucher, mã tạo ở CRM → 🎟 Mã ưu đãi): hiện trong màn hình đã nhận quà / đã vào nhóm Zalo.
    JS grantWvc() lưu mã vào tdl_vc_code (tự áp dụng khi đặt hàng) và bỏ ẩn khung."""
    wv = SITE.get("welcome_voucher") or {}
    if not (IS_VI and wv.get("enabled") and wv.get("code")):
        return ""
    fs = f' Đơn từ {money(SITE["free_ship_threshold"])} vẫn được miễn phí ship.' if SITE.get("free_ship_threshold") else ""
    return f'''<div class="wvc" data-wvc="{esc(wv["code"])}" hidden>
  <b>🎟 Quà thêm: mã <span class="wvc-code">{esc(wv["code"])}</span> {esc(wv.get("label") or "")} khi mua trên web</b>
  <p>Mã đã tự lưu, tự trừ tiền lúc đặt hàng (mỗi số điện thoại dùng 1 lần).{fs}</p>
  <a class="btn btn-buy" href="/san-pham/" data-cta="wvc_shop">Xem sản phẩm →</a>
</div>'''


def gift_form(key, ctx=""):
    """Form nhận quà dùng chung (/cam-nang-song-khoe/, /ebook/): họ tên, SĐT, vấn đề quan tâm, câu hỏi thêm.
    Khách đã nhận 1 quà (localStorage tdl_lead) → hiện ô "nhận ngay 1 chạm", không phải điền lại. Xong → mở quà + mời nhóm Zalo + gợi ý quà còn lại."""
    if key == "camnang":
        title, book, opener, concerns = CN.get("title", "Cẩm nang sống khỏe"), "Cẩm nang sống khỏe", CN.get("reader", ""), CN_CONCERNS
        h2, sub, btn, open_lbl, done_note = "Nhận cẩm nang miễn phí", "Điền thông tin dưới đây để mở sách ngay. Không mất phí.", "📖 Mở cẩm nang miễn phí", "📖 Mở cẩm nang ngay", "Bước 1: bấm nút để mở sách. Bấm “Mở sách”, rồi bật 🎧 Sách nói nếu muốn nghe."
        ph = "Ví dụ: Bố tôi 70 tuổi, đường huyết cao, nên ăn gạo lứt thế nào?"
    elif key == "khoahoc":  # mở khoá ngay trên trang (opener "#bai-2"), không mở tab mới
        title, book, opener, concerns = KH.get("title", "Khoá học dinh dưỡng"), KH.get("title", "Khoá học dinh dưỡng"), "#bai-2", CN_CONCERNS
        h2, sub, btn, open_lbl, done_note = f"🔓 Mở khoá trọn {len(KH['lessons'])} bài", "Để lại tên và số Zalo để học tiếp, hoàn toàn miễn phí. Học xong nhận giấy chứng nhận.", "🔓 Mở khoá miễn phí", "▶ Học tiếp bài 2", "Mỗi ngày học 1 bài. Học xong bấm nút “Tôi đã học xong” ở cuối bài, trang tự nhớ chỗ anh/chị đang học."
        ph = "Ví dụ: Con tôi lười ăn rau, làm sao cho bé ăn?"
    else:
        eb = SITE.get("ebook") or {}
        title, book, opener, concerns = eb.get("title", "Ebook"), "Ebook Dinh Dưỡng cho Cơ Xương Khớp", eb.get("flipbook", ""), EB_CONCERNS
        h2, sub, btn, open_lbl, done_note = "Nhận ebook ngay", "Điền thông tin dưới đây để mở ebook. Hoàn toàn miễn phí.", "📖 Nhận ebook miễn phí", "📖 Mở ebook & video 7 ngày", "Bước 1: bấm nút bên dưới để đọc ebook và xem video thực đơn 7 ngày."
        ph = "Ví dụ: Mẹ tôi bị thoái hóa gối, nên ăn gì và tránh gì?"
    if ctx == "quiz":  # dưới kết quả trò chơi: quà = cẩm nang + nhắc thử thách 7 ngày qua nhóm Zalo
        h2, sub = "🎁 Nhận quà để dựng lại từng ngón tay", f"Để lại tên và số Zalo: nhận ngay cẩm nang “Sống khỏe chủ động” (32 trang, có sách nói, nhật ký 7 ngày) và lời mời vào nhóm Zalo để được nhắc thử thách mỗi ngày."
        btn = "🎁 Nhận quà miễn phí"
    elif ctx == "pledge":
        h2, sub = "🎁 Quà cho người chọn sống lành", "Để lựa chọn sống lành thành thói quen: nhận cẩm nang “Sống khỏe chủ động” (32 trang, có sách nói, nhật ký 7 ngày thay đổi nhỏ) và vào nhóm Zalo cùng mọi người sống lành mỗi ngày."
        btn = "🎁 Nhận quà miễn phí"
    chips = "".join(f'<label class="cn-chip"><input type="checkbox" name="concern" value="{esc(c)}"><span>{esc(c)}</span></label>' for c in concerns)
    slim = key == "khoahoc"  # trang khoá học: xong chỉ còn 1 nút học tiếp; Zalo, mã ưu đãi, gợi ý mua để dưới giấy chứng nhận
    group = SITE.get("zalo_group", "")
    zalo_box = f'''<div class="ebz">
  <b>👥 Bước 2: Vào nhóm Zalo “Sống khỏe cùng {BRAND}”</b>
  <p>Thực đơn lành, ưu đãi riêng cho thành viên và hỏi đáp trực tiếp với đội ngũ {BRAND}.</p>
  <a class="btn btn-lg btn-zalo" href="{esc(group)}" target="_blank" rel="noopener" data-cta="zalo_group_{key}">Vào nhóm Zalo miễn phí →</a>
</div>''' if group else ""
    nxt = [g for g in gift_list() if g["key"] != key]
    fun = "".join(f'<a class="gnext gfun" href="{h}?tu=gift_{key}" data-cta="gift_next_{k}"><span class="gfun-ic">{i}</span><span><small>{sm}</small><b>{b}</b><em>{e} →</em></span></a>' for k, h, i, sm, b, e in [
        ("quiz", QUIZ_PATH, "🖐", "Trò chơi 1 phút", "Bạn còn mấy ngón tay?", "Kiểm tra lối sống, nhận thử thách 7 ngày"),
        ("pledge", PLEDGE_PATH, "🌱", "Hành trình 10 triệu người", "Tôi chọn sống lành", "Nhận ảnh chứng nhận để chia sẻ")] if k != ctx and IS_VI)
    cards = [f'''<a class="gnext" href="{esc(gift_href(g, "next"))}" data-cta="gift_next_{g["key"]}">
  <img src="{esc(g["image"])}" alt="" width="64" height="96" loading="lazy"><span><small>🎁 Anh/chị còn 1 quà nữa</small><b>{esc(g["title"])}</b><em>Nhận ngay 1 chạm, không cần điền lại →</em></span></a>''' for g in nxt]
    rest = "".join(cards[1:]) + fun  # chỉ 1 quà kế hiện sẵn, phần còn lại gấp lại cho trang ngắn (29/11/2026)
    next_box = "".join(cards[:1]) + (f'<details class="ebf-more"><summary>🎁 Xem thêm quà và trò chơi</summary>{rest}</details>' if rest else "")
    return f'''<div class="ebf card cnf{" gift-" + ctx if ctx else ""}" id="giftBox" data-key="{key}" data-open="{esc(opener)}" data-title="{esc(title)}" data-book="{esc(book)}"{f' data-pos="{ctx}"' if ctx else ""}>
    <div class="gq" hidden>
      <h2>👋 Chào <span data-gq-name></span>!</h2>
      <p class="ebf-note">Anh/chị đã đăng ký nhận quà của {BRAND} với số <b data-gq-phone></b>. Bấm nút dưới đây để nhận luôn, không cần điền lại.</p>
      <button type="button" class="btn btn-lg btn-buy" data-gq-go>{esc(btn)}</button>
      <button type="button" class="ebf-again" data-gq-other>Không phải tôi / dùng số khác</button>
    </div>
    <form id="giftForm" novalidate>
      <h2>{esc(h2)}</h2>
      <p class="ebf-note">{esc(sub)}</p>
      <label>Họ và tên *<input name="name" required autocomplete="name" placeholder="Ví dụ: Nguyễn Thị Lan"></label>
      <label>Số điện thoại (Zalo) *<input name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="Ví dụ: 0912 345 678"></label>
      <fieldset class="cn-chips"><legend>Anh/chị đang quan tâm điều gì?{" <small>(không bắt buộc)</small>" if ctx else " * <small>(chọn 1 hoặc nhiều)</small>"}</legend>{chips}</fieldset>
      <label class="cn-ask">Điều anh/chị muốn hỏi thêm <small>(không bắt buộc)</small><textarea name="ask" rows="2" maxlength="400" placeholder="{esc(ph)}"></textarea></label>
      <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label class="of-save of-mk ebf-mk"><input type="checkbox" name="mk"><span>🎁 Gửi tôi ưu đãi và quà mới <small>Qua Zalo, điện thoại, Facebook. Không bắt buộc, muốn dừng chỉ cần nhắn 1 câu.</small></span></label>
      <button class="btn btn-lg btn-buy" type="submit">{esc(btn)}</button>
      <p class="form-msg" role="status"></p>
      <p class="ebf-legal">Khi bấm nhận quà, anh/chị đồng ý để {BRAND} liên hệ qua điện thoại/Zalo để gửi tài liệu và tư vấn dinh dưỡng, theo <a href="/chinh-sach-bao-mat/" target="_blank">Chính sách bảo mật</a>. Không chia sẻ thông tin cho bên thứ ba.</p>
    </form>
    <div class="ebf-done" hidden>
      <h2>{"✅ Đã mở khoá cả " + str(len(KH["lessons"])) + " bài!" if slim else "✅ Quà đã sẵn sàng!"}</h2>
      <p class="ebf-note">{esc(done_note)}</p>
      <a class="btn btn-lg btn-buy" data-gift-open href="{esc(opener)}"{"" if opener.startswith("#") else ' target="_blank" rel="noopener"'} data-cta="{key}_open">{esc(open_lbl)}</a>
      {"" if slim else zalo_box}
      {"" if slim else wvc_box()}
      {"" if slim else '<div class="gpx" data-gift-prods hidden></div>'}
      {"" if slim else next_box}
      {"" if slim else '<button type="button" class="ebf-again" data-gift-again>Đăng ký cho người thân</button>'}
    </div>
  </div>'''


def page_camnang():
    """Trang giới thiệu cẩm nang: nội dung đáng giá để khách muốn nhận → điền tên, SĐT, vấn đề quan tâm → mở sách (camnangsongkhoe.thucduonglanh.vn)."""
    chapters = [
        ("grains", "Chương 1 · Hiểu đúng", "Bốn nguyên tắc của một chế độ ăn lành", ["Đủ, cân đối, điều độ, đa dạng theo WHO", "Gạo lứt giữ lại cám và mầm: hiểu đúng, không thần thánh hóa", "Luân phiên yến mạch, kê, ngô… để bữa ăn phong phú"]),
        ("family-meal", "Chương 2 · Mâm cơm Việt", "Một mâm cơm, nhiều phần bổ trợ cho nhau", ["Rau quả nhiều màu, đậu và hạt, nguồn đạm phối hợp", "Giảm dần muối, đường, món chiên mà vẫn ngon", "Đọc nhãn thực phẩm trong 60 giây, an toàn thực phẩm tại nhà"]),
        ("activity", "Chương 3 · Sống lành sau tuổi 45", "Giữ cơ, giữ sức, không chỉ nhìn cân nặng", ["Vì sao người không gầy vẫn có thể thiếu cơ", "Uống nước đủ và hợp với từng người", "Đi bộ, tập sức mạnh, giữ thăng bằng, dưỡng sinh an toàn"]),
        ("cooking", "Chương 4 · Thực hành an toàn", "Chuyển sang gạo lứt từng bước", ["Ngâm, phối trộn, nấu mềm cho dễ ăn", "Lưu ý riêng khi có đường huyết cao, bệnh thận, khó nhai nuốt", "Những dấu hiệu cần đi khám, không tự xử trí bằng thực đơn"]),
    ]
    ch_html = "".join(f'''<article class="cn-ch"><img src="{CN_IMG}/{img}.webp" alt="Minh họa {esc(t)}" width="480" height="720" loading="lazy">
  <div><span class="cn-ch-k">{esc(k)}</span><h3>{esc(t)}</h3><ul>{"".join(f"<li>{esc(b)}</li>" for b in bl)}</ul></div></article>''' for img, k, t, bl in chapters)
    facts = [("🧂", "Dưới 5 gam", "muối mỗi ngày là khuyến nghị của WHO cho người trưởng thành. Cẩm nang chỉ cách nêm nhạt dần mà cả nhà vẫn ăn ngon."),
             ("🥬", "Ít nhất 400 gam", "rau và quả mỗi ngày. Mẹo “chọn theo màu” giúp nhớ ăn đa dạng mà không phải đếm."),
             ("🚶", "150–300 phút", "vận động vừa mỗi tuần, kèm 2 buổi tập sức mạnh. Từ 65 tuổi nên thêm bài giữ thăng bằng."),
             ("🍚", "Nửa gạo lứt, nửa gạo trắng", "là cách chú Minh bắt đầu, thay vì đổi hết trong một ngày, để cơ thể kịp làm quen."),
             ("🏷️", "60 giây", "đọc nhãn: thành phần, khẩu phần, đường, natri. Đủ để chọn đúng hơn nhiều phút nghe quảng cáo."),
             ("💪", "Không chỉ cân nặng", "Sau 45 tuổi, giữ khối cơ và sức nắm quan trọng không kém con số trên bàn cân.")]
    fact_html = "".join(f'<li><span class="cn-f-i">{i}</span><b>{esc(a)}</b><p>{esc(b)}</p></li>' for i, a, b in facts)
    feats = [("📖", "Sách lật trên điện thoại", "Lật từng trang như sách thật, chữ phóng to được (A+)."),
             ("🎧", "Nghe sách nói", "Giọng nữ hoặc nam đọc từng trang, tự lật trang. Tiện cho người lớn tuổi."),
             ("🖨️", "Tải PDF để in", "In ra tặng cha mẹ, đặt trong bếp làm sổ tay."),
             ("📚", "20 nguồn tham khảo rõ ràng", "WHO, Bộ Y tế, Viện Dinh dưỡng Quốc gia… ghi ở từng trang.")]
    feat_html = "".join(f'<li><span>{i}</span><div><b>{esc(a)}</b>{esc(b)}</div></li>' for i, a, b in feats)
    who = [("👵", "Anh chị từ 45 tuổi", "muốn giữ sức để đi lại, ăn ngon, ngủ yên, tự lập lâu dài."),
           ("👨‍👩‍👧", "Con cái chăm cha mẹ", "cần một tài liệu dễ đọc, có sách nói để gửi ông bà."),
           ("🥗", "Người muốn ăn lành hơn", "nhưng không muốn ăn kiêng khắt khe hay bỏ hẳn món quen."),
           ("🩺", "Người có bệnh nền", "muốn hiểu cần lưu ý gì và chuẩn bị câu hỏi khi gặp bác sĩ.")]
    who_html = "".join(f'<li><span>{i}</span><div><b>{esc(a)}</b>{esc(b)}</div></li>' for i, a, b in who)
    peeks = [("family-meal", "“Thêm một đôi đũa” – bữa cơm là nơi dinh dưỡng gặp tình thân"),
             ("consult", "Tự nhiên không có nghĩa là không tương tác – khi nào cần hỏi bác sĩ"),
             ("evening", "Nhật ký 7 ngày: mỗi ngày một thay đổi nhỏ, đều đặn hơn hoàn hảo")]
    peek_html = "".join(f'<figure><img src="{CN_IMG}/{k}.webp" alt="Trang cẩm nang: {esc(c)}" width="480" height="720" loading="lazy"><figcaption>{esc(c)}</figcaption></figure>' for k, c in peeks)
    faqs = [("Cẩm nang có mất phí không?", "Hoàn toàn miễn phí. Anh/chị đọc thử ngay 5 trang đầu, không cần đăng ký. Muốn đọc tiếp trọn bộ 32 trang, nghe sách nói và tải PDF thì để lại tên và số Zalo."),
            ("Đọc bằng gì? Có cần cài ứng dụng không?", "Không cần cài gì. Sách mở ngay trên trình duyệt điện thoại hoặc máy tính, có nút nghe sách nói và tải PDF."),
            ("Thông tin của tôi được dùng để làm gì?", f"Để {BRAND} gửi lại link sách khi cần và tư vấn dinh dưỡng đúng vấn đề anh/chị quan tâm qua điện thoại/Zalo. Không chia sẻ cho bên thứ ba."),
            ("Đây có phải tài liệu bán hàng?", f"Cẩm nang chủ yếu là kiến thức sống khỏe có nguồn rõ ràng. Chỉ có 1 trang cuối giới thiệu Gói Khởi Động 10 Ngày Sống Lành của {BRAND} như một gợi ý, anh/chị không cần mua gì."),
            ("Tôi đang dùng thuốc, có áp dụng được không?", "Cẩm nang có riêng phần lưu ý cho người có đường huyết cao, bệnh thận, khó nhai nuốt và người đang dùng thuốc. Nội dung không thay thế tư vấn của bác sĩ; anh/chị giữ nguyên thuốc theo chỉ định.")]
    faq_html = "".join(f'<details class="cn-q"><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in faqs)
    other_html = f'''<section class="section pt-0"><div class="container narrow"><h2 class="sec-title">Quà tặng khác cho anh/chị</h2><div class="gf-grid gf-n1">{gift_cards("camnang", skip="camnang")}</div></div></section>''' if len(gift_list()) > 1 else ""
    body = f'''<section class="ebh cnh" id="nhan-cam-nang"><div class="container ebh-in">
  <div class="ebh-head">
    <span class="eyebrow">🎁 Quà tặng miễn phí · 32 trang · có sách nói</span>
    <h1>Sống khỏe chủ động sau tuổi 45, bắt đầu từ mâm cơm mỗi ngày</h1>
    <a class="btn btn-lg cn-try" href="{esc(CN_READ)}?tu=landing" data-cta="camnang_try" data-cn-read>📖 Đọc thử 5 trang đầu, không cần đăng ký →</a>
    <p class="ebh-sub">Cẩm nang <b>“Thực Dưỡng Lành – Từ hạt gạo Việt đến nếp sống khỏe và an yên”</b>: ăn đủ, cân đối, đa dạng theo khuyến nghị của <b>WHO và Bộ Y tế</b>, kể qua câu chuyện gần gũi của cô An và chú Minh.</p>
  </div>
  <div class="ebh-cover"><img src="{CN_IMG}/bia-3d.webp" alt="Bìa cẩm nang Thực Dưỡng Lành – Sống khỏe chủ động" width="640" height="721" fetchpriority="high"></div>
  <ul class="ebh-list">
    <li><b>4 chương</b> đi từ hiểu đúng đến làm được, không ăn kiêng cực đoan</li>
    <li>Cách <b>chuyển sang gạo lứt từng bước</b> và luân phiên ngũ cốc trong tuần</li>
    <li><b>Giữ cơ, giữ sức</b> sau tuổi 45: ăn đủ đạm, vận động, giữ thăng bằng</li>
    <li>Lưu ý riêng khi có <b>đường huyết cao, bệnh thận</b>, đang dùng thuốc</li>
    <li><b>Nhật ký 7 ngày</b>: mỗi ngày một thay đổi nhỏ, dễ duy trì</li>
  </ul>
  {gift_form("camnang")}
</div></section>

<section class="cn-stats"><div class="container"><ul>
  <li><b>32</b>trang có minh họa</li><li><b>4</b>chương thực hành</li><li><b>20</b>nguồn WHO, Bộ Y tế…</li><li><b>2</b>giọng đọc sách nói</li>
</ul></div></section>

<section class="section"><div class="container">
  <h2 class="sec-title">Trong cẩm nang có gì?</h2>
  <p class="sec-note cn-lead">Mỗi trang tách rõ đâu là khuyến nghị khoa học, đâu là giá trị văn hóa, đâu là thực hành truyền thống. Nguồn rõ ràng quan trọng hơn một lời hứa hấp dẫn.</p>
  <div class="cn-chs">{ch_html}</div>
  <p class="center"><a class="btn btn-lg btn-buy" href="#nhan-cam-nang" data-cta="camnang_mid">📖 Nhận cẩm nang miễn phí</a></p>
</div></section>

<section class="section bg-soft"><div class="container">
  <h2 class="sec-title">6 điều anh/chị áp dụng được ngay</h2>
  <ul class="cn-facts">{fact_html}</ul>
</div></section>

<section class="section"><div class="container">
  <div class="cn-two">
    <div><h2 class="sec-title">Đọc theo cách anh/chị thích</h2><ul class="eb-why cn-why">{feat_html}</ul></div>
    <div><h2 class="sec-title">Cẩm nang dành cho ai?</h2><ul class="eb-why cn-why">{who_html}</ul></div>
  </div>
</div></section>

<section class="section bg-soft"><div class="container">
  <h2 class="sec-title">Xem trước vài trang</h2>
  <div class="eb-pages cn-peek">{peek_html}</div>
  <blockquote class="cn-quote">“Mình không cần sống hoàn hảo. Mình chỉ cần chăm nhau đều đặn hơn.”<cite>Cô An, trong cẩm nang</cite></blockquote>
</div></section>

<section class="section"><div class="container narrow">
  <h2 class="sec-title">Câu hỏi thường gặp</h2>
  <div class="cn-faq">{faq_html}</div>
</div></section>

<section class="section center cn-final"><div class="container narrow">
  <h2 class="sec-title">Món quà nhỏ cho mình và người thân</h2>
  <p>Đọc 10 phút mỗi ngày, chọn một thay đổi nhỏ, rồi cùng cả nhà duy trì.</p>
  <a class="btn btn-lg btn-buy" href="#nhan-cam-nang" data-cta="camnang_bottom">📖 Nhận cẩm nang miễn phí</a>
  <p class="eb-disc">Cẩm nang là tài liệu giáo dục lối sống, không phải là thuốc và không thay thế chẩn đoán hay tư vấn của bác sĩ. Người có bệnh nền nên hỏi ý kiến bác sĩ trước khi thay đổi chế độ ăn hoặc vận động.</p>
</div></section>
{other_html}'''
    desc = "Tặng miễn phí cẩm nang Thực Dưỡng Lành 32 trang có sách nói: mâm cơm Việt cân bằng, gạo lứt và ngũ cốc nguyên hạt, giữ cơ giữ sức sau tuổi 45, nhật ký 7 ngày. Nguồn WHO, Bộ Y tế."
    return layout(CN_PATH, "Tặng cẩm nang Sống khỏe chủ động – Thực Dưỡng Lành", desc, body, og=f"{CN_IMG}/og.jpg", body_class="page-ebook page-camnang", preload=f"{CN_IMG}/bia-3d.webp")


def page_course():
    """Trang khoá học quà tặng (data/khoa-hoc.json): bài 1 học tự do, bài 2–5 hiện mờ đến khi khách để tên + số Zalo (form quà chung, key khoahoc).
    Mỗi bài: video (nếu có) + 3 ý chính + việc làm ngay + câu hỏi ôn + nút Đã học xong; xong cả khoá → giấy chứng nhận + báo CRM (main.js initCourse).
    shortcut: nội dung bài khoá vẫn nằm trong HTML (chỉ che bằng CSS), đủ cho quà tặng miễn phí; cần khoá thật thì chuyển nội dung sang api."""
    L = KH["lessons"]
    n = len(L)
    nx = next((q for q in PRODUCTS if q["slug"] == KH.get("next_slug")), None)  # tầng 2 (sản phẩm giá thấp) sau khi học xong: gói dùng thử
    next_html = f'''<div class="kh-next">
    <a class="kh-next-img" href="/san-pham/{nx["slug"]}/?tu=khoa_hoc" data-cta="khoahoc_next_img"><img src="{pimg(nx["images"][0], True)}" alt="{esc(nx["name"])}" width="160" height="160" loading="lazy"></a>
    <div class="kh-next-body"><span class="kh-next-k">🌱 {esc(KH.get("next_title", "Bước tiếp theo"))}</span><b>{esc(nx["name"])}</b>
      <p>{esc(KH.get("next_sub", ""))}</p>
      <div class="kh-next-act"><span class="kh-next-price">{money(nx["price"])}</span><button type="button" class="btn btn-buy" data-buy-now="{nx["slug"]}" data-cta="khoahoc_next_buy">🛒 Đặt nhanh</button><a href="/san-pham/{nx["slug"]}/?tu=khoa_hoc" data-cta="khoahoc_next_view">Xem trong gói có gì →</a></div>
      {tv_callout(None, "khoa_hoc")}
      <small>Mã chào mừng ở trên tự trừ khi đặt. Sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</small></div>
  </div>''' if nx and nx.get("price") else ""
    arts = ""
    for i, x in enumerate(L, 1):
        vid = x.get("video", "")
        video = (f'''<div class="v-frame kh-v" data-yt="{esc(vid)}" data-title="{esc(x["title"])}"><img src="{f"{KH_IMG}/bai-{i}.webp" if os.path.exists(f"{ROOT}{KH_IMG}/bai-{i}.webp") else f"https://i.ytimg.com/vi/{esc(vid)}/hqdefault.jpg"}" alt="Video bài {i}: {esc(x["title"])}" width="960" height="540" loading="lazy">
  <button class="v-play" aria-label="Phát video bài {i}">{I["play"]}</button>{f'<span class="bv-dur">{I["play"]}{esc(x["video_dur"])}</span>' if x.get("video_dur") else ""}</div>'''
                 + (f'<p class="kh-vnote">{esc(x["video_note"])}</p>' if x.get("video_note") else "")) if vid else ""
        pts = "".join(f'<li><b>{esc(p["t"])}</b><p>{esc(p["d"])}</p></li>' for p in x["points"])
        q = x["quiz"]
        opts = "".join(f'<label><input type="radio" name="kh-q{i}" value="{j}"><span>{esc(a)}</span></label>' for j, a in enumerate(q["a"]))
        lock = "" if i == 1 else f'<div class="kh-lockbar"><span>🔒 Bài 2 đến bài {n} cần mở khoá: miễn phí, chỉ cần tên và số Zalo</span><a class="btn btn-buy" href="#nhan-khoa-hoc" data-cta="khoahoc_unlock_{i}">🔓 Mở khoá</a></div>'
        arts += f'''<article class="kh-lesson{" kh-open" if i == 1 else " kh-locked"}" id="bai-{i}" data-n="{i}">
  <header class="kh-lh" role="button" tabindex="0" aria-expanded="{"true" if i == 1 else "false"}"><span class="kh-tn">{i}</span><span class="kh-lt"><span class="kh-num">Bài {i}/{n} · {x.get("minutes", 10)} phút{" · <em>miễn phí</em>" if i == 1 else ""}</span><h2>{esc(x["title"])}</h2></span><span class="kh-chev" aria-hidden="true"></span></header>
  <div class="kh-body">
    {video}
    <p class="kh-intro">{esc(x["intro"])}</p>
    <h3 class="kh-h3">3 điều cần nhớ</h3>
    <ol class="kh-points">{pts}</ol>
    <div class="kh-todo"><b>✅ Việc làm ngay hôm nay</b><p>{esc(x["todo"])}</p></div>
    <div class="kh-quiz" data-ok="{q["ok"]}"><b>🧠 Ôn nhanh: {esc(q["q"])}</b><div class="kh-opts">{opts}</div><p class="kh-ans" hidden data-why="{esc(q.get("why", ""))}"></p></div>
    <p class="kh-src">Nguồn tham khảo: {esc("; ".join(x.get("sources", [])))}</p>
    <button type="button" class="btn btn-lg kh-done" data-kh-done="{i}">✓ Tôi đã học xong bài {i}</button>
  </div>
  {lock}
</article>'''
    cert = f'''<section class="section kh-cert" id="chung-nhan" hidden><div class="container narrow">
  <div class="kh-cert-card">
    <img src="/assets/img/brand/logo.webp" alt="{BRAND}" height="64">
    <span class="kh-cert-k">Giấy chứng nhận</span>
    <h2><span data-kh-name>Anh/chị</span></h2>
    <p>đã hoàn thành <b>{esc(KH.get("title", ""))}</b> ({n} bài) cùng {BRAND}</p>
    <p class="kh-cert-d" data-kh-date></p>
  </div>
  <p class="center kh-cert-tip">📸 Chụp màn hình giấy chứng nhận để khoe với người thân nhé!</p>
  {wvc_box()}
  {next_html}
  {f'<div class="ebz"><b>👥 Học tiếp cùng mọi người</b><p>Vào nhóm Zalo “Sống khỏe cùng {BRAND}”: thực đơn lành mỗi tuần, hỏi đáp với đội ngũ {BRAND}.</p><a class="btn btn-lg btn-zalo" href="{esc(SITE["zalo_group"])}" target="_blank" rel="noopener" data-cta="zalo_group_khoahoc">Vào nhóm Zalo miễn phí →</a></div>' if SITE.get("zalo_group") else ""}
</div></section>'''
    stats_li = "".join(f"<li><b>{esc(x['n'])}</b>{esc(x['t'])}</li>" for x in KH.get("stats") or [])
    stats_html = f'<section class="cn-stats kh-stats"><div class="container"><ul>{stats_li}</ul></div></section>' if stats_li else ""
    other_html = f'''<section class="section pt-0"><div class="container narrow"><h2 class="sec-title">Quà tặng khác cho anh/chị</h2><div class="gf-grid gf-n1">{gift_cards("khoahoc", skip="khoahoc")}</div></div></section>''' if len(gift_list()) > 1 else ""
    body = f'''<section class="ebh cnh kh-hero" id="nhan-khoa-hoc"><div class="container ebh-in">
  <div class="ebh-head">
    <span class="eyebrow">{esc(KH.get("eyebrow") or f"🎁 Quà tặng miễn phí · {n} bài · có video")}</span>
    <h1>{bv_nw(KH.get("headline", KH.get("title", "")))}</h1>
    <a class="btn btn-lg cn-try" href="#bai-1" data-cta="khoahoc_try">▶ Học thử bài 1 ngay, miễn phí →</a>
    <p class="ebh-sub">{esc(KH.get("sub", ""))}</p>
  </div>
  <div class="ebh-cover"><img src="{KH_IMG}/bia.webp" alt="Bìa {esc(KH.get("title", ""))}" width="480" height="720" fetchpriority="high"></div>
  <ul class="ebh-list">{"".join(f"<li><b>Bài {i}:</b> {esc(x['title'])}</li>" for i, x in enumerate(L, 1))}</ul>
  {gift_form("khoahoc")}
</div></section>

{stats_html}

<section class="section kh-wrap"><div class="container narrow">
  <div class="kh-prog" aria-live="polite"><span>Tiến độ của anh/chị: <b data-kh-count>0</b>/{n} bài</span><span class="kh-bar"><i data-kh-bar></i></span></div>
  <p class="kh-hint">👇 Bấm vào tên bài để mở. Học xong bấm “Tôi đã học xong” ở cuối bài.</p>
  {arts}
  <p class="eb-disc">{esc(KH.get("source_note", ""))} Khoá học là kiến thức dinh dưỡng phổ thông, không thay thế chẩn đoán hay tư vấn của bác sĩ. Người có bệnh nền, đang dùng thuốc nên hỏi ý kiến bác sĩ trước khi thay đổi chế độ ăn.</p>
</div></section>
{cert}
{other_html}'''
    ld = {"@context": "https://schema.org", "@type": "Course", "name": KH.get("title", ""), "description": KH.get("sub", ""), "inLanguage": "vi",
          "provider": {"@type": "Organization", "name": BRAND, "sameAs": DOMAIN},
          "offers": {"@type": "Offer", "price": 0, "priceCurrency": "VND", "category": "Free"},
          "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "online", "courseWorkload": f"PT{10 * n}M"}}
    return layout(KH_PATH, f'{KH.get("title", "")} – học miễn phí {n} bài', KH.get("sub", ""), body, og=f"{KH_IMG}/og.jpg", jsonld=[ld], body_class="page-ebook page-camnang page-khoahoc", preload=f"{KH_IMG}/bia.webp")


def tv_callout(p, where="sp"):
    """Dòng mời gói thành viên (tầng 4) ở trang sản phẩm chủ lực + thẻ gợi ý sau khoá học."""
    if not (TV_PATH and IS_VI and not TV.get("draft") and (where != "sp" or p.get("slug") == TV.get("for_slug"))):
        return ""
    best = min(TV["plans"], key=lambda pl: pl["price"] / pl["boxes"])
    per = f'{round(best["price"] / (best["boxes"] * 20) / 1000):.0f}.000đ'
    return f'<a class="tv-call" href="{TV_PATH}?tu={where}" data-cta="tv_from_{where}">🌟 <span>Dùng mỗi sáng? <b>Thành viên Gian Bếp Lành</b> chỉ từ ~{per} một bữa, miễn phí giao, có quà</span> →</a>'


def page_member():
    """Trang gói thành viên Gian Bếp Lành (data/thanh-vien.json): 2 gói trả trước, giao theo đợt. Không bán qua giỏ (kho trừ theo từng đợt giao):
    khách để tên + số + chọn gói → khách hỏi kênh "Thành viên (Website)" (api kind member) → sale gọi xác nhận, lên đơn đợt 1 đủ tiền, các đợt sau 0đ."""
    plans = TV["plans"]
    def per(pl):
        return f'{round(pl["price"] / (pl["boxes"] * 20) / 1000):.0f}.000đ'
    cards = ""
    for pl in plans:
        gifts = "".join(f"<li>🎁 {esc(g)}</li>" for g in pl.get("gifts", []))
        cards += f'''<article class="tv-plan{" tv-best" if pl.get("tag") else ""}">
  {f'<span class="tv-tag">{esc(pl["tag"])}</span>' if pl.get("tag") else ""}<h3>{esc(pl["name"])}</h3>
  <p class="tv-price">{money(pl["price"])}</p><p class="tv-per">≈ {per(pl)} một bữa sáng</p>
  <ul><li>🥣 {esc(pl["note"])}</li><li>🚚 Miễn phí giao cả {pl["deliveries"]} đợt</li>{gifts}</ul>
  <a class="btn btn-buy" href="#dang-ky" data-tv-pick="{esc(pl["key"])}" data-cta="tv_pick_{esc(pl["key"])}">Chọn {esc(pl["name"].lower())} →</a>
</article>'''
    perks = "".join(f'<li><b>{esc(x["t"])}</b><span>{esc(x["d"])}</span></li>' for x in TV.get("perks", []))
    steps = "".join(f"<li>{esc(x)}</li>" for x in TV.get("steps", []))
    faq = "".join(f'<details class="cn-q"><summary>{esc(x["q"])}</summary><p>{esc(x["a"])}</p></details>' for x in TV.get("faq", []))
    opts = "".join(f'<label class="cn-chip"><input type="radio" name="plan" value="{esc(pl["key"])}"{" checked" if i == len(plans) - 1 else ""}><span>{esc(pl["name"])} · {money(pl["price"])}</span></label>' for i, pl in enumerate(plans))
    body = f'''<section class="section tv-hero"><div class="container tv-hero-in">
  <div><span class="eyebrow">🌟 Giá thành viên, giao tận nhà theo đợt</span>
    <h1>{bv_nw(TV.get("headline", TV.get("title", "")))}</h1><p class="ebh-sub">{esc(TV.get("sub", ""))}</p>
    <a class="btn btn-lg btn-buy" href="#goi" data-cta="tv_hero">Xem 2 gói thành viên ↓</a></div>
  <img src="{pimg(TV.get("image", ""))}" alt="Bữa Ăn Dinh Dưỡng VitaGreen" width="520" height="520">
</div></section>
<section class="section" id="goi"><div class="container"><h2 class="sec-title">Chọn gói thành viên</h2><div class="tv-plans">{cards}</div>
  <p class="eb-disc center">So với mua lẻ 450.000đ / hộp (22.500đ một bữa). Bữa Ăn Dinh Dưỡng là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</p></div></section>
<section class="section bg-soft"><div class="container narrow"><h2 class="sec-title">Thành viên được gì?</h2><ul class="tv-perks">{perks}</ul></div></section>
<section class="section"><div class="container narrow"><h2 class="sec-title">Bắt đầu thế nào?</h2><ol class="tv-steps">{steps}</ol></div></section>
<section class="section bg-soft" id="dang-ky"><div class="container narrow">
  <div class="ebf card cnf" id="tvBox">
    <form id="tvForm" novalidate>
      <h2>🌟 Đăng ký thành viên</h2><p class="ebf-note">Để lại tên và số Zalo, chuyên viên gọi xác nhận trong ngày làm việc. Chưa thu tiền ở bước này.</p>
      <fieldset class="cn-chips"><legend>Gói anh/chị chọn</legend>{opts}</fieldset>
      <label>Họ và tên *<input name="name" required autocomplete="name" placeholder="Ví dụ: Nguyễn Thị Lan"></label>
      <label>Số điện thoại (Zalo) *<input name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="Ví dụ: 0912 345 678"></label>
      <label class="cn-ask">Ghi chú <small>(không bắt buộc)</small><textarea name="ask" rows="2" maxlength="400" placeholder="Ví dụ: nhà 2 người dùng, muốn giao vào cuối tuần"></textarea></label>
      <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn btn-lg btn-buy" type="submit">🌟 Gửi đăng ký</button>
      <p class="form-msg" role="status"></p>
      <p class="ebf-legal">Khi gửi, anh/chị đồng ý để {BRAND} gọi điện / nhắn Zalo xác nhận gói thành viên, theo <a href="/chinh-sach-bao-mat/" target="_blank">Chính sách bảo mật</a>.</p>
    </form>
    <div class="ebf-done" hidden><h2>✅ Đã nhận đăng ký!</h2><p class="ebf-note">Chuyên viên {BRAND} sẽ gọi cho anh/chị trong ngày làm việc. Cần gấp, gọi / Zalo {esc(SITE["hotline"])}.</p></div>
  </div>
</div></section>
<section class="section"><div class="container narrow"><h2 class="sec-title">Câu hỏi thường gặp</h2><div class="cn-faq">{faq}</div></div></section>'''
    return layout(TV_PATH, TV.get("title", "Thành viên"), TV.get("sub", "")[:158], body, og=pimg(TV.get("image", "")), body_class="page-ebook page-tv", noindex=bool(TV.get("draft")))


def hub_items():
    """3 cách bắt đầu miễn phí: quà cẩm nang, trò chơi 1 phút, ký cam kết (dải dưới hero trang chủ + /qua-tang/).
    s = mô tả dài (máy tính), m = 1 dòng ngắn (điện thoại + nút nổi Quà & Trò chơi) để khách biết bấm vào được gì (10/11/2026)."""
    if not IS_VI:
        return []
    out = []
    if CN_PATH:
        out.append({"k": "gift", "ic": "🎁", "eye": "Quà tặng miễn phí", "t": "Cẩm nang Sống khỏe chủ động", "s": "32 trang có sách nói: mâm cơm cân bằng, gạo lứt, vận động sau 45 tuổi. Đọc thử ngay, không cần đăng ký.", "m": "32 trang, có sách nói. Đọc thử ngay", "href": CN_READ, "btn": "Đọc thử miễn phí"})
    if QUIZ.get("questions"):
        out.append({"k": "quiz", "ic": "🖐", "eye": "Trò chơi 1 phút", "t": "Bạn còn mấy ngón tay?", "s": "10 câu về thói quen hằng ngày. Xem lối sống của bạn được mấy điểm.", "m": "10 câu, chấm điểm lối sống của bạn", "href": QUIZ_PATH, "btn": "Chơi ngay"})
    out.append({"k": "pledge", "ic": "🌱", "eye": "Hành trình 10 triệu người", "t": "Tôi chọn sống lành", "s": "Một lựa chọn nhỏ cho chính mình, nhận ảnh chứng nhận để chia sẻ.", "m": "Ghi tên, nhận ảnh chứng nhận để chia sẻ", "href": PLEDGE_PATH, "btn": "Tôi chọn sống lành"})
    return out


def gift_dock():
    """Nút nổi "🎁 Quà & Trò chơi" góc trái dưới (mọi trang, nhất là điện thoại) → bảng chọn từ dưới lên: cẩm nang, ebook, trò chơi, cam kết, nhóm Zalo.
    JS initGiftDock: đánh dấu món đã nhận / đã chơi / đã ký (localStorage), số trên nút = món chưa thử; ẩn ở giỏ hàng / thanh toán. (17/10/2026)"""
    if not IS_VI:
        return ""
    its = [(x["k"], x["ic"], x["t"], x["m"], x["href"]) for x in hub_items()]
    eb = SITE.get("ebook") or {}
    if ebook_href("x"):
        its.insert(1, ("ebook", "🦴", eb.get("title", "Ebook miễn phí").replace("Tặng ebook ", "Ebook "), "Ăn gì cho cơ xương khớp + video thực đơn 7 ngày.", eb["url"]))
    if not its:
        return ""
    rows = "".join(f'''<a class="gd-it" data-gd="{k}" href="{esc(h)}{"&" if "?" in h else "?"}tu=dock" data-cta="dock_{k}"{" data-cn-read" if k == "gift" else ""}><span class="gd-iic">{ic}</span><span class="gd-itx"><b>{esc(tt)}</b><small data-gd-sub>{esc(sub)}</small></span><em data-gd-st>{"Chơi" if k == "quiz" else "Ký" if k == "pledge" else "Đọc thử" if k == "gift" else "Nhận"} →</em></a>''' for k, ic, tt, sub, h in its)
    zg = f'<a class="gd-it gd-zalo" href="{ZALO_GATE}?tu=dock" data-cta="dock_zalo"><span class="gd-iic">👥</span><span class="gd-itx"><b>Nhóm Zalo “Sống khỏe cùng {BRAND}”</b><small>Thực đơn lành, ưu đãi thành viên, hỏi đáp mỗi ngày.</small></span><em>Vào →</em></a>' if SITE.get("zalo_group") else ""
    return f'''
<button class="gd-btn" id="gdBtn" type="button" aria-expanded="false" aria-controls="gdSheet" hidden><span class="gd-ic" aria-hidden="true">🎁</span><span class="gd-tx">Quà & Trò chơi</span><span class="gd-badge" data-gd-n hidden></span></button>
<div class="gd-sheet" id="gdSheet" hidden role="dialog" aria-modal="true" aria-labelledby="gdTitle"><div class="gd-box">
  <div class="gd-head"><div><b id="gdTitle">🎁 Miễn phí cho bạn</b><small>Quà tặng, trò chơi và hành trình sống lành</small></div><button type="button" class="gd-x" data-gd-close aria-label="Đóng">{I["close"]}</button></div>
  <div class="gd-list">{rows}{zg}</div>
</div></div>'''


ZALO_GATE = "/nhom-zalo/"
ZG_HARD = ["Bận, ít thời gian nấu", "Không biết nấu món gì", "Cả nhà chưa quen ăn lành", "Hay ăn ngoài", "Thèm đồ ngọt, đồ chiên", "Chưa biết bắt đầu từ đâu"]  # 💬 khảo sát ngắn ở cổng nhóm Zalo (04/12/2026): khó khăn khi ăn lành → CRM + trợ lý Zalo


def page_zalo_gate():
    """Cổng vào nhóm Zalo (/nhom-zalo/, link cố định trên QR, sách, web): khách để tên + số Zalo → CRM khách hỏi kênh "Nhóm Zalo (Website)" → mới hiện nút vào nhóm.
    Khách đã để số trước đó (tdl_lead) → 1 chạm vào nhóm. Quà chào mừng: cẩm nang. main.js initZaloGate. Nhóm đầy → đổi link ở /admin, link cổng giữ nguyên."""
    group = SITE.get("zalo_group", "")
    chips = "".join(f'<label class="cn-chip"><input type="checkbox" name="concern" value="{esc(c)}"><span>{esc(c)}</span></label>' for c in CN_CONCERNS)
    hard = "".join(f'<label class="cn-chip"><input type="checkbox" name="hard" value="{esc(c)}"><span>{esc(c)}</span></label>' for c in ZG_HARD)
    stat = next((c.get("stat") for c in SITE.get("community") or [] if c.get("url") == group and re.search(r"\d", c.get("stat", ""))), "")
    gift = f'<a class="btn btn-lg btn-ghost zg-gift" data-zg-gift href="{esc(CN.get("reader", ""))}" target="_blank" rel="noopener" data-cta="zalo_gate_gift">🎁 Mở quà chào mừng: cẩm nang Sống khỏe chủ động</a>' if CN_PATH else ""
    body = f'''<section class="section zg-page"><div class="container zg-in">
  <div class="zg-intro">
    <p class="join-eye">👥 Cộng đồng miễn phí{f" · {esc(stat)}" if stat else ""}</p>
    <h1 class="plg-h">Nhóm Zalo <span class="nw">Sống khỏe</span> <span class="nw">cùng {BRAND}</span></h1>
    <ul class="zg-ben"><li>🥗 Thực đơn lành, mẹo sống khỏe mỗi tuần</li><li>💬 Hỏi đáp trực tiếp với đội ngũ {BRAND}</li><li>🎯 Được nhắc thử thách 7 ngày sống lành</li><li>🎁 Ưu đãi riêng cho thành viên{f" + {esc(WEB_OFFER['gift_title'])}" if WEB_OFFER.get("gift_enabled") and WEB_OFFER.get("gift_title") else ""}</li>{"<li>📖 Quà chào mừng: cẩm nang “Sống khỏe chủ động” 32 trang, có sách nói</li>" if CN_PATH else ""}</ul>
  </div>
  <div class="ebf card cnf zg-card" id="zgBox" data-g="{esc(group)}">
    <div class="zg-quick" hidden>
      <h2>👋 Chào <span data-zg-name></span>!</h2>
      <p class="ebf-note">Anh/chị đã để số <b data-zg-phone></b> với {BRAND}. Bấm nút dưới đây để vào nhóm luôn.</p>
      <a class="btn btn-lg btn-zalo" data-zg-quick href="{esc(group)}" target="_blank" rel="noopener">👥 Vào nhóm Zalo ngay →</a>
      <button type="button" class="ebf-again" data-zg-other>Không phải tôi / dùng số khác</button>
    </div>
    <form id="zgForm" novalidate>
      <h2>Nhận link vào nhóm</h2>
      <p class="ebf-note">Để giữ nhóm toàn người thật, cùng quan tâm sống khỏe, anh/chị để lại tên và số Zalo nhé. Bấm xong là vào nhóm ngay.</p>
      <label>Họ và tên *<input name="name" required autocomplete="name" placeholder="Ví dụ: Nguyễn Thị Lan"></label>
      <label>Số điện thoại (Zalo) *<input name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="Ví dụ: 0912 345 678"></label>
      <fieldset class="cn-chips"><legend>Anh/chị quan tâm điều gì? <small>(không bắt buộc)</small></legend>{chips}</fieldset>
      <fieldset class="cn-chips"><legend>Điều gì khó nhất với anh/chị khi ăn lành? <small>(không bắt buộc)</small></legend>{hard}</fieldset>
      <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn btn-lg btn-zalo" type="submit">👥 Nhận link vào nhóm</button>
      <p class="form-msg" role="status"></p>
      <p class="ebf-legal">Khi bấm, anh/chị đồng ý để {BRAND} liên hệ qua điện thoại/Zalo để chào mừng, gửi tài liệu và tư vấn dinh dưỡng, theo <a href="/chinh-sach-bao-mat/" target="_blank">Chính sách bảo mật</a>. Các ô chọn chỉ dùng để gợi ý thực đơn, tài liệu đúng nhu cầu của anh/chị. Không chia sẻ thông tin cho bên thứ ba.</p>
    </form>
    <div class="ebf-done" hidden>
      <h2>✅ Xong rồi, mời anh/chị vào nhóm!</h2>
      <p class="ebf-note">Bấm nút để mở nhóm trong Zalo. Nhóm có bật duyệt thì đội ngũ {BRAND} sẽ duyệt trong ngày.</p>
      <a class="btn btn-lg btn-zalo" data-zg-join href="{esc(group)}" target="_blank" rel="noopener" data-cta="zalo_gate_join">👥 Vào nhóm Zalo ngay →</a>
      {wvc_box()}
      {gift}
    </div>
  </div>
</div></section>'''
    return layout(ZALO_GATE, f"Nhóm Zalo Sống khỏe cùng {BRAND}", f"Tham gia miễn phí nhóm Zalo Sống khỏe cùng {BRAND}: thực đơn lành, hỏi đáp với đội ngũ, ưu đãi thành viên và quà chào mừng.", body, body_class="page-zalo", noindex=True)


def hub_cards(medium):
    sep = lambda h: "&" if "?" in h else "?"
    return "".join(f'''<a class="hub-card hub-{x["k"]}" href="{esc(x["href"])}{sep(x["href"])}tu={medium}" data-cta="hub_{x["k"]}_{medium}"{" data-cn-read" if x["k"] == "gift" else ""}><span class="hub-ic" aria-hidden="true">{x["ic"]}</span>
<span class="hub-tx"><small>{esc(x["eye"])}</small><b>{esc(x["t"])}</b><span>{esc(x["s"])}</span><span class="hub-sm">{esc(x["m"])}</span></span><span class="hub-btn">{esc(x["btn"])} →</span></a>''' for x in hub_items())


def hub_strip(medium):
    """Dải nổi bật ngay dưới hero trang chủ: khách thấy ngay quà, trò chơi, lời cam kết."""
    if len(hub_items()) < 2:
        return ""
    return f'''<section class="section section-tight hub-sec"><div class="container">
  <p class="hub-head"><b>Bắt đầu sống lành từ hôm nay</b><span>3 cách bắt đầu, đều miễn phí</span></p>
  <div class="hub-grid">{hub_cards(medium)}</div>
</div></section>'''


def page_gifts():
    """Trang /qua-tang/: gom các quà tặng để khách chọn."""
    body = f'''<section class="section pt-2 gifts-page"><div class="container">
  <div class="gifts-head center"><span class="gifts-eye">🎁 Quà tặng sức khỏe miễn phí</span><h1>Chọn món quà anh/chị cần</h1>
  <p>Tài liệu do {BRAND} biên soạn, đọc ngay trên điện thoại. Chỉ cần để lại tên và số điện thoại.</p></div>
  <div class="gf-grid gf-n{len(gift_list())}">{gift_cards("qua_tang")}</div>
  {f'<div class="gifts-head center hub-more"><span class="gifts-eye">🎲 Thêm niềm vui sống lành</span><h2>Chơi thử, cùng mọi người chọn sống lành</h2></div><div class="hub-grid hub-n2">{hub_cards("qua_tang").split("</a>", 1)[1] if CN_PATH else hub_cards("qua_tang")}</div>' if IS_VI else ""}
  <p class="eb-disc center">Tài liệu tham khảo về dinh dưỡng và lối sống, không thay thế chẩn đoán hay tư vấn của bác sĩ.</p>
</div></section>'''
    return layout(GIFT_PATH, "Quà tặng sức khỏe miễn phí", f"Nhận miễn phí cẩm nang Sống khỏe chủ động và ebook Dinh Dưỡng cho Cơ Xương Khớp từ {BRAND}.", body, og=f"{CN_IMG}/og.jpg", body_class="page-gifts")


def benefits_banner():
    items = [("truck", t("Miễn phí ship"), tf("đơn từ {amount}", amount=money(SITE.get('free_ship_threshold')).replace(' ₫', 'đ')) if SITE.get("free_ship_threshold") else t("toàn quốc")), ("return", t("Đổi trả 7 ngày"), t("nếu lỗi NSX")), ("chat", t("Tư vấn"), t("tận tâm")), ("wallet", t("Thanh toán||banner"), t("tiện lợi"))]
    feats = "".join(f'<div class="bb-feat">{ic(i,"bb-ic")}<span>{a}<br><b>{b}</b></span></div>' for i, a, b in items)
    pills = "".join(f'<div class="bb-pill">{ic(i,"bb-pic")}<span>{a}<b>{b}</b></span></div>' for i, a, b in [
        ("leaf", t("Sản phẩm"), t("thuần tự nhiên")), ("shield", t("Nguồn gốc"), t("rõ ràng")), ("check", t("Kiểm nghiệm"), t("đầy đủ"))])
    return f'''<a class="benefit-banner" href="/san-pham/">
  <div class="bb-left">
    <img src="/assets/img/brand/logo.webp" alt="" class="bb-logo" width="{LOGO_W}" height="180" loading="lazy">
    <div class="bb-title"><span>{t("Sống lành")}</span><span>{t("để sống đáng")}</span></div>
    <p class="bb-sub">{t("Hệ sinh thái sản phẩm thực dưỡng chất lượng – lành mạnh – bền vững cho gia đình Việt")}</p>
    <div class="bb-pills">{pills}</div>
  </div>
  <div class="bb-mid">{"".join(f'<img src="{pimg(p["images"][0], True)}" alt="" width="480" height="480" loading="lazy">' for p in (lambda L: L[2:3] + L[1:2] + L[3:4] or L[:3])(home_products()))}</div>
  <div class="bb-right">{feats}</div>
</a>'''


# ---------------------------------------------------------------- pages
def yt_id(url):
    m = re.search(r"(?:youtu\.be/|v=|embed/|shorts/)([\w-]{11})", url or "")
    return m.group(1) if m else ""


def bv_info():
    """Video thương hiệu (data/site.json → brand_video, /admin → Cài đặt): id YouTube, chữ, ảnh bìa, thời lượng "2:09" (từ PT2M9S)."""
    bv = SITE.get("brand_video") or {}
    vid = yt_id(bv.get("youtube"))
    if not vid:
        return None
    m = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", bv.get("duration") or "")
    dur = ""
    if m and any(m.groups()):
        h, mi, se = (int(x or 0) for x in m.groups())
        dur = f"{h}:{mi:02d}:{se:02d}" if h else f"{mi}:{se:02d}"
    return {"vid": vid, "title": bv.get("title", ""), "cap": bv.get("caption", ""), "hook": bv.get("hook", ""), "dur": dur,
            "img": bv.get("image") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg", "bubble": bv.get("bubble", True) is not False, "hero": bv.get("hero_button", True) is not False}


def bv_nw(text):
    """Câu gợi tò mò: giữ các cụm có nghĩa trên cùng 1 dòng (không ngắt "đồng / hành", "Thực Dưỡng / Lành")."""
    h = esc(text)
    for x in ("Thực Dưỡng Lành", "đồng hành", "lâu dài", "khắt khe", "nghệ sĩ", "Vì sao", "Giải Mã Dinh Dưỡng:", "5 bài học", "khoẻ cả nhà"):
        h = h.replace(x, f'<span class="nw">{x}</span>')
    return h


def bv_frame(v, where, lazy=True):
    """Khung video dọc (ảnh bìa + nút ▶ + nhãn thời lượng). data-from = vị trí trên trang, để đo khách bấm xem ở chỗ nào (main.js → sự kiện bv_<vị trí>)."""
    lz = ' loading="lazy"' if lazy else ""
    return (f'<div class="v-frame bv-frame" data-yt="{v["vid"]}" data-from="{where}" data-title="{esc(v["title"])}"><img src="{esc(v["img"])}" alt="{esc(v["title"])}"{lz} width="540" height="960">'
            f'<button class="v-play bv-play" aria-label="{t("Phát video:")} {esc(v["title"])}">{I["play"]}</button>'
            + (f'<span class="bv-dur">{I["play"]}{v["dur"]}</span>' if v["dur"] else "") + "</div>")


def brand_video(where="bottom"):
    """Video thương hiệu (YouTube): chỉ hiện ảnh bìa, bấm mới tải YouTube (nhẹ trang, không cookie trước khi xem)."""
    v = bv_info()
    if not v:
        return "", None
    vid, title, cap = v["vid"], v["title"], v["cap"]
    dd = " · " + v["dur"] if v["dur"] else ""
    head = f'<b class="bv-hook">{bv_nw(v["hook"])}</b><span class="bv-sub">{esc(title)}</span>' if v["hook"] else f"<b>{esc(title)}</b>"
    html = f'''<figure class="bv">
  {bv_frame(v, where)}
  <figcaption class="bv-text"><span class="bv-kicker">{t("Câu chuyện đồng hành")}{dd}</span>{head}{f"<p>{esc(cap)}</p>" if cap else ""}<a class="bv-yt" href="https://www.youtube.com/watch?v={vid}" target="_blank" rel="noopener">{t("Xem trên YouTube ↗")}</a></figcaption>
</figure>'''
    img = v["img"]
    ld = {"@context": "https://schema.org", "@type": "VideoObject", "name": title, "description": cap or title,
          "thumbnailUrl": [(DOMAIN + img) if img.startswith("/") else img], "uploadDate": (SITE.get("brand_video") or {}).get("upload_date") or "2026-08-18",
          "embedUrl": f"https://www.youtube-nocookie.com/embed/{vid}", "contentUrl": f"https://www.youtube.com/watch?v={vid}"}
    if (SITE.get("brand_video") or {}).get("duration"):
        ld["duration"] = SITE["brand_video"]["duration"]
    return html, ld


def bv_hero_btn():
    """Nút "▶ Xem câu chuyện" ở khối đầu trang chủ ("Chúng tôi có một ước mơ"): bấm mở video giữa màn hình (khung #bvModal)."""
    v = bv_info()
    if not v or not v["hero"]:
        return ""
    dd = " · " + v["dur"] if v["dur"] else ""
    return (f'<button type="button" class="hero-vid" data-bv-open="hero"><span class="hv-th"><img src="{esc(v["img"])}" alt="" width="54" height="54">{I["play"]}</span>'
            f'<span class="hv-tx"><b>{t("Xem câu chuyện đồng hành")}</b><small>{"Video " + v["dur"] + " · " if v["dur"] else ""}{esc(v["title"].split(":")[0])}</small></span></button>')


def bv_float():
    """Khung xem video giữa màn hình + bong bóng video tròn góc trái dưới (trang chủ, Giới thiệu, bài viết).
    main.js initBrandVideo: bong bóng hiện sau vài giây, ẩn khi thông báo cookie đang mở hoặc khung video trên trang đang trong màn hình;
    khách bấm × → ẩn 3 ngày; đã xem video → ẩn 30 ngày. (18/10/2026)"""
    v = bv_info()
    if not v:
        return ""
    dd = " · " + v["dur"] if v["dur"] else ""
    bub = (f'<div class="bvb" id="bvBubble" hidden><button type="button" class="bvb-main" data-bv-open="bubble" aria-label="{t("Xem video:")} {esc(v["title"])}">'
           f'<span class="bvb-ring"><img src="{esc(v["img"])}" alt="" width="80" height="80" loading="lazy"></span><span class="bvb-tag">{I["play"]}{v["dur"] or t("Xem")}</span>'
           f'<span class="bvb-tx"><b>{t("Câu chuyện đồng hành")}</b><small>{t("Bấm để xem")}{dd}</small></span></button>'
           f'<button type="button" class="bvb-x" data-bv-hide aria-label="{t("Ẩn video")}">{I["close"]}</button></div>') if v["bubble"] else ""
    return f'''<div class="bvm" id="bvModal" hidden role="dialog" aria-modal="true" aria-label="{esc(v["title"])}"><div class="bvm-box">
  <button type="button" class="bvm-x" data-bv-close aria-label="{t("Đóng video")}">{I["close"]}</button>
  {bv_frame(v, "modal")}
  <p class="bvm-cap"><b>{bv_nw(v["hook"] or v["title"])}</b></p>
</div></div>{bub}'''


def page_home():
    # Hero tĩnh: 1 thông điệp + lời mời bắt đầu (Cài đặt → Trang chủ). Các slide cũ thành băng chuyền sản phẩm bên dưới.
    hh = HOME.get("hero") or {}
    hp = PROD_BY.get(hh.get("product") or "")
    h_url = f'/san-pham/{hp["slug"]}/' if hp else "/san-pham/"
    h_buy = f' data-buy-now="{hp["slug"]}"' if hp and hp.get("price") is not None else ""  # bấm là mở Đặt hàng nhanh, không phải sang trang sản phẩm
    h_img = img_url(hh.get("image") or (hp["images"][0] if hp else "/assets/img/brand/og-image.jpg"), 1000)
    h_title = md_inline(esc(hh.get("title") or BRAND).replace("&#x27;", "'"))
    h_cta = esc(hh.get("cta") or t("Mua ngay")) + (f' – {money(hp["price"]).replace(" ₫", "đ")}' if hp and hp.get("price") else "")
    # dòng tin cậy dưới nút (Cài đặt → Trang chủ → Dòng tin cậy): mỗi ý ghi rõ áp dụng cho sản phẩm nào và dẫn tới bằng chứng
    h_trust = "".join(f'<li>{ic("check", "ht-ic")}' + (f'<a href="{esc(x["url"])}" data-cta="hero_trust">{esc(x["text"])}</a>' if x.get("url") else esc(x["text"])) + "</li>" for x in (hh.get("trust") or []) if x.get("text"))
    h_trust = f'<ul class="hero-trust" aria-label="{t("Cam kết chất lượng")}">{h_trust}</ul>' if h_trust else ""
    hero = f'''<section class="hero hero-static">
  <div class="hero-deco" aria-hidden="true"></div>
  <div class="container slide-in">
    <div class="slide-text">{f'<span class="eyebrow">{esc(hh["eyebrow"])}</span>' if hh.get("eyebrow") else ""}<h1 class="slide-title">{h_title}</h1>{f'<p>{esc(hh["sub"])}</p>' if hh.get("sub") else ""}
      <div class="slide-cta hero-cta"><a class="btn btn-lg" href="{h_url}"{h_buy} data-cta="hero_main">{h_cta}</a><a class="btn btn-lg btn-ghost hero-all" href="/san-pham/" data-cta="hero_all">{t("Xem tất cả sản phẩm")}</a></div>{h_trust}</div>
    <div class="slide-media"><a href="{h_url}" tabindex="-1"><img src="{h_img}" alt="{esc(hp["name"] if hp else BRAND)}" width="1000" height="1000" fetchpriority="high"></a></div>
  </div>
</section>'''
    rail = ""
    for sd in HOME.get("slides", []):
        slug = sd.get("product") or ""
        href = f"/san-pham/{slug}/" if slug in PROD_BY else "/san-pham/"
        st = md_inline(esc(sd.get("title", "")).replace("&#x27;", "'"))
        rail += f'''<article class="rl-card"><a class="rl-media" href="{href}"><img src="{img_url(sd.get("image"), 600)}" alt="{esc(strip_tags(st))}" width="600" height="600" loading="lazy"></a>
<div class="rl-body">{f'<span class="rl-eye">{esc(sd["eyebrow"])}</span>' if sd.get("eyebrow") else ""}<h3><a href="{href}">{st}</a></h3><p>{esc(sd.get("subtitle", ""))}</p><a class="btn btn-sm" href="{href}">{t("Xem sản phẩm")}</a></div></article>'''
    rail_html = f'''<section class="section pt-0"><div class="container">
  <div class="rl-head"><h2 class="sec-title">{tf("Nổi bật tại {brand}", brand=BRAND)}</h2><div class="rl-nav"><button type="button" data-rail="-1" aria-label="{t("Xem trước")}">{I["left"]}</button><button type="button" data-rail="1" aria-label="{t("Xem tiếp")}">{I["right"]}</button></div></div>
  <div class="rail" data-rail-box>{rail}</div>
</div></section>''' if rail else ""

    cats = [(t("Toàn bộ sản phẩm"), "/san-pham/", None)] + ([(t("Khuyến Mãi"), "/khuyen-mai/", "sale")] if HAS_SALE else []) + [(c["name"], f"/danh-muc/{c['slug']}/", c["image"]) for c in CATS]
    cat_html = ""
    for name, href, image in cats:
        if image is None:
            media = '<div class="cat-stack">' + "".join(f'<img src="{pimg(p["images"][0], True)}" alt="" width="480" height="480" loading="lazy">' for p in PRODUCTS[:3]) + "</div>"
        elif image == "sale":
            media = f'<div class="cat-sale"><span>%</span></div>'
        else:
            media = f'<img src="{pimg(image, True)}" alt="" width="480" height="480" loading="lazy">'
        cat_html += f'<a class="cat-card" href="{href}"><div class="cat-media">{media}</div><span>{esc(name)}</span></a>'

    featured = [p for p in home_products() if not p.get("combo")][:8]

    posts = sorted(POSTS["posts"], key=lambda x: x["date"], reverse=True)[:3]
    post_cards = "".join(post_card(p) for p in posts)

    videos = [("feedback-le-sy-phuc", t("Anh Lê Sỹ Phúc"), t("GĐ Chi nhánh VPBank Kim Mã, Hà Nội")),
              ("feedback-vu-tan", t("Anh Vũ Tân"), t("Giám đốc văn phòng bảo hiểm – Khâm Thiên, Hà Nội")),
              ("feedback-khach-hang-3", t("Khách hàng tin dùng"), t("Chia sẻ trải nghiệm sản phẩm"))]
    vid = "".join(f'''<figure class="v-card"><div class="v-frame" data-video="/assets/video/{v}.mp4"><img src="/assets/img/brand/{v}.webp" alt="{tf("Video cảm nhận của {name}", name=esc(n))}" loading="lazy" width="480" height="854"><button class="v-play" aria-label="{t("Phát video")}">{I["play"]}</button></div><figcaption><b>{esc(n)}</b><span>{esc(r)}</span></figcaption></figure>''' for v, n, r in videos)
    bv_ld = brand_video()[1]  # trang chủ: video câu chuyện đã ở khối Câu chuyện (giữa trang) → bỏ bản lặp ở "Khách hàng nói gì" (18/10/2026), giữ dữ liệu VideoObject cho Google
    bvi = bv_info()  # khối Câu chuyện thương hiệu: có video thì thay ảnh tách trà bằng video (khách đang đọc câu chuyện → bấm xem ngay)
    story_media = (f'<div class="story-media story-vid">{bv_frame(bvi, "story")}<p class="sv-cap"><b>{bv_nw(bvi["hook"] or bvi["title"])}</b></p></div>' if bvi else
                   f'<div class="story-media"><img src="/assets/img/brand/story-tea.webp" alt="{t("Tách trà thảo mộc Thực Dưỡng Lành")}" loading="lazy" width="1200" height="1200"></div>')
    fb = "".join(f'<a class="fb-item" href="/assets/img/brand/feedback-{i}.webp" data-lightbox="fb"><img src="{img_url(f"/assets/img/brand/feedback-{i}.webp", 480)}" alt="{tf("Ảnh chụp tin nhắn phản hồi của khách hàng {i}", i=i)}" loading="lazy" decoding="async" width="480" height="480"></a>' for i in (2, 3, 4))  # ảnh nhỏ (~25KB) để kịp hiện khi cuộn tới. 04/12/2026 bỏ ảnh 1, 5 (câu khách nói "khỏi bệnh / hết trào ngược" trái luật nội dung), ảnh 2, 4 đã che tên + địa chỉ

    tags = ["Dinh dưỡng từ hạt", "Sữa hạt Curcumin", "Fucoidan", "Bữa ăn dinh dưỡng", "Trà chè vằng", "Đinh lăng", "Trà thảo mộc hòa tan", "Ruốc chay", "Rong biển", "Xì dầu lên men", "Ngưu bàng", "Thực dưỡng", "Thuần chay", "Đạm thực vật", "Không đường tinh luyện"]
    from urllib.parse import quote
    tag_html = "".join(f'<a href="/tim-kiem/?q={quote(x)}">{esc(x)}</a>' for x in tags) if IS_VI else ""  # từ khoá tìm kiếm tiếng Việt

    story_h = tf('Câu chuyện {brand}<br>Hành trình <span class="hl">10 triệu</span> người Việt sống lành', brand=BRAND)
    fb_h = tf('Khách hàng nói gì<br><span class="accent">về {brand}</span>', brand=BRAND)
    blog_html = f'''<section class="section bg-soft"><div class="container">
  <h2 class="sec-title big">{t("Góc Sống Lành")}<br><span class="accent">{BRAND}</span></h2>
  <div class="post-grid">{post_cards}</div>
  <div class="center mt-2"><a class="btn btn-outline" href="/goc-song-lanh/">{t("Xem tất cả bài viết")}</a></div>
</div></section>''' if post_cards else ""
    seo_p2 = tf('Mỗi sản phẩm tại {brand} đều được sản xuất tại nhà máy đạt chuẩn (GMP, ISO 22000, HACCP tùy dòng sản phẩm), có kiểm nghiệm chất lượng và thông tin thành phần công khai: từ <a href="/san-pham/bua-an-dinh-duong-vitagreen/">Bữa Ăn Dinh Dưỡng VitaGreen</a>, <a href="/san-pham/dinh-duong-tu-hat-va-curcumin/">Dinh Dưỡng Từ Hạt Và Curcumin</a>, <a href="/san-pham/tra-hoa-tan-dilvang-dinh-lang-che-vang/">Trà Hòa Tan DILVANG</a> đến <a href="/san-pham/ruoc-rong-bien-vi-suon-non/">Ruốc Rong Biển Vị Sườn Non</a> và <a href="/san-pham/xi-dau-2s-do-den-nguu-bang/">Xì Dầu 2S Đỗ Đen Ngưu Bàng</a>.', brand=BRAND)
    seo_p4 = tf('Đặt hàng dễ dàng ngay trên website, giao hàng toàn quốc, kiểm tra hàng trước khi thanh toán. Đội ngũ tư vấn luôn sẵn sàng hỗ trợ qua hotline <a href="tel:{tel}">{hotline}</a> và Zalo. Thông tin khách hàng được bảo mật theo <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>.', tel=tel(SITE["hotline"]), hotline=esc(SITE["hotline"]))
    brochure_btn = f'<a class="btn btn-lg btn-ghost" href="{BR_PATH}">📖 Đọc hồ sơ thương hiệu</a>' if BROCHURE else ""
    tag_box = f'<div class="tag-cloud">{tag_html}</div>' if tag_html else ""
    # Khối niềm tin đứng đầu trang: trả lời "vì sao" trước khi nói đến sản phẩm (câu treo ở văn phòng) + lời mời đồng hành
    join_btn = f'<a class="blf-btn blf-btn2" href="#dong-hanh" data-cta="belief_join">{t("Cùng đồng hành")} ↓</a>' if SITE.get("community") else ""  # bản EN chưa có khối cộng đồng
    def nw(s, *parts):
        """Giữ các cụm có nghĩa trên cùng 1 dòng (không ngắt "cách / ăn", "Thực Dưỡng / Lành"). Cụm không có trong câu (bản dịch) thì bỏ qua."""
        for x in parts:
            s = s.replace(x, f'<span class="nw">{x}</span>', 1)
        return s
    blf_q = nw(tf("Chúng tôi mơ một ngày {brand} không chỉ là cách ăn — mà là cách sống.", brand=BRAND), "Chúng tôi mơ một ngày", BRAND, "không chỉ là cách ăn —", "mà là cách sống.")
    blf_em = nw(t("Đủ sâu, đủ chậm và đủ thương."), "Đủ sâu,", "đủ chậm", "và đủ thương.")
    blf_join = nw(t("Mời bạn cùng chúng tôi trên hành trình giúp <b>10 triệu người Việt</b> sống khỏe hơn."), "Mời bạn", "cùng chúng tôi", "trên hành trình", "<b>10 triệu người Việt</b>", "sống khỏe hơn.")
    belief = f'''<section class="blf"><div class="container blf-in">
  <h2 class="blf-eye">{t("Chúng tôi có một ước mơ")}</h2>
  <blockquote class="blf-q"><p>{blf_q}<em>{blf_em}</em></p></blockquote>
  <p class="blf-join">{blf_join}</p>
  <div class="blf-acts"><a class="blf-btn" href="{lp("/san-pham/")}" data-cta="belief_shop">{t("Xem sản phẩm")} →</a>{join_btn}<a class="blf-link" href="/gioi-thieu/" data-cta="belief_story">{t("Đọc câu chuyện của chúng tôi")} →</a></div>{bv_hero_btn()}
</div></section>'''
    lc_bar = '<div class="lc-bar" id="lcBar" hidden></div>' if IS_VI else ""  # 🌐 lời chúc mỗi ngày cho khách (19/11/2026, main.js initLc)
    body = f'''{tet_home()}{lc_bar}{belief}
{hero}{bv_float()}
{hub_strip("home_top")}
{needs_html()}
<section class="section section-tight"><div class="container">{benefits_banner()}{gifts_block("home")}</div></section>

<section class="section"><div class="container">
  <h2 class="sec-title">{t("Danh mục sản phẩm")}</h2>
  <div class="cat-grid">{cat_html}</div>
</div></section>
{rail_html}

{combos_home()}
<section class="section pt-0"><div class="container">
  <h2 class="sec-title">{t("Sản phẩm được yêu thích nhất")}</h2>
  {grid([x for x in featured if not x.get("combo")], "p-grid p-grid-feature")}
  <p class="sec-note">{tf("Các dòng sản phẩm được nhiều khách hàng của {brand} tin dùng.", brand=BRAND)}</p>
</div></section>

<section class="section bg-soft center-intro"><div class="container narrow">
  <h2 class="brand-title">{BRAND}</h2>
  <h3 class="brand-sub">{esc(SITE["slogan"])}</h3>
  <p>{tf("Ra đời từ câu hỏi chưa kịp có lời đáp: <i>“Giá như mình chăm sóc tốt hơn…”</i>, {brand} – thương hiệu của Công ty VitaGreen Nutrition – được xây dựng trên triết lý <b>Sống xanh – sống lành – sống có giá trị</b>. Chúng tôi mang đến những sản phẩm dinh dưỡng từ hạt, thảo mộc và thực vật Việt Nam với nguồn gốc rõ ràng, giúp người Việt sống khỏe từ <b>THÂN</b> đến <b>TÂM</b>.", brand=BRAND)}</p>
</div></section>

<section class="section"><div class="container story">
  <div class="story-text">
    <h2 class="story-title">{story_h}</h2>
    <p>{t("Sau khi một người thân ra đi đột ngột, không kịp lời tạm biệt, cùng lúc hàng loạt vụ thực phẩm kém chất lượng vỡ lở, những người sáng lập nhận ra: <i>“Ai rồi cũng sẽ đến lúc rời khỏi cuộc đời này. Và nếu ngày mai là ngày cuối, mình đã sống xứng đáng và trọn vẹn chưa?”</i>")}</p>
    <p>{tf("{brand} ra đời không chỉ để bán sản phẩm – mà là lời xin lỗi muộn với những người ta không kịp chăm sóc, lời hứa sớm với những người ta vẫn còn được đồng hành, và lời cam kết với chính mình: <b>“Tôi chọn sống lành – để sống đáng.”</b>", brand=BRAND)}</p>
    <div class="slide-cta"><a class="btn btn-lg" href="/gioi-thieu/">{t("Xem thêm")}</a>{brochure_btn}</div>
  </div>
  {story_media}
</div></section>
{home_origin()}
<section class="parallax" style="background-image:url('/assets/img/brand/parallax-tea.webp')"><div class="container"><h2>{t("Dưỡng Thân – Tâm An<br>Bền Sức Khoẻ")}</h2></div></section>

<section class="section" id="khach-noi"><div class="container">
  <h2 class="sec-title big">{fb_h}</h2>
  <div class="v-grid">{vid}</div>
  <div class="fb-strip">{fb}</div>
</div></section>

{community_html(h_url, h_buy)}
{blog_html}

<section class="section seo-block"><div class="container">
  <h2 class="seo-h">{tf("{brand} – Dinh Dưỡng Thuần Tự Nhiên", brand=BRAND)}</h2>
  <div class="readmore" data-readmore>
    <p>{tf("<b>Thucduonglanh.vn</b> là website chính thức của thương hiệu {brand} thuộc {company}, nơi cung cấp các sản phẩm dinh dưỡng từ hạt, trà thảo mộc và thực phẩm thuần chay có nguồn gốc rõ ràng, hồ sơ công bố đầy đủ.", brand=BRAND, company=esc(SITE["company"].title()) if IS_VI else "VitaGreen Nutrition")}</p>
    <h3>{t("SẢN PHẨM CHÍNH HÃNG, NGUỒN GỐC MINH BẠCH")}</h3>
    <p>{seo_p2}</p>
    <h3>{t("SỐNG LÀNH TỪ TRONG GỐC")}</h3>
    <p>{tf("Với triết lý <i>“Sống xanh – sống lành – sống có giá trị”</i>, {brand} không chỉ mang đến sản phẩm mà còn lan tỏa lối sống lành mạnh – tỉnh thức – đầy yêu thương: ăn thuận tự nhiên, sống chậm, biết ơn và gieo điều lành mỗi ngày.", brand=BRAND)}</p>
    <h3>{t("MUA SẮM ONLINE AN TOÀN, TIỆN LỢI")}</h3>
    <p>{seo_p4}</p>
  </div>
  <button class="btn btn-sm btn-outline readmore-btn" data-readmore-btn>{t("Xem thêm")}</button>
  {tag_box}
</div></section>'''
    org = org_ld()
    web = {"@context": "https://schema.org", "@type": "WebSite", "name": BRAND, "url": DOMAIN,
           "potentialAction": {"@type": "SearchAction", "target": DOMAIN + "/tim-kiem/?q={search_term_string}", "query-input": "required name=search_term_string"}}
    return layout("/", f"{BRAND} – {SITE['tagline']}", t("Thực Dưỡng Lành – dinh dưỡng từ hạt, trà thảo mộc và thực phẩm thuần chay chính hãng, nguồn gốc rõ ràng. Giao hàng toàn quốc. Hotline ") + SITE["hotline"],
                  body, jsonld=[org, web] + ([bv_ld] if bv_ld else []), body_class="home", preload=h_img)


def org_ld():
    """Thông tin doanh nghiệp cho Google / công cụ AI: tên, tên khác, pháp nhân, MST, liên hệ, mạng xã hội – lấy từ data/site.json."""
    d = (SITE.get("tax_date") or "").split("/")
    org = {"@context": "https://schema.org", "@type": "Organization", "@id": DOMAIN + "/#org", "name": BRAND,
           "alternateName": ["Thuc Duong Lanh", "VitaGreen Nutrition"], "legalName": SITE["company"], "url": DOMAIN,
           "logo": DOMAIN + "/assets/img/brand/logo@2x.png", "image": DOMAIN + "/assets/img/brand/og-image.jpg",
           "description": t("Thực Dưỡng Lành (VitaGreen Nutrition) – thương hiệu dinh dưỡng từ hạt, trà thảo mộc và thực phẩm thuần chay có hồ sơ công bố rõ ràng, giao hàng toàn quốc."),
           "slogan": SITE.get("slogan") or None, "email": SITE["email"], "telephone": SITE["hotline"],
           "taxID": SITE.get("tax_code") or None, "foundingDate": f"{d[2]}-{d[1]}-{d[0]}" if len(d) == 3 else None,
           "address": {"@type": "PostalAddress", "streetAddress": SITE["address"], "addressLocality": "Gia Lâm", "addressRegion": "Hà Nội", "addressCountry": "VN"},
           "contactPoint": {"@type": "ContactPoint", "telephone": SITE["hotline"], "contactType": "customer service", "areaServed": "VN", "availableLanguage": ["vi"]},
           "sameAs": [u for u in SITE["socials"].values() if u]}
    return {k: v for k, v in org.items() if v}


def community_html(start_url="/san-pham/", buy=""):
    """Lời mời đồng hành (#dong-hanh, nút ở khối Chúng tôi có một ước mơ dẫn tới): các kênh cộng đồng + bắt đầu 10 ngày."""
    items = [dict(c, url=f"{ZALO_GATE}?tu=dong_hanh") if SITE.get("zalo_group") and c.get("url") == SITE["zalo_group"] else c for c in (SITE.get("community") or [])]  # nhóm Zalo: qua cổng để lại số trước
    if not items:
        return ""
    cards = "".join(f'''<article class="cm-card"><a class="cm-media" href="{esc(c["url"])}" target="_blank" rel="noopener" data-cta="join_{i}"><img src="{esc(img_url(c["image"], 600))}" alt="{esc(c["name"])}" loading="lazy" width="600" height="600"><span class="cm-stat">{esc(c.get("stat",""))}</span></a>
<h3><a href="{esc(c["url"])}" target="_blank" rel="noopener">{esc(c["name"])}</a></h3><p>{esc(c.get("desc",""))}</p><a class="more" href="{esc(c["url"])}" target="_blank" rel="noopener">{t("Tham gia ngay")} {I["right"]}</a></article>''' for i, c in enumerate(items))
    # tổng số người theo dõi lấy từ ô "stat" (98.000+ …), làm tròn xuống chục nghìn để không nói quá
    total = sum(int(re.sub(r"\D", "", m)) for c in items for m in re.findall(r"\d[\d.]*", c.get("stat", "")[:12]))
    total = total // 10000 * 10000
    sub = tf("Hơn <b>{n}</b> người đang theo dõi {brand} trên các kênh. Chọn một nơi để cùng sống lành mỗi ngày, hoàn toàn miễn phí.", n=f"{total:,}".replace(",", "."), brand=BRAND) if total >= 10000 else t("Chọn một nơi để cùng sống lành mỗi ngày, hoàn toàn miễn phí.")
    quiz_btn = f'<a class="btn btn-lg btn-ghost" href="{QUIZ_PATH}" data-cta="join_quiz">🖐 Chơi thử: Bạn còn mấy ngón tay?</a>' if IS_VI and QUIZ.get("questions") else ""
    pledge_btn = f'<a class="btn btn-lg" href="{PLEDGE_PATH}" data-cta="join_pledge">🌱 {t("Tôi chọn sống lành")}</a>' if IS_VI else ""
    return f'''<section class="section join" id="dong-hanh"><div class="container">
  <p class="join-eye">{t("Lời mời đồng hành")}</p>
  <h2 class="sec-title big">{t("Cùng chúng tôi đi hành trình")}<br><span class="accent">{t("10 triệu người Việt sống khỏe hơn")}</span></h2>
  <p class="join-sub">{sub}</p>
  {journey_counter()}
  {wall_strip()}
  {journey_map()}
  <div class="cm-grid">{cards}</div>
  <div class="join-self"><p>{t("Hoặc bắt đầu từ chính mình, từ hôm nay:")}</p><div class="join-btns">{pledge_btn}{quiz_btn}<a class="btn btn-lg{" btn-ghost" if pledge_btn else ""}" href="{start_url}"{buy} data-cta="join_start">{t("Bắt đầu 10 ngày sống lành")}</a></div></div>
</div></section>'''


PLEDGE_PATH = "/toi-chon-song-lanh/"  # trước 23/10/2026 là /cam-ket-song-lanh/ (_redirects chuyển 301 sang đây)
PLEDGE_ITEMS = ["Ăn chậm hơn, chọn bữa ăn lành hơn cho mình và gia đình.",
                "Lắng nghe cơ thể: ngủ đủ, uống đủ nước, vận động mỗi ngày.",
                "Chăm sóc sớm hơn những người mình thương."]


_JR = None
def journey_now():
    """Số hành trình lúc build (api /api/journey), để ghi sẵn vào HTML: bot tìm kiếm và khách mạng chậm thấy số thật thay vì 0.
    Lỗi mạng / chưa có api thì trả {} → giữ như cũ (khối ẩn tới khi main.js lấy được số)."""
    global _JR
    if _JR is None:
        _JR = {}
        api = SITE.get("api_endpoint") or ""
        if api.endswith("/api"):
            try:
                from urllib.request import urlopen, Request
                req = Request(api + "/journey", headers={"User-Agent": "Mozilla/5.0 (tdl-build)", "Origin": "https://thucduonglanh.vn"})
                j = json.loads(urlopen(req, timeout=6).read().decode("utf-8"))
                if j.get("ok") and j.get("total"):
                    _JR = j
            except Exception as e:
                print("  (bỏ qua số hành trình lúc build:", e, ")")
    return _JR


def journey_counter():
    """Bộ đếm hành trình 10 triệu người: số thật lấy từ api /api/journey (khách đã mua + lời cam kết).
    Lúc build ghi sẵn số làm tròn xuống trăm (vd 8.000) → main.js đếm tiếp lên số mới nhất; build không lấy được số thì khối ẩn như cũ."""
    if not IS_VI:
        return ""
    j = journey_now()
    vn = lambda n: f"{int(n):,}".replace(",", ".")
    tot = j.get("total", 0) // 100 * 100
    buy = j.get("buyers", 0) // 100 * 100
    return f'''<div class="jr" data-jr{"" if tot else " hidden"}><p class="jr-num"><b data-jr-total{f' data-from="{tot}"' if tot else ""}>{vn(tot) + "+" if tot else "0"}</b><span>người đã cùng Thực Dưỡng Lành sống lành</span></p>
<p class="jr-meta"><span data-jr-buyers>{vn(buy) + "+" if buy else ""}</span> khách hàng tin dùng<span data-jr-pl hidden> · <span data-jr-pledges></span> người chọn sống lành</span> · Mục tiêu <b>10.000.000</b> người Việt</p></div>'''


def journey_map(on_pledge=False):
    """Bản đồ hành trình (23/10/2026): 34 tỉnh mới + Hoàng Sa, Trường Sa (assets/img/ban-do-34-tinh.svg, dựng từ ranh giới hành chính 2025).
    Tỉnh có người đồng hành (khách đã mua + người bấm "Tôi chọn sống lành") được tô xanh đậm dần theo số người và cắm ghim; số lấy từ api /api/journey (ô prov).
    main.js initJourneyMap: chỉ tải hình khi khách cuộn gần tới; lỗi mạng thì khối tự ẩn."""
    if not IS_VI:
        return ""
    legend = "".join(f'<li><i class="jm-l{i}"></i>{t}</li>' for i, t in enumerate(["Chưa có", "1–9", "10–49", "50–199", "200–999", "1.000+"]))
    return f'''<div class="jm" id="ban-do" data-jm data-src="/assets/img/ban-do-34-tinh.svg?v={VERSION}" hidden>
  <div class="jm-map"><div class="jm-svg" data-jm-svg></div><div class="jm-tip" data-jm-tip hidden></div></div>
  <div class="jm-head">
    <p class="jm-eye">Bản đồ hành trình</p>
    <p class="jm-big">Đã có mặt ở <b data-jm-n>{min(34, len([v for v in (journey_now().get("prov") or {}).values() if v]))}</b><span>/34 tỉnh, thành phố</span></p>
    <div class="jm-bar"><i data-jm-bar></i></div>
    <p class="jm-me" data-jm-me hidden></p>
  </div>
  <div class="jm-side">
    <p class="jm-h">Nơi có nhiều người đồng hành nhất</p>
    <ol class="jm-top" data-jm-top></ol>
    <p class="jm-wait" data-jm-wait hidden></p>
    <div class="jm-cta"><a class="btn btn-lg" href="{"#chon-song-lanh" if on_pledge else PLEDGE_PATH}" data-cta="map_pledge">🌱 Tôi chọn sống lành</a><p>Cùng đồng hành với {BRAND} và thắp sáng tỉnh của bạn <span class="nw">trên bản đồ</span></p></div>
    <ul class="jm-legend" aria-label="Chú thích màu: số người đồng hành">{legend}</ul>
    <p class="jm-note">Người đồng hành = khách hàng đã tin dùng + người đã chọn sống lành trên website. Chạm vào một tỉnh để xem số người. Bản đồ 34 tỉnh, thành phố theo địa giới hành chính mới.</p>
  </div>
</div>'''


def page_pledge():
    """Trang /toi-chon-song-lanh/ (23/10/2026 đổi từ "lời cam kết" sang "Tôi chọn sống lành" cho nhẹ nhàng, dễ tham gia) → ảnh chứng nhận để chia sẻ (main.js initPledge, api journey.js)."""
    items = "".join(f"<li>{esc(x)}</li>" for x in PLEDGE_ITEMS)
    # ô gõ tìm tỉnh (main.js initProvPick): [tên mới, tên gọi khác]. Gõ tên tỉnh cũ (Nam Định, Bình Dương…) vẫn ra tỉnh mới sau sáp nhập 07/2025
    # [tên mới, tên khác, 1 = tỉnh cũ (hiện "gồm … cũ")]
    pv_list = [[u["n"], "", 0] for u in sorted(json.loads((DATA / "vn-units.json").read_text(encoding="utf-8")), key=lambda u: u["n"].replace("Đ", "D~"))]
    pv_list += [[e[2], e[0], 1] for e in json.loads((DATA / "vn-units-old.json").read_text(encoding="utf-8")) if e[0] != e[2]]
    pv_list += [["Huế", "Thừa Thiên Huế", 0], ["Hồ Chí Minh", "Sài Gòn", 0], ["Hồ Chí Minh", "TP HCM", 0], ["Hồ Chí Minh", "Vũng Tàu", 1], ["Ở nước ngoài", "", 0]]
    hh = HOME.get("hero") or {}
    hp = PROD_BY.get(hh.get("product") or "")
    start = f'/san-pham/{hp["slug"]}/' if hp else "/san-pham/"
    body = f'''<section class="section plg-page"><div class="container plg-in">
  <p class="join-eye">Hành trình 10 triệu người Việt sống khỏe hơn</p>
  <h1 class="plg-h">Tôi chọn sống lành</h1>
  <p class="plg-lead">Hành trình nào cũng bắt đầu từ một lựa chọn nhỏ. Chọn sống lành để đồng hành cùng {BRAND} trên hành trình lan tỏa và truyền cảm hứng đến 10 triệu người Việt sống khỏe hơn mỗi ngày, rồi nhận ảnh chứng nhận để chia sẻ với người thân.</p>
  {journey_counter()}
  <div class="plg-card" id="chon-song-lanh">
    <form class="plg-form" data-pledge novalidate>
      <h2>Lựa chọn của tôi</h2>
      <p class="plg-intro">Tôi chọn sống lành, để sống đáng. Từ hôm nay, mỗi ngày một chút:</p>
      <ol class="plg-list">{items}</ol>
      <label class="plg-f"><span>Tên của bạn *</span><input name="name" maxlength="40" autocomplete="name" placeholder="Ví dụ: Nguyễn Thu Hà" required></label>
      <div class="plg-f pv" data-pv='{esc(json.dumps(pv_list, ensure_ascii=False))}'><label for="plgProv"><span>Tỉnh / thành phố (không bắt buộc)</span></label>
        <input id="plgProv" name="province" autocomplete="off" placeholder="Gõ tên tỉnh, ví dụ: nghe an" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="plgProvList">
        <ul class="pv-list" id="plgProvList" role="listbox" hidden></ul></div>
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <button class="btn btn-lg plg-submit" type="submit" value="1" data-cta="pledge_show">🌱 Tôi chọn sống lành và hiện tên trên Bức tường</button>
      <p class="plg-prev" data-plg-prev>Tên được che bớt để chỉ bạn nhận ra mình: Nguyễn Thu Hà sẽ hiện là <b>N.T. Hà</b>. <a href="{WALL_PATH}" target="_blank" rel="noopener">Xem Bức tường Sống Lành</a></p>
      <p class="plg-nopub"><button class="link-btn" type="submit" value="0" data-cta="pledge_nopub">Chọn sống lành, không hiện tên</button></p>
      <p class="form-msg" data-plg-msg role="status"></p>
      <p class="plg-note">Tên đầy đủ của bạn chỉ dùng để in lên ảnh chứng nhận ngay trên máy bạn, website không lưu. Nếu bạn bấm nút “và hiện tên”, website chỉ lưu tên đã che bớt (kèm tỉnh/thành nếu bạn chọn) để hiện trên Bức tường. Muốn gỡ tên, bạn nhắn Zalo {esc(SITE["hotline"])}. Xem <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>.</p>
    </form>
    <div class="plg-done" data-plg-done hidden>
      <p class="plg-thanks">Cảm ơn <b data-plg-name></b>! Bạn là người thứ <b data-plg-no></b> trên hành trình 10 triệu người Việt sống khỏe hơn.</p>
      <p class="plg-lit" data-plg-lit hidden></p>
      <img class="plg-img" data-plg-img alt="Ảnh chứng nhận Tôi chọn sống lành" width="1080" height="1350">
      <div class="plg-acts"><a class="btn" data-plg-dl download="toi-chon-song-lanh.png" href="#">⬇️ Tải ảnh</a><button class="btn btn-ghost" type="button" data-plg-share>📤 Chia sẻ</button><button class="btn btn-ghost" type="button" data-plg-invite>💌 Mời người thân cùng chọn</button></div>
      <p class="plg-wall" data-plg-wall hidden></p>
      <p class="plg-again"><button type="button" class="link-btn" data-plg-again>Thêm một người thân cùng chọn sống lành</button></p>
      {f'<div class="plg-gift">{gift_form("camnang", "pledge")}</div>' if CN_PATH else ""}
    </div>
  </div>
  {wall_strip()}
  {journey_map(on_pledge=True)}
  <div class="plg-next"><p>Lời hứa nhỏ, bắt đầu từ bữa ăn hôm nay:</p><a class="btn btn-lg btn-ghost" href="{start}" data-cta="pledge_start">Bắt đầu 10 ngày sống lành</a>{f'<p class="plg-quiz">Hoặc chơi thử trò 1 phút: <a href="{QUIZ_PATH}" data-cta="pledge_quiz">🖐 Bạn còn mấy ngón tay?</a></p>' if QUIZ.get("questions") else ""}</div>
</div></section>'''
    return layout(PLEDGE_PATH, "Tôi chọn sống lành – Hành trình 10 triệu người Việt sống khỏe hơn", f"Chọn sống lành cùng {BRAND} trên hành trình lan tỏa và truyền cảm hứng đến 10 triệu người Việt sống khỏe hơn mỗi ngày, rồi nhận ảnh chứng nhận để chia sẻ.", body, body_class="page-pledge")


WALL_PATH = "/buc-tuong-song-lanh/"


def wall_strip():
    """Dải "Những người vừa chọn sống lành" (trang chủ #dong-hanh, trang Tôi chọn sống lành): tên đã che mới nhất chạy chậm, bấm sang Bức tường.
    main.js initWallStrip lấy từ api /api/wall; chưa có ai hiện tên hoặc lỗi mạng thì giữ ẩn."""
    if not IS_VI:
        return ""
    return f'''<div class="wst" data-wst hidden><a class="wst-in" href="{WALL_PATH}" data-cta="wall_strip"><span class="wst-h">🌱 Vừa chọn sống lành</span><span class="wst-run"><span class="wst-track" data-wst-track></span></span><span class="wst-go">Tìm tên bạn →</span></a></div>'''


def page_wall():
    """Bức tường Sống Lành /buc-tuong-song-lanh/ (23/10/2026): danh sách người chọn sống lành, tìm theo tên không dấu / số thứ tự, lọc tỉnh.
    Chỉ có tên đã che (Đ.M.T. Sơn) của người bấm nút "…và hiện tên"; còn lại hiện "Một người bạn". main.js initWall, api journey.js wall."""
    provs = sorted([u["n"] for u in json.loads((DATA / "vn-units.json").read_text(encoding="utf-8"))], key=lambda n: n.replace("Đ", "D~"))
    opts = "".join(f'<option value="{esc(n)}">{esc("TP. Hồ Chí Minh" if n == "Hồ Chí Minh" else n)}</option>' for n in provs)
    body = f'''<section class="section wl-page"><div class="container wl-in">
  <p class="join-eye">Hành trình 10 triệu người Việt sống khỏe hơn</p>
  <h1 class="plg-h">Bức tường <span class="nw">Sống Lành</span></h1>
  <p class="plg-lead">Mỗi cái tên ở đây là một người đã chọn sống lành, cùng {BRAND} lan tỏa đến 10 triệu người Việt. Gõ tên hoặc số thứ tự trên ảnh chứng nhận để tìm lại chính mình.</p>
  {journey_counter()}
  <form class="wl-find" data-wl-form role="search">
    <label class="wl-q"><span class="wl-sr">Tìm tên hoặc số thứ tự</span><input name="q" type="search" placeholder="Gõ tên (không cần dấu) hoặc số, ví dụ: thu ha" autocomplete="off" enterkeyhint="search"></label>
    <label class="wl-p"><span class="wl-sr">Tỉnh / thành phố</span><select name="p"><option value="">Tất cả tỉnh, thành</option>{opts}</select></label>
    <button class="btn" type="submit">🔎 Tìm</button>
  </form>
  <p class="wl-hint">Tên được che bớt để giữ riêng tư: Nguyễn Thu Hà hiện là <b>N.T. Hà</b>. Gõ “ha”, “thu ha” hoặc “nguyen thu ha” đều tìm được.</p>
  <p class="wl-sum" data-wl-sum role="status"></p>
  <ul class="wl-grid" data-wl-list></ul>
  <p class="center"><button class="btn btn-ghost" type="button" data-wl-more hidden>Xem thêm</button></p>
  <div class="wl-cta"><p>Bạn chưa có tên trên Bức tường?</p><a class="btn btn-lg" href="{PLEDGE_PATH}#chon-song-lanh" data-cta="wall_pledge">🌱 Tôi chọn sống lành</a>
  <p class="wl-note">Chỉ hiện tên của người chọn “hiện tên trên Bức tường”, những người khác hiện là “Một người bạn”. Muốn gỡ tên khỏi Bức tường, bạn nhắn Zalo {esc(SITE["hotline"])} kèm số thứ tự trên ảnh chứng nhận.</p></div>
</div></section>'''
    return layout(WALL_PATH, "Bức tường Sống Lành – Những người chọn sống lành cùng Thực Dưỡng Lành", f"Danh sách những người đã chọn sống lành cùng {BRAND} trên hành trình 10 triệu người Việt sống khỏe hơn. Tìm lại tên của bạn.", body, body_class="page-wall")


QUIZ_PATH = "/ngon-tay-song-lanh/"
_qf = DATA / "quiz.json"
QUIZ = json.loads(_qf.read_text("utf-8")) if _qf.exists() else {}


def hands_html(cls="qz-hands"):
    """2 bàn tay xòe 10 ngón (CSS .qz-…); ngón bị hạ: main.js thêm class .down vào [data-qz-f]."""
    hand = lambda side, base: f'<div class="qz-hand qz-{side}">' + "".join(f'<span class="qz-f qz-f{i}" data-qz-f="{base + i}"></span>' for i in range(5)) + '<span class="qz-palm"></span></div>'
    return f'<div class="{cls}" aria-hidden="true">{hand("l", 0)}{hand("r", 5)}</div>'


REF = SITE.get("referral") or {}
REF_PATH = "/gioi-thieu-ban-be/" if REF.get("enabled") else ""


def page_ref():
    """🌱 Đại sứ Sống Lành /gioi-thieu-ban-be/ (28/10/2026): khách đã mua nhập SĐT → link + mã giới thiệu, bạn bè đã mua (tên che), voucher cảm ơn, mốc quà.
    Chữ lấy từ site.json "referral" (/admin); mức thưởng thật do CRM tính (api/src/partner.js refMe / refAuto). main.js initRef. QR trên thẻ bỏ trong gói hàng trỏ về đây."""
    # 30/10/2026: mỗi bạn mua = voucher tròn reward_amt (dễ hình dung hơn % đơn của bạn) + bậc quà tiers [{n, gift}]
    # 30/10/2026 lần 3: voucher CỘNG DỒN theo tổng tiền hàng người bạn mua trong win_days ngày (reward_steps [{min, amt}]: đủ 300k → 20k, đủ 700k → tổng 50k)
    fp, cn, wd = (int(num(REF.get(k)) or 0) for k in ("friend_pct", "ctv_n", "win_days"))
    vn = lambda n: f"{int(n):,}".replace(",", ".") + "đ"
    steps = sorted([(int(num(t.get("min")) or 0), int(num(t.get("amt")) or 0)) for t in (REF.get("reward_steps") or [])])
    steps = [t for t in steps if t[1] > 0]
    ra = steps[-1][1] if steps else 0
    rw = vn(ra) if ra else "cảm ơn"
    smin = vn(steps[0][0]) if steps else ""
    step_txt = ", ".join((f"thêm {vn(a - steps[i - 1][1])} khi đủ {vn(m)}" if i else f"{vn(a)} khi bạn mua đủ {vn(m)}") for i, (m, a) in enumerate(steps))
    tiers = sorted([(int(num(t.get("n")) or 0), str(t.get("gift") or "").strip()) for t in (REF.get("tiers") or [])], key=lambda t: t[0])
    tiers = [t for t in tiers if t[0] > 0 and t[1]]
    tier = (f'<div class="rf-tier"><p>🎁 <b>Quà cảm ơn bạn</b>, tính theo tổng tiền hàng mỗi người bạn bè mua trong {wd} ngày đầu (cộng dồn). Quà mốc tặng 1 lần.</p><ul class="rf-ladder">' +
            "".join(f'<li><b>Bạn bè mua đủ {vn(m)}</b><span>Voucher <b>{vn(a - (steps[i - 1][1] if i else 0))}</b>' + (f" nữa (tổng {vn(a)})" if i else "") + '</span></li>' for i, (m, a) in enumerate(steps)) +
            "".join(f"<li><b>Đủ {n} bạn bè</b><span>Tặng thêm <b>{esc(g)}</b></span></li>" for n, g in tiers) + (f'<li class="rf-note"><span>Mốc quà đếm những bạn bè đã mua đủ {smin}.</span></li>' if tiers and smin else "") + "</ul>" +
            (f'<p>Từ <b>{cn} người</b>: mời bạn làm <b>Cộng tác viên</b>, nhận hoa hồng bằng tiền' + (f' (<a href="{CTVJ_PATH}">đăng ký tại đây</a>)' if CTVJ_PATH else "") + '.</p>' if cn else "") + "</div>") if ra or tiers else ""
    rules = [
        "Dành cho khách đã mua hàng tại " + BRAND + " (đặt trên web, Zalo hay điện thoại đều được). Bạn tra cứu bằng số điện thoại đã dùng khi mua.",
        f"Người được giới thiệu: mua lần đầu (số điện thoại chưa từng đặt hàng), giảm {fp}% tiền hàng đơn đầu tiên khi đặt trên web. Mỗi đơn dùng 1 mã ưu đãi.",
        f"Voucher cảm ơn tính cộng dồn theo tổng tiền hàng (không tính phí ship) mỗi người bạn mua trong {wd} ngày kể từ đơn đầu: {step_txt}. Voucher gắn với số điện thoại của bạn, dùng 1 lần cho đơn từ {smin} khi đặt trên web, hạn 90 ngày, không đổi ra tiền mặt.",
        "Voucher được cấp tự động khi các đơn của bạn bè đã giao xong và qua 7 ngày đổi trả. Nhân viên " + BRAND + " sẽ nhắn mã cho bạn, bạn cũng xem được ngay trên trang này.",
        "Không tính: đơn huỷ hoặc hoàn; tự giới thiệu chính mình (cùng số điện thoại hoặc cùng địa chỉ nhận hàng).",
    ] + (["Quà theo mốc (" + "; ".join(f"{n} người: {g}" for n, g in tiers) + ") mỗi mốc tặng một lần, nhân viên sẽ liên hệ để gửi quà."] if tiers else []) + [
        "Chương trình chỉ cảm ơn người giới thiệu trực tiếp, không tính nhiều tầng.",
        "Khi giới thiệu, bạn chia sẻ trải nghiệm thật của mình và đúng công dụng ghi trên bao bì. Sản phẩm không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.",
        BRAND + " có thể điều chỉnh hoặc kết thúc chương trình và sẽ báo trên trang này; voucher đã cấp vẫn giữ nguyên giá trị.",
    ]
    rules_html = "".join(f"<li>{esc(r)}</li>" for r in rules)
    body = f'''<section class="section plg-page rf-page"><div class="container plg-in">
  <p class="join-eye">🌱 Đại sứ Sống Lành</p>
  <h1 class="plg-h">Giới thiệu bạn bè, <span class="nw">cùng nhận quà</span></h1>
  <p class="plg-lead">Bạn thấy sản phẩm {BRAND} hợp với mình? Gửi link cho người thân, bạn bè. Bạn của bạn được giảm <b>{fp}%</b> đơn đầu, còn bạn nhận <b>voucher đến {rw}</b> cho mỗi người bạn mua, cùng quà khi đủ {tiers[0][0] if tiers else 3} bạn.</p>
  <ol class="rf-steps">
    <li><span>1</span><b>Lấy link của bạn</b>Nhập số điện thoại bạn đã dùng khi mua hàng.</li>
    <li><span>2</span><b>Gửi cho bạn bè</b>Bạn bè đặt lần đầu qua link được giảm {fp}%. Hoặc họ nhập số điện thoại của bạn vào ô “Có mã ưu đãi” khi đặt.</li>
    <li><span>3</span><b>Nhận quà cảm ơn</b>Bạn bè mua đủ {smin} (cộng dồn {wd} ngày), bạn nhận voucher. Đủ mốc thì nhận thêm quà.</li>
  </ol>
  {tier}
  <p class="rf-count" data-rf-count hidden></p>
  <div class="plg-card rf-card" id="refPage">
    <form data-rf-form novalidate>
      <h2>Lấy link giới thiệu của tôi</h2>
      <label class="plg-f"><span>Số điện thoại bạn đã dùng khi mua hàng</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="Ví dụ: 0912 345 678"></label>
      <button class="btn btn-lg plg-submit" type="submit" data-cta="ref_lookup">🎁 Lấy link & xem quà của tôi</button>
      <p class="form-msg" data-rf-msg role="status"></p>
    </form>
    <div data-rf-out hidden></div>
  </div>
  <details class="rf-rules"><summary>Thể lệ chương trình</summary><ol>{rules_html}</ol>
  <p>Cần hỗ trợ, bạn nhắn Zalo hoặc gọi <a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a>.</p></details>
</div></section>'''
    return layout(REF_PATH, f"Giới thiệu bạn bè – Đại sứ Sống Lành cùng {BRAND}", f"Giới thiệu bạn bè mua sản phẩm {BRAND}: bạn bè giảm {fp}% đơn đầu, bạn nhận voucher đến {rw} mỗi người bạn mua" + (f" và quà khi đủ {tiers[0][0]} người" if tiers else "") + ".", body, body_class="page-ref")


CTV_PATH = "/ctv/"
CTVJ = SITE.get("ctv_join") or {}
CTVJ_PATH = "/cong-tac-vien/" if CTVJ.get("enabled") else ""


def page_ctv_join():
    """📝 Đăng ký làm Cộng tác viên /cong-tac-vien/ (30/10/2026): ai cũng đăng ký được (chưa mua cũng được), quản lý gọi làm quen rồi bấm Duyệt ở CRM
    → CRM tạo link ?ref= + mã giảm giá cho khách của CTV + link trang /ctv/ tự xem hoa hồng. Chữ từ site.json "ctv_join" (/admin); mức thật ở CRM (partner.js appRate / appVpct).
    main.js initCtvJoin gửi api partner.js ctvApply. Không thu CCCD trên web (chỉ hỏi khi trả từ 2 triệu để khấu trừ thuế)."""
    rate, months, fp = (int(num(CTVJ.get(k)) or 0) for k in ("rate", "months", "friend_pct"))
    cmin, code_xd = int(num(CTVJ.get("code_min")) or 0), bool(CTVJ.get("code_no_xd"))  # 28/12/2026: điều kiện mã giảm của khách CTV (partner.js codeMin, codeXd)
    cmin_t = money(cmin).replace(" ", "\u00a0")  # không rớt chữ ₫ xuống dòng
    cfrom = f" từ {cmin_t}" if cmin else ""
    no_xd = bool(CTVJ.get("no_xd"))  # 28/12/2026: xì dầu lãi mỏng, không tính hoa hồng (partner.js cfg.noXd); set quà có xì dầu vẫn tính
    chans = ["Facebook", "Zalo", "TikTok", "Người quen, bạn bè", "Nhóm cộng đồng", "Cửa hàng / phòng tập / spa"]
    chips = "".join(f'<label class="cn-chip"><input type="checkbox" name="channel" value="{esc(c)}"><span>{esc(c)}</span></label>' for c in chans)
    rules = [
        "Ai cũng đăng ký được, kể cả chưa từng mua sản phẩm. Nhân viên " + BRAND + " sẽ gọi hoặc nhắn Zalo làm quen trong 1–2 ngày làm việc. Khi được duyệt, bạn nhận link giới thiệu riêng" + (f", mã giảm {fp}% cho khách mới của bạn" if fp else "") + " và trang riêng để gửi link qua Zalo, tự xem đơn hàng, hoa hồng.",
        "Khách mới đặt hàng qua link hoặc mã của bạn thì thuộc về bạn. Khách mới là người có số điện thoại chưa có tại " + BRAND + " trước khi mở link của bạn: chưa từng mua, chưa từng hỏi mua, chưa từng để lại số. Khách bấm link rồi đặt trong 30 ngày vẫn được tính.",
        f"Hoa hồng {rate}% trên tiền hàng khách trả (sau khi trừ mã giảm giá, không gồm phí ship) cho mọi đơn của khách đó trong {months} tháng, kể cả đơn khách đặt lại qua điện thoại, Zalo.",
        *([f"Mã giảm {fp}% dùng 1 lần cho đơn đầu tiên của khách mới" + (f", đơn có tiền hàng từ {cmin_t}" if cmin else "") + (". Mã không giảm cho Xì Dầu 2S (chai lẻ, combo chai); món khác trong đơn và set quà vẫn được giảm" if code_xd else "") + ". Đơn chưa đủ điều kiện dùng mã vẫn được tính cho bạn."] if fp and (cmin or code_xd) else []),
        *(["Xì Dầu 2S (chai lẻ, combo chai) không tính hoa hồng. Đơn có cả xì dầu và món khác thì món khác vẫn tính đủ. Set quà có xì dầu bên trong vẫn tính hoa hồng."] if no_xd else []),
        "Hoa hồng đủ điều kiện khi đơn đã giao và qua 7 ngày đổi trả. Đơn huỷ, hoàn không tính. " + BRAND + " đối soát và chuyển khoản hằng tháng.",
        "Lần chuyển từ 2.000.000đ trở lên được khấu trừ 10% thuế thu nhập cá nhân theo quy định; khi đó nhân viên sẽ xin số CCCD của bạn.",
        "Không tính: tự mua cho chính mình hoặc người cùng địa chỉ nhận hàng, khách đã có tại " + BRAND + " từ trước, đơn tạo ảo. Đơn nào không được tính, trang riêng của bạn ghi rõ lý do.",
        "Chương trình chỉ trả cho khách bạn giới thiệu trực tiếp, không tính nhiều tầng, không cần đóng phí, không bắt buộc mua hàng.",
        "Khi giới thiệu, bạn chỉ nói đúng công dụng ghi trên bao bì, không dùng các từ “chữa”, “điều trị”, “khỏi bệnh”, và ghi rõ: sản phẩm không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh. Không chạy quảng cáo bằng tên thương hiệu " + BRAND + ", không giả làm trang chính thức.",
        BRAND + " có thể tạm dừng tài khoản nếu bạn vi phạm các điều trên. Hoa hồng của đơn hợp lệ trước đó vẫn được trả. " + BRAND + " có thể điều chỉnh chương trình và sẽ báo trước qua Zalo; đơn đã ghi giữ mức cũ.",
    ]
    rules_html = "".join(f"<li>{esc(r)}</li>" for r in rules)
    body = f'''<section class="section plg-page rf-page ctvj-page"><div class="container plg-in">
  <p class="join-eye">🤝 Cộng tác viên {BRAND}</p>
  <h1 class="plg-h">Giới thiệu sản phẩm lành, <span class="nw">nhận hoa hồng {rate}%</span></h1>
  <p class="plg-lead">Bạn quen nhiều người quan tâm ăn uống lành mạnh? Đăng ký làm Cộng tác viên: gửi link cho người quen, khách mới của bạn được giảm <b>{fp}%</b> đơn đầu{cfrom}, bạn nhận <b>{rate}% tiền hàng</b> cho mọi đơn của họ trong <b>{months} tháng</b>. Không mất phí, không cần nhập hàng.</p>
  {'<p class="cj-note"><b>Riêng Xì Dầu 2S không ' + ("áp dụng mã giảm, không " if code_xd else "") + 'tính hoa hồng.</b> <span>Món khác và set quà đều được tính.</span></p>' if no_xd else ""}
  <ol class="rf-steps">
    <li><span>1</span><b>Đăng ký</b>Điền form bên dưới, mất 1 phút.</li>
    <li><span>2</span><b>Làm quen & nhận link</b>Nhân viên gọi hoặc nhắn Zalo cho bạn trong 1–2 ngày, gửi bạn trang riêng.</li>
    <li><span>3</span><b>Giới thiệu & nhận tiền</b>Bấm một nút để gửi link qua Zalo. Khách mua, bạn xem đơn và hoa hồng ngay trên trang đó, nhận chuyển khoản hằng tháng.</li>
  </ol>
  <div class="plg-card rf-card" id="ctvJoin">
    <form class="plg-form" data-cj-form novalidate>
      <h2>Đăng ký làm Cộng tác viên</h2>
      <label class="plg-f"><span>Họ và tên *</span><input name="name" maxlength="80" autocomplete="name" required placeholder="Ví dụ: Nguyễn Thu Hà"></label>
      <label class="plg-f"><span>Số điện thoại có Zalo *</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="Ví dụ: 0912 345 678"></label>
      <details class="cj-more"><summary>Thêm thông tin (không bắt buộc)</summary>
      <label class="plg-f"><span>Bạn ở tỉnh / thành nào?</span><input name="area" maxlength="80" placeholder="Ví dụ: Hà Nội"></label>
      <fieldset class="cn-chips cj-chips"><legend>Bạn sẽ giới thiệu qua đâu? <small>(chọn nhiều được)</small></legend>{chips}</fieldset>
      <label class="plg-f"><span>Email</span><input name="email" type="email" maxlength="120" autocomplete="email"></label>
      <label class="plg-f"><span>Tài khoản nhận hoa hồng (bổ sung sau cũng được)</span><input name="bank" maxlength="200" placeholder="Ngân hàng · số tài khoản · tên chủ tài khoản"></label>
      <label class="plg-f"><span>Bạn muốn nhắn gì thêm?</span><textarea name="note" rows="2" maxlength="500" placeholder="Ví dụ: mình bán hàng online, có nhóm mẹ bỉm 2.000 người…"></textarea></label>
      </details>
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <label class="cj-agree"><input type="checkbox" name="agree" required> <span>Tôi đã đọc và đồng ý <a href="#the-le">thể lệ chương trình</a>, đồng ý để {BRAND} dùng thông tin trên để liên hệ và trả hoa hồng (xem <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>).</span></label>
      <button class="btn btn-lg plg-submit" type="submit" data-cta="ctv_apply">🤝 Gửi đăng ký</button>
      <p class="form-msg" data-cj-msg role="status"></p>
    </form>
    <div class="cj-done" data-cj-done hidden></div>
  </div>
  <p class="rf-code">Bạn đã mua hàng và chỉ muốn giới thiệu vài người thân? Xem <a href="{REF_PATH or "/"}">Giới thiệu bạn bè, nhận quà</a> (không cần đăng ký).</p>
  <details class="rf-rules" id="the-le" open><summary>Thể lệ chương trình</summary><ol>{rules_html}</ol>
  <p>Cần hỗ trợ, bạn nhắn Zalo hoặc gọi <a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a>.</p></details>
</div></section>'''
    return layout(CTVJ_PATH, f"Đăng ký Cộng tác viên – hoa hồng {rate}% | {BRAND}", f"Đăng ký làm Cộng tác viên {BRAND}: khách mới của bạn giảm {fp}% đơn đầu{cfrom}, bạn nhận {rate}% tiền hàng mọi đơn của họ trong {months} tháng{" (trừ xì dầu)" if no_xd else ""}. Không mất phí, không nhập hàng.", body, body_class="page-ctvj")



SURVEY = SITE.get("survey") or {}
SURVEY_PATH = "/khao-sat/" if SURVEY.get("enabled") and SURVEY.get("questions") else ""


def page_survey():
    """📝 Khảo sát khách cũ /khao-sat/ (04/12/2026, khoá Topmax 10X): sale gửi link (?tu=<tên sale>) qua Zalo, khách trả lời 1–2 phút, nhận mã ưu đãi cảm ơn.
    Câu hỏi ở site.json "survey" (/admin). main.js initSurvey gửi api khaosat.js ksSave; kết quả ở CRM 🎯 → 👥 Hiểu khách. noindex, không vào sitemap."""
    qs_html = ""
    for i, q in enumerate(SURVEY.get("questions") or []):
        kind, text = q.get("kind") or "one", esc(q.get("q") or "")
        opts = [o for o in (q.get("opts") or []) if str(o).strip()]
        if kind == "text" or not opts:
            qs_html += f'<label class="plg-f ks-q" data-ks-q="{i}" data-ks-kind="text"><span>{i + 1}. {text}</span><textarea rows="2" maxlength="600" placeholder="Bạn viết vài dòng, càng thật càng quý"></textarea></label>'
            continue
        typ = "checkbox" if kind == "many" else "radio"
        chips = "".join(f'<label class="cn-chip"><input type="{typ}" name="ks{i}" value="{esc(o)}"><span>{esc(o)}</span></label>' for o in opts)
        hint = ' <small>(chọn nhiều được)</small>' if kind == "many" else ""
        qs_html += f'<fieldset class="cn-chips ks-q" data-ks-q="{i}" data-ks-kind="{kind}"><legend>{i + 1}. {text}{hint}</legend>{chips}</fieldset>'
    gift = esc(SURVEY.get("gift_label") or "")
    body = f'''<section class="section plg-page ks-page"><div class="container plg-in">
  <p class="join-eye">💚 Gửi khách hàng thân thiết của {BRAND}</p>
  <h1 class="plg-h">Cảm ơn bạn <span class="nw">đã tin dùng!</span></h1>
  <p class="plg-lead">Bạn cho chúng tôi hỏi <b>1–2 phút</b> nhé. Câu trả lời của bạn giúp {BRAND} hiểu đúng điều gia đình bạn cần, để làm sản phẩm và tư vấn tốt hơn. Trả lời xong bạn nhận ngay <b>mã ưu đãi {gift}</b> để cảm ơn.</p>
  <div class="plg-card" id="ksForm">
    <form class="plg-form" data-ks-form novalidate>
      {qs_html}
      <label class="plg-f"><span>Số điện thoại bạn dùng khi mua hàng (không bắt buộc)</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Để chúng tôi ghi nhận góp ý đúng người"></label>
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <label class="cj-agree"><input type="checkbox" name="agree" required> <span>Tôi đồng ý để {BRAND} lưu câu trả lời (và số điện thoại nếu có) để cải thiện sản phẩm, dịch vụ. Không dùng để gửi quảng cáo. Xem <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>.</span></label>
      <button class="btn btn-lg plg-submit" type="submit" data-cta="ks_send">💚 Gửi câu trả lời</button>
      <p class="form-msg" data-ks-msg role="status"></p>
    </form>
    <div class="cj-done" data-ks-done hidden><p class="cj-ic">🎁</p><h2>Cảm ơn bạn rất nhiều!</h2>
      <p>Mã ưu đãi của bạn: <b class="ks-code">{esc(SURVEY.get("gift_code") or "")}</b> ({gift}). Mã đã được lưu, tự áp dụng khi bạn đặt hàng trên website.</p>
      <p><a class="btn" href="/san-pham/">Xem sản phẩm</a></p></div>
  </div>
</div></section>'''
    return layout(SURVEY_PATH, f"Khảo sát khách hàng | {BRAND}", f"Khảo sát 1–2 phút dành cho khách hàng {BRAND}, nhận mã ưu đãi cảm ơn.", body, body_class="page-ks", noindex=True)

DLJ = SITE.get("dl_join") or {}
DLJ_PATH = "/dai-ly/" if DLJ.get("enabled") else ""


def page_dl_join():
    """🏪 Đăng ký làm đại lý /dai-ly/ (đợt 2, 23/11/2026; 04/12/2026 làm lại cho hấp dẫn): cửa hàng / người bán online tự đăng ký → báo Telegram → người phụ trách
    (CRM dl_cfg.lead) gọi làm quen rồi Duyệt ở CRM → Cài đặt → 🏪 Đại lý. Chữ từ site.json "dl_join" (/admin); mức THẬT ở CRM (api/src/daily.js dl_cfg).
    main.js initDlJoin gửi api daily.js dlApply (kèm prods = sản phẩm muốn bán, mix = giỏ nhập thử); initDlCalc = 🧮 giỏ nhập thử: đại lý tự chọn
    sản phẩm + số lượng, xem bậc và lãi (sản phẩm chủ lực mặc định Trà DILVANG đứng đầu, thẻ ở đầu trang). 🌱 Tiềm năng từng sản phẩm
    (thẻ chọn từng món: hợp khách, nơi bán, khách dùng bao lâu, lãi mỗi đơn vị, nút thêm vào giỏ; chữ ở dl_join.pots) đứng trước giỏ nhập thử. Không đăng BẢNG giá nhập (anh Sơn hỏi
    04/12/2026): lãi chỉ hiện trong giỏ nhập thử; bảng giá đầy đủ gửi qua Zalo sau khi đăng ký và nằm trong link đặt hàng riêng (/dai-ly/dat-hang/)."""
    p1, p2, p3, fst, m2, m3 = (int(num(DLJ.get(k)) or 0) for k in ("pct1", "pct2", "pct3", "first", "min2", "min3"))
    qb, qg, qm, bst = (int(num(DLJ.get(k)) or 0) for k in ("qb", "qgoal", "qmin", "boost"))  # 25/11/2026: thưởng quý, mục tiêu quý, ưu đãi tháng đầu
    b2, b3 = (int(num(DLJ.get(k)) or 0) for k in ("big2", "big3"))  # 04/12/2026: 1 đơn lớn được bậc ngay (triệu, giá lẻ; 0 = tắt)
    ship = (DLJ.get("ship_note") or "Miễn phí ship mỗi đơn nhập, chuyển khoản trước.").strip()
    big_note = (DLJ.get("big_note") or "").strip()
    ship_tick = re.sub(r"\s*\(.*?\)", "", ship.split(",")[0]).rstrip(".")  # ô ✅ đầu trang: vế đầu, bỏ ngoặc
    hot, zl = SITE["hotline"], "https://zalo.me/" + tel(SITE.get("zalo") or SITE["hotline"])
    # 🌟 sản phẩm chủ lực cho máy tính lãi (hộp lẻ, giá như bảng giá đại lý /dl-gia.json)
    star_slug = DLJ.get("star") or "tra-hoa-tan-dilvang-dinh-lang-che-vang"
    star_p = next((p for p in PRODUCTS if p["slug"] == star_slug), None)
    star_i = next((i for i in dl_prices()["items"] if i["id"].startswith(star_slug + "~")), None)
    unit = lambda price, pc: int(price * (100 - pc) / 100 / 100 + 0.5) * 100  # = api/src/daily.js dlUnit (làm tròn 100đ)
    kinds = ["Cửa hàng thực phẩm sạch / chay", "Tiệm thực dưỡng", "Spa / phòng tập / yoga", "Bán online (Facebook, Zalo, TikTok)", "Hội nhóm, cộng đồng", "Khác"]
    chips = "".join(f'<label class="cn-chip"><input type="checkbox" name="kind" value="{esc(c)}"><span>{esc(c)}</span></label>' for c in kinds)
    plans = ["Dưới 5 triệu", "5 – 15 triệu", "15 – 50 triệu", "Trên 50 triệu", "Chưa rõ"]
    opts = "".join(f'<option value="{esc(o)}">{esc(o)}</option>' for o in plans)
    ups = [(b, t) for b, t in ((b2, 2), (b3, 3)) if b]
    big_txt = ", ".join(f"1 đơn từ {b} triệu được {(p2, p3)[t - 2]}% ngay" for b, t in ups)
    rules = [
        f"Đại lý mua hàng về tự bán, chuyển khoản trước 100% mỗi lần nhập. Lần đầu nhập từ {fst} triệu (tính theo giá lẻ trên web).",
        f"Chiết khấu tính theo tổng tiền hàng giá lẻ đã nhập trong tháng trước: {p1}% (Đại lý), {p2}% khi tháng trước nhập từ {m2} triệu (Đại lý Bạc), {p3}% khi nhập từ {m3} triệu 3 tháng liền (Nhà phân phối tỉnh). Bậc được xét lại đầu mỗi tháng.",
        *([f"Đơn lớn được bậc ngay: {big_txt} (tính theo giá lẻ của chính đơn đó), không cần chờ tháng sau. Không cộng dồn với ưu đãi mở thị trường."] if ups else []),
        "Một số sản phẩm có giá vốn cao (ví dụ xì dầu) có mức chiết khấu riêng thấp hơn bậc, ghi rõ trong bảng giá đại lý.",
        *([f"Ưu đãi mở thị trường: {bst} tháng đầu kể từ đơn nhập đầu tiên, bạn được hưởng chiết khấu của bậc cao hơn 1 bậc và nhận bộ hàng mẫu dùng thử, tờ rơi để giới thiệu cho khách."] if bst else []),
        *([f"Thưởng quý: quý nào bạn nhập từ {qm} triệu (giá lẻ) thì được thưởng {qb}% tiền hàng đã trả" + (f", đạt mục tiêu quý bạn tự đăng ký (không thấp hơn quý trước) thì thêm {qg}%" if qg else "") + ". Tiền thưởng tự trừ vào các đơn nhập của quý sau (không đổi ra tiền mặt, hết quý sau thì hết hạn). Sản phẩm đã có mức chiết khấu riêng tối đa thì không cộng thưởng quý."] if qb else []),
        "Giữ giá bán lẻ không thấp hơn giá trên thucduonglanh.vn. Không bán trên Shopee, TikTok Shop, Lazada khi " + BRAND + " chưa đồng ý bằng văn bản.",
        "Khách đang mua trực tiếp của " + BRAND + " vẫn là khách của công ty; đại lý phát triển khách mới của mình.",
        "Hàng lỗi do nhà sản xuất được đổi ngay. Hàng chậm bán được đổi sang sản phẩm khác tối đa 10% giá trị đã nhập mỗi năm (hàng còn hạn trên 12 tháng). Không trả hàng lấy tiền.",
        "Chỉ nói đúng công dụng ghi trên bao bì và hồ sơ công bố, không dùng các từ “chữa”, “điều trị”, “khỏi bệnh”, ghi rõ: sản phẩm không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh. Không giả làm trang chính thức của " + BRAND + ".",
        "Chương trình chỉ một tầng: không tuyển người dưới, không đóng phí tham gia. Hai bên ký hợp đồng nguyên tắc phân phối khi bắt đầu.",
        BRAND + " có thể tạm dừng hợp tác nếu đại lý vi phạm các điều trên, và sẽ báo trước qua Zalo khi đổi chính sách.",
    ]
    rules_html = "".join(f"<li>{esc(r)}</li>" for r in rules)
    tiers = [("🏪", "Đại lý", f"Nhập lần đầu từ {fst} triệu", p1), ("🥈", "Đại lý Bạc", f"Tháng trước nhập từ {m2} triệu" + (f" hoặc 1 đơn từ {b2} triệu" if b2 else ""), p2),
             ("🥇", "Nhà phân phối tỉnh", f"Từ {m3} triệu / tháng, 3 tháng liền" + (f" hoặc 1 đơn từ {b3} triệu" if b3 else ""), p3)]
    tier_html = "".join(f'<div class="dlj-tier"><span class="dlj-ic">{ic}</span><b>{esc(n)}</b><span class="dlj-pct">−{pc}%</span><small>{esc(c)}</small></div>' for ic, n, c, pc in tiers)
    plus = ([f'<li>🚚 <b>Đơn lớn được bậc ngay</b>, không chờ tháng sau</li>'] if ups else []) + ([f'<li>🚀 <b>{bst} tháng đầu</b> hưởng bậc trên + bộ hàng mẫu</li>'] if bst else []) + \
        ([f'<li>🎁 <b>Thưởng quý {qb}%</b>' + (f'–{qb + qg}%' if qg else '') + ' trừ vào đơn quý sau</li>'] if qb else [])
    plus_html = f'<ul class="dlj-plus">{"".join(plus)}</ul>' if plus else ""
    # ---- 🧮 giỏ nhập thử (main.js initDlCalc, 04/12/2026 anh Sơn: "cho đại lý chủ động lựa chọn sản phẩm muốn làm phân phối"):
    # đại lý tự chọn sản phẩm + số lượng → bậc theo tổng tiền hàng cả giỏ, lãi từng sản phẩm. Mức THẬT + trần riêng (theo giá vốn) main.js lấy từ
    # api dl_pub (daily.js dlPub); số trong data-dl-calc là site.json, chỉ để trang hiện ngay khi chưa tải xong.
    calc_html, hero_star, n0 = "", "", 0
    dlp = dl_prices()["items"]
    nvar = {}
    for i in dlp:
        nvar[i["id"].split("~")[0]] = nvar.get(i["id"].split("~")[0], 0) + 1
    items, rows, chip_names = [], [], []
    for i in sorted(dlp, key=lambda i: i["id"].split("~")[0] != star_slug):  # sản phẩm chủ lực lên đầu, còn lại giữ thứ tự bảng giá
        slug = i["id"].split("~")[0]
        p = next((q for q in PRODUCTS if q["slug"] == slug), None)
        if not p:
            continue
        nm = "Trà DILVANG" if "dilvang" in slug else (p.get("short_name") or p["name"])
        var = re.sub(r"\s*\(.*?\)", "", i["variant"]).strip()
        w0 = unicodedata.normalize("NFC", (var.split() or ["hộp"])[0]).lower()  # chữ trong JSON có thể ở dạng tổ hợp (NFD)
        un = w0 if w0 in ("hộp", "chai", "hũ", "gói", "lọ", "túi") else "hộp"
        q0 = 0
        if slug == star_slug:
            n0 = max(1, -(-fst * 1000000 // i["price"]))  # số hộp tối thiểu lần đầu
            q0 = -(-b2 * 1000000 // i["price"]) if b2 else n0  # mặc định: vừa đủ mốc đơn lớn đầu tiên để thấy "được bậc ngay"
        items.append({"id": i["id"], "name": nm + (f" {var}" if nvar[slug] > 1 else ""), "prod": nm, "unit": un, "price": i["price"]})
        if nm not in chip_names:
            chip_names.append(nm)
        rows.append(f'''<div class="dlx-it{' on' if q0 else ''}" data-id="{esc(i["id"])}">
        <a class="dlx-it-img" href="/san-pham/{slug}/" target="_blank" rel="noopener" aria-label="Xem {esc(nm)}"><img src="{img_url(p["images"][1] if slug == star_slug and len(p.get("images") or []) > 1 else p["images"][0], 200)}" alt="" width="56" height="56" loading="lazy"></a>
        <div class="dlx-it-t"><b>{esc(nm)}</b><small>{esc(var)} · <span class="nw">{money(i["price"])}</span></small><small class="dlx-it-l" data-l></small></div>
        <div class="dlx-st"><button type="button" data-m aria-label="Bớt 1 {un}">−</button><input type="number" inputmode="numeric" min="0" max="9999" value="{q0}" aria-label="Số {un} {esc(nm)}"><button type="button" data-p aria-label="Thêm 1 {un}">+</button></div>
      </div>''')
    # ---- 🌱 tiềm năng từng sản phẩm (04/12/2026 anh Sơn: "dilvang là gợi ý đầu tiên nhưng các sản phẩm khác cũng cho đại lý lựa chọn và nhìn thấy
    # tiềm năng"): mỗi sản phẩm 1 thẻ (tab), chữ ở site.json dl_join.pots (/admin), thiếu ô nào lấy từ trang sản phẩm. Lãi mỗi đơn vị main.js tính
    # (cùng mức + trần riêng dl_pub với giỏ nhập thử), nút ➕ thêm ≈1 triệu giá lẻ vào giỏ. Chỉ ghi đúng hồ sơ công bố, không hứa thu nhập.
    pot_html, pots = "", {x.get("prod"): x for x in (DLJ.get("pots") or []) if isinstance(x, dict) and x.get("prod")}
    seen, tabs, panels = set(), [], []
    for it in items:
        slug = it["id"].split("~")[0]
        if slug in seen:
            continue
        seen.add(slug)
        p = next((q for q in PRODUCTS if q["slug"] == slug), None)
        po, star = pots.get(slug) or {}, slug == star_slug
        why = [w.strip(" -•\t") for w in str(po.get("why") or "").splitlines() if w.strip(" -•\t")] or [re.sub(r"\*\*", "", h) for h in (p.get("highlights") or [])[:3]]
        alt = [x for x in items if x["id"].startswith(slug + "~") and x["id"] != it["id"]]
        if alt:  # bản nhỏ để khách mua thử (gói trải nghiệm, hộp 125g)
            why.append(f'Có thêm {alt[0]["name"].replace(it["prod"], "").strip().lower()} ({money(alt[0]["price"])}) cho khách mua thử')
        n1 = max(1, -(-1000000 // it["price"]))  # ≈1 triệu giá lẻ = mức tối thiểu mỗi đơn sau
        pid, nm, un = "pot-" + slug, it["prod"], it["unit"]
        img = img_url(p["images"][1] if star and len(p.get("images") or []) > 1 else p["images"][0], 120)  # thẻ nhỏ: ảnh hộp (như giỏ), thẻ lớn: ảnh OCOP
        tabs.append(f'<button type="button" class="dlx-pot-tab" role="tab" id="{pid}-t" aria-controls="{pid}" aria-selected="{"true" if star else "false"}" data-pot="{esc(slug)}"><img src="{img}" alt="" width="40" height="40" loading="lazy"><span><b>{esc(nm)}</b><small data-pt="{esc(it["id"])}">{"⭐ Gợi ý đầu tiên" if star else esc(p.get("pitch") or "")[:38]}</small></span></button>')
        rows_l = [("👪 Hợp khách", po.get("who")), ("🏪 Hợp nơi bán", po.get("where"))]
        dl = "".join(f'<div><dt>{k}</dt><dd>{esc(v)}</dd></div>' for k, v in rows_l if v)
        dl += f'<div><dt>💬 Dễ giới thiệu vì</dt><dd><ul>{"".join(f"<li>{esc(w)}</li>" for w in why)}</ul></dd></div>' if why else ""
        use = po.get("use") or (f'{p["servings"]} {p.get("serving_unit") or "lần"}/{un}' if p.get("servings") else "")
        nums = f'<div><small>Giá lẻ trên web</small><b><span class="nw">{money(it["price"])}</span>/{esc(un)}</b></div>'
        nums += f'<div class="dlx-pot-win"><small>Lãi mỗi {esc(un)}</small><b data-pl="{esc(it["id"])}">…</b><em data-pp="{esc(it["id"])}"></em></div>'
        nums += f'<div><small>Khách dùng</small><b>{esc(use)}</b><em>{esc(po.get("use_note") or "")}</em></div>' if use else ""
        panels.append(f'''<div class="dlx-pot-p" role="tabpanel" id="{pid}" aria-labelledby="{pid}-t"{"" if star else " hidden"}>
      <a class="dlx-pot-img" href="/san-pham/{slug}/" target="_blank" rel="noopener"><img src="{img_url(p["images"][0], 500)}" alt="{esc(p["name"])}" width="320" height="320" loading="lazy"></a>
      <div class="dlx-pot-t">
        {'<p class="dlx-pot-star">⭐ Gợi ý đầu tiên cho đại lý mới</p>' if star else ""}
        <h3>{esc(nm)}</h3><p class="dlx-pot-pitch">{esc(p.get("pitch") or "")}</p>
        <div class="dlx-pot-nums">{nums}</div>
        <dl class="dlx-pot-l">{dl}</dl>
        {f'<p class="dlx-pot-note">📌 {esc(po["note"])}</p>' if po.get("note") else ""}
        <p class="dlx-pot-acts"><button type="button" class="btn" data-pot-add="{esc(it["id"])}" data-n="{n1}">➕ Thêm {n1} {esc(un)} vào giỏ nhập thử</button><a class="btn btn-outline" href="/san-pham/{slug}/" target="_blank" rel="noopener">Xem sản phẩm</a></p>
        <p class="small muted">{n1} {esc(un)} ≈ 1 triệu giá lẻ, là mức tối thiểu mỗi đơn nhập sau đơn đầu.</p>
      </div>
    </div>''')
    if len(tabs) > 1:
        pot_html = f'''<section class="dlx-sec dlx-pot" id="dlPot" data-dl-pot>
  <p class="dlx-eye">🌱 Tiềm năng từng sản phẩm</p>
  <h2 class="dlx-h2">Bắt đầu với Trà DILVANG, <span class="nw">hoặc chọn món hợp khách bạn</span></h2>
  <p class="dlx-sub">Bấm từng sản phẩm để xem hợp khách nào, khách dùng bao lâu thì mua lại và bạn lãi bao nhiêu mỗi đơn vị. Nhập 1 hay nhiều loại đều được.</p>
  <div class="dlx-pot-tabs" role="tablist" aria-label="Chọn sản phẩm">{"".join(tabs)}</div>
  {"".join(panels)}
  <p class="small muted dlx-pot-foot">Lãi tính khi bán đúng giá web, theo bậc chiết khấu của bạn. Sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</p>
</section>'''
        if "dilvang" not in star_slug:
            pot_html = pot_html.replace("Bắt đầu với Trà DILVANG, ", "Chọn sản phẩm bạn muốn bán, ")
    if star_i and star_p:
        pr = star_i["price"]
        lo, hi = pr - unit(pr, p1), pr - unit(pr, p3)
        star_name = "Trà DILVANG" if "dilvang" in star_slug else (star_p.get("short_name") or star_p["name"])
        img = img_url(star_p["images"][1] if len(star_p.get("images") or []) > 1 else star_p["images"][0], 600)
        hero_star = f'''<a class="dlx-star" href="#dlPot" data-cta="dlx_star">
      <img src="{img}" alt="{esc(star_p["name"])}" width="300" height="300" loading="eager" fetchpriority="high">
      <span class="dlx-star-t"><small>Sản phẩm chủ lực cho đại lý</small><b>{esc(star_name)}</b><span>Bán 1 hộp đúng giá web, bạn lãi</span><strong><span class="nw">{money(lo)}</span> – <span class="nw">{money(hi)}</span></strong></span></a>'''
    if items:
        cfg = {"items": items, "star": star_i["id"] if star_i else items[0]["id"], "pct": [p1, p2, p3], "names": ["Đại lý", "Đại lý Bạc", "Nhà phân phối tỉnh"],
               "first": fst * 1000000, "min2": m2 * 1000000, "big": [[b * 1000000, t] for b, t in ups], "boost": bst, "bigNote": big_note}
        calc_html = f'''<section class="dlx-sec dlx-calc" id="dlCalc" data-dl-calc='{esc(json.dumps(cfg, ensure_ascii=False))}'>
  <p class="dlx-eye">🧮 Giỏ nhập thử</p>
  <h2 class="dlx-h2">Chọn sản phẩm bạn muốn bán, <span class="nw">xem lãi ngay</span></h2>
  <p class="dlx-sub">Bấm + ở sản phẩm hợp với khách của bạn (giá ghi là giá lẻ trên web). Chiết khấu tính trên tổng tiền hàng cả giỏ, nhập nhiều loại vẫn được cộng mốc.</p>
  <div class="dlx-calc-box">
    <div class="dlx-calc-in">
      <div class="dlx-its">{"".join(rows)}</div>
      <p class="small muted dlx-calc-note">Lãi tính khi bán hết đúng giá web, chưa trừ chi phí bán hàng của bạn. Sản phẩm ghi “mức riêng” có giá vốn cao nên được trừ ít hơn bậc.</p>
    </div>
    <div class="dlx-calc-out" data-dlx-out aria-live="polite"></div>
  </div>
  <p class="dlx-acts"><a class="btn btn-lg" href="#dlJoin" data-cta="dlx_calc_join" data-dlx-go>🏪 Đăng ký với giỏ hàng này</a></p>
</section>'''
    prod_chips = "".join(f'<label class="cn-chip"><input type="checkbox" name="prods" value="{esc(n)}"><span>{esc(n)}</span></label>' for n in chip_names)
    # ---- ❓ hỏi đáp (cũng làm FAQPage cho Google / AI)
    pay0 = round(fst * 1000000 * (100 - (p2 if bst else p1)) / 100)
    faqs = [
        ("Cần bao nhiêu vốn để bắt đầu?", f"Lần đầu nhập từ {fst} triệu tính theo giá lẻ trên web" + (f" (khoảng {n0} hộp Trà DILVANG)" if star_i and "dilvang" in star_slug else "") + f". Bạn chuyển khoản khoảng {money(pay0)}" + (f" vì {bst} tháng đầu được hưởng bậc trên" if bst else "") + ". Các lần sau mỗi đơn nhập ít nhất 1 triệu giá lẻ."),
        ("Tôi có phải nhập đủ các sản phẩm không?", f"Không. Bạn chọn sản phẩm hợp với khách của mình, nhập 1 loại hay nhiều loại đều được. Mỗi đơn chỉ cần đủ mức tối thiểu (lần đầu {fst} triệu, các lần sau 1 triệu, tính theo giá lẻ). Chiết khấu tính trên tổng tiền hàng cả đơn, nên nhập nhiều loại vẫn được cộng vào mốc."),
        *([("Nên bắt đầu với sản phẩm nào?", "Nếu chưa rõ khách của mình hợp món gì, bạn bắt đầu với Trà DILVANG: hộp 15 gói, khách dùng 5–7 ngày theo liều trên nhãn, có OCOP 3 sao và chỉ dẫn địa lý chè vằng Quảng Trị để giới thiệu. Sau đó thêm món hợp khách của bạn: cửa hàng chay, quán chay hợp ruốc rong biển và xì dầu 2S; spa, phòng tập, văn phòng hợp bữa ăn dinh dưỡng và sữa hạt. Mục Tiềm năng từng sản phẩm ở trên có chi tiết từng món.")] if pot_html and "dilvang" in star_slug else []),
        ("Bán chậm thì có bị ôm hàng không?", "Hàng chậm bán được đổi sang sản phẩm khác tối đa 10% giá trị đã nhập mỗi năm (hàng còn hạn trên 12 tháng). Hàng lỗi do nhà sản xuất đổi ngay. Nên bắt đầu với đơn vừa sức rồi nhập thêm khi bán đều."),
        ("Tôi có phải đóng phí hay tuyển người dưới không?", "Không. Chương trình một tầng: không phí tham gia, không tuyển tuyến dưới. Bạn lãi từ phần chênh giữa giá nhập và giá bán."),
        ("Có bị đại lý khác phá giá không?", "Mọi đại lý giữ giá bán lẻ không thấp hơn giá trên thucduonglanh.vn và không bán trên Shopee, TikTok Shop, Lazada khi chưa được đồng ý bằng văn bản. Vi phạm lần 2 bị hạ bậc hoặc ngừng hợp tác, để phần lãi của bạn được giữ."),
        ("Tôi chưa quen bán hàng online thì sao?", "Bạn nhận ảnh, bài đăng mẫu, bộ hàng mẫu dùng thử và tờ rơi" + (" (đại lý mới)" if bst else "") + ". Người phụ trách đại lý hướng dẫn cách giới thiệu đúng thông tin sản phẩm, không nói quá công dụng."),
        ("Phí ship và thanh toán thế nào?", ship + " Đại lý đã ký đặt hàng qua link riêng, trang tự tính tiền và hiện mã QR chuyển khoản."),
        ("Làm đại lý khác làm cộng tác viên chỗ nào?", "Đại lý mua hàng về tự bán, hưởng chiết khấu. Cộng tác viên không ôm hàng: chỉ gửi link giới thiệu, công ty giao hàng cho khách, cộng tác viên nhận hoa hồng."),
    ]
    faq_html = "".join(f'<details class="dlx-q"><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in faqs)
    ld = [{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}]
    body = f'''<div class="dlx ctvj-page dlj-page">
<section class="dlx-hero"><div class="container dlx-hero-in">
  <div class="dlx-hero-t">
    <p class="dlx-eye">🏪 Đại lý {BRAND}</p>
    <h1 class="dlx-h1"><span class="nw">Nhập hàng lành</span> <span class="nw">về bán,</span> <span class="nw dlx-hl">chiết khấu đến {p3}%</span></h1>
    <p class="dlx-lead">Bạn có cửa hàng, spa, phòng tập, hay bán online cho người quan tâm ăn uống lành? Nhập hàng giá đại lý, bán đúng giá web, phần chênh là của bạn. Nhập càng nhiều, chiết khấu càng cao.</p>
    <ul class="dlx-ticks"><li>✅ Nhập lần đầu từ {fst} triệu</li><li>✅ {esc(ship_tick)}</li><li>✅ Đổi hàng chậm bán</li><li>✅ Có hàng mẫu, ảnh, bài đăng</li></ul>
    <p class="dlx-acts"><a class="btn btn-lg" href="#dlJoin" data-cta="dlx_hero_join">🏪 Đăng ký 1 phút</a><a class="btn btn-lg btn-outline" href="{zl}" target="_blank" rel="noopener" data-cta="dlx_hero_zalo">💬 Hỏi qua Zalo</a></p>
  </div>
  {hero_star}
</div></section>
<div class="container dlx-in">
<ul class="dlx-trust">
  <li><span>🏅</span><b>OCOP 3 sao</b><small>Trà DILVANG, Quảng Trị 2026</small></li>
  <li><span>📍</span><b>Chè vằng Quảng Trị</b><small>được bảo hộ chỉ dẫn địa lý</small></li>
  <li><span>🏭</span><b>Nhà máy đạt GMP</b><small>có hồ sơ công bố, phiếu kiểm nghiệm</small></li>
  <li><span>🧾</span><b>Công ty VitaGreen</b><small>MST 0111053409, hợp đồng rõ ràng</small></li>
</ul>
{pot_html}
{calc_html}
<section class="dlx-sec dlx-tiers">
  <p class="dlx-eye">📈 3 bậc chiết khấu</p>
  <h2 class="dlx-h2">Nhập càng nhiều, <span class="nw">chiết khấu càng cao</span></h2>
  <div class="dlj-tiers">{tier_html}</div>
  {plus_html}
  <p class="small muted">Tính theo tiền hàng giá lẻ trên web. Bậc xét lại đầu mỗi tháng theo tiền nhập tháng trước.</p>
</section>
<section class="dlx-sec dlx-safe">
  <p class="dlx-eye">🤝 Bạn không phải lo</p>
  <h2 class="dlx-h2">Bán hàng lành <span class="nw">mà không ôm rủi ro</span></h2>
  <div class="dlx-safe-g">
    <div><b>📦 Sợ ôm hàng?</b><p>Bắt đầu từ {fst} triệu. Hàng chậm bán đổi sang sản phẩm khác (tối đa 10% mỗi năm), hàng lỗi đổi ngay.</p></div>
    <div><b>🛡 Sợ bị phá giá?</b><p>Mọi đại lý giữ giá web, không bán sàn khi chưa được đồng ý. Phần lãi của bạn được giữ.</p></div>
    <div><b>📣 Chưa quen bán?</b><p>Có ảnh, bài đăng mẫu, hàng dùng thử và tờ rơi. Người phụ trách hướng dẫn từng bước.</p></div>
    <div><b>🚚 Ship, thanh toán</b><p>{esc(ship)} Đặt hàng bằng link riêng, tiền tự tính.</p></div>
  </div>
</section>
<section class="dlx-sec">
  <p class="dlx-eye">🗺 3 bước</p>
  <h2 class="dlx-h2">Bắt đầu trong <span class="nw">vài ngày</span></h2>
  <ol class="rf-steps">
    <li><span>1</span><b>Đăng ký</b>Điền form bên dưới, mất 1 phút.</li>
    <li><span>2</span><b>Làm quen</b>Người phụ trách đại lý gọi hoặc nhắn Zalo trong 1–2 ngày làm việc, gửi bảng giá, tài liệu sản phẩm.</li>
    <li><span>3</span><b>Ký và nhập hàng</b>Ký hợp đồng nguyên tắc, chuyển khoản đơn đầu, nhận hàng và ảnh, bài đăng để bán.</li>
  </ol>
</section>
<div class="plg-card rf-card dlx-form" id="dlJoin">
    <form class="plg-form" data-dj-form novalidate>
      <h2>Đăng ký nhận bảng giá đại lý</h2>
      <p class="dlx-form-sub">Người phụ trách gửi bảng giá nhập các sản phẩm bạn chọn, ảnh và bài đăng qua Zalo trong 1–2 ngày làm việc.</p>
      <label class="plg-f"><span>Họ và tên *</span><input name="name" maxlength="80" autocomplete="name" required placeholder="Ví dụ: Nguyễn Thu Hà"></label>
      <label class="plg-f"><span>Số điện thoại có Zalo *</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="Ví dụ: 0912 345 678"></label>
      <label class="plg-f"><span>Tỉnh / thành bạn bán hàng *</span><input name="area" maxlength="80" required placeholder="Ví dụ: Nghệ An"></label>
      <label class="plg-f"><span>Tên cửa hàng / trang bán hàng (nếu có)</span><input name="shop" maxlength="120" placeholder="Ví dụ: Tiệm chay An Nhiên, 12 Lê Lợi"></label>
      {f'<fieldset class="cn-chips cj-chips"><legend>Sản phẩm bạn muốn bán <small>(chọn nhiều được)</small></legend>{prod_chips}</fieldset>' if prod_chips else ""}
      <input type="hidden" name="mix"><p class="dlx-mix" data-dj-mix hidden></p>
      <fieldset class="cn-chips cj-chips"><legend>Bạn bán hàng ở đâu? <small>(chọn nhiều được)</small></legend>{chips}</fieldset>
      <label class="plg-f"><span>Dự kiến nhập mỗi tháng (giá lẻ)</span><select name="plan"><option value="">Chọn…</option>{opts}</select></label>
      <label class="plg-f"><span>Bạn muốn nhắn gì thêm?</span><textarea name="note" rows="2" maxlength="500" placeholder="Ví dụ: cửa hàng mình bán đồ chay 3 năm, khách chủ yếu là người lớn tuổi…"></textarea></label>
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <label class="cj-agree"><input type="checkbox" name="agree" required> <span>Tôi đã đọc <a href="#chinh-sach">chính sách đại lý</a>, đồng ý để {BRAND} dùng thông tin trên để liên hệ (xem <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>).</span></label>
      <button class="btn btn-lg plg-submit" type="submit" data-cta="dl_apply">🏪 Gửi đăng ký</button>
      <p class="form-msg" data-dj-msg role="status"></p>
    </form>
    <div class="cj-done" data-dj-done hidden></div>
</div>
<section class="dlx-sec dlx-faq">
  <p class="dlx-eye">❓ Hỏi nhanh</p>
  <h2 class="dlx-h2">Câu hỏi hay gặp</h2>
  {faq_html}
</section>
{f'<p class="rf-code">Không muốn ôm hàng? Làm <a href="{CTVJ_PATH}">Cộng tác viên</a>: chỉ gửi link giới thiệu, công ty giao hàng, bạn nhận hoa hồng.</p>' if CTVJ_PATH else ""}
<details class="rf-rules" id="chinh-sach"><summary>Chính sách đại lý đầy đủ</summary><ol>{rules_html}</ol>
  <p>Cần hỗ trợ, bạn nhắn Zalo hoặc gọi <a href="tel:{tel(hot)}">{esc(hot)}</a>.</p></details>
</div>
</div>'''
    og = (star_p["images"][1] if star_p and len(star_p.get("images") or []) > 1 else None)
    return layout(DLJ_PATH, f"Đăng ký đại lý – chiết khấu đến {p3}% | {BRAND}", f"Làm đại lý {BRAND}: nhập Trà DILVANG và sản phẩm lành, chiết khấu {p1}–{p3}% theo bậc, lần đầu từ {fst} triệu, bán đúng giá web. Tính thử lãi, đăng ký 1 phút.",
                  body, og=og, jsonld=ld, body_class="page-ctvj page-dlx")


DLO_PATH = "/dai-ly/dat-hang/"
_DL_SKIP = re.compile(r"combo|mua\s*\d|tặng|\bset\b", re.I)


def dl_prices():
    """🛒 Bảng giá lẻ cho đại lý tự đặt (/dl-gia.json, đợt 3 23/11/2026): máy chủ api/src/daily.js dlPrices đọc để tự tính tiền, trang web không gửi giá.
    Chỉ hộp / chai / gói lẻ (bỏ combo, mua X tặng Y, gói giải pháp) vì chiết khấu đại lý đã tính trên giá lẻ. Giá = giá niêm yết như form lên đơn CRM (base_price)."""
    out = []
    for p in PRODUCTS:
        if p.get("combo"):
            continue
        img = img_url(p["images"][0], 200) if p.get("images") else ""
        vs = p.get("base_variants") or []
        if vs:
            for i, v in enumerate(vs):
                if v.get("price") and not _DL_SKIP.search(v.get("name") or ""):
                    out.append({"id": f'{p["slug"]}~{i}', "name": p["name"], "variant": v["name"], "price": int(v["price"]), "img": img})
        elif p.get("base_price"):
            out.append({"id": f'{p["slug"]}~0', "name": p["name"], "variant": p.get("unit") or "", "price": int(p["base_price"]), "img": img})
    return {"items": out}


def web_prices():
    """💰 Bảng giá web /web-gia.json (25/11/2026, rà soát bảo mật): máy chủ api/src/webgia.js tính lại tiền đơn web theo bảng này, không tin giá trình duyệt gửi.
    Cùng số với window.TDL_PRODUCTS (price, variants[].price) → khách thấy giá nào, máy chủ tính đúng giá đó."""
    return {"ship": SITE.get("shipping_fee", 0), "items": {p["slug"]: {"n": p.get("short_vi") or p["name"], "p": p.get("price"), "v": {v["name"]: v["price"] for v in p.get("variants", []) if v.get("name") and v.get("price") is not None}} for p in PRODUCTS_ALL}}


def page_dl_order():
    """🛒 Đại lý tự đặt hàng /dai-ly/dat-hang/#<link riêng> (đợt 3): link do người phụ trách gửi qua Zalo (CRM → Cài đặt → 🏪 Đại lý → 🔗 Link đặt hàng).
    main.js initDlOrder gọi api daily.js dlMe / dlOrderWeb. noindex, không vào sitemap."""
    body = f'''<section class="section plg-page ctv-page dlo-page"><div class="container plg-in">
  <p class="join-eye">🏪 Đại lý {BRAND}</p>
  <h1 class="plg-h" data-dlo-h>Đặt hàng cho đại lý</h1>
  <div class="plg-card ctv-card" id="dlOrder"><p class="muted" data-dlo-msg>Đang tải…</p><div data-dlo-out hidden></div></div>
  <details class="rf-rules"><summary>Cách đặt hàng</summary><ol>
    <li>Chọn số lượng từng sản phẩm. Giá của bạn đã trừ chiết khấu theo bậc đại lý tháng này.</li>
    <li>Kiểm tra địa chỉ nhận hàng rồi bấm <b>Gửi đơn nhập hàng</b>.</li>
    <li>Chuyển khoản đúng số tiền, nội dung ghi <b>mã đơn</b> (quét mã QR là tự điền). Người phụ trách gọi xác nhận, kho gửi hàng khi tiền vào.</li>
    <li>Bậc chiết khấu xét lại đầu mỗi tháng theo tổng tiền hàng (giá lẻ) bạn nhập tháng trước.</li>
    <li>Đăng ký <b>mục tiêu quý</b> ở khối 🎯 để được thêm thưởng khi đạt. Thưởng quý tự trừ vào đơn của quý sau.</li>
    <li>Giữ giá bán lẻ không thấp hơn giá trên thucduonglanh.vn. Khi giới thiệu sản phẩm, chỉ nói đúng công dụng ghi trên bao bì, không dùng các từ “chữa”, “điều trị”, “khỏi bệnh”; sản phẩm không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh.</li>
  </ol><p>Link trang này là của riêng bạn, đừng chia sẻ cho người khác. Cần hỗ trợ, bạn nhắn Zalo <a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a>.</p></details>
</div></section>'''
    return layout(DLO_PATH, f"Đặt hàng đại lý {BRAND}", f"Trang riêng của đại lý {BRAND}: bảng giá chiết khấu, đặt hàng, đơn đã nhập.", body, body_class="page-ctv page-dlo", noindex=True)


def page_ctv():
    """🤝 Trang Cộng tác viên tự xem hoa hồng /ctv/#<link bí mật> (28/10/2026): không đăng nhập, link do quản lý gửi qua Zalo (CRM → Cài đặt → 🤝 → 🔐 Link xem hoa hồng).
    main.js initCtv gọi api partner.js ctvMe. noindex, không vào sitemap."""
    body = f'''<section class="section plg-page ctv-page"><div class="container plg-in">
  <p class="join-eye">🤝 Cộng tác viên {BRAND}</p>
  <h1 class="plg-h" data-ctv-h>Trang của Cộng tác viên</h1>
  <div class="plg-card ctv-card" id="ctvPage"><p class="muted" data-ctv-msg>Đang tải…</p><div data-ctv-out hidden></div></div>
  <details class="rf-rules"><summary>Cách tính hoa hồng</summary><ol>
    <li>Khách <b>mới</b> đặt hàng qua link hoặc mã của bạn thì thuộc về bạn. Khách mới là người có số điện thoại chưa có tại {BRAND} trước khi mở link của bạn: chưa từng mua, chưa từng hỏi mua, chưa từng để lại số.</li>
    <li>Mọi đơn của khách đó trong thời hạn (xem ở mục Xem thêm) đều được tính hoa hồng trên tiền hàng khách trả, không gồm phí ship và món ghi “trừ” (nếu có). Đơn khách đặt qua điện thoại, Zalo cũng được tính.</li>
    <li>Hoa hồng đủ điều kiện trả khi đơn <b>đã giao</b> và qua <b>7 ngày</b> đổi trả. Đơn huỷ hoặc hoàn không tính.</li>
    <li>{BRAND} chuyển khoản theo kỳ đối soát. Lần trả từ 2.000.000đ trở lên được khấu trừ 10% thuế thu nhập cá nhân theo quy định.</li>
    <li>Chỉ tính khách bạn giới thiệu trực tiếp, không tính nhiều tầng.</li>
    <li>Khi đăng bài, bạn chỉ nói đúng công dụng ghi trên bao bì, không dùng các từ “chữa”, “điều trị”, “khỏi bệnh”, và ghi rõ: sản phẩm không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh.</li>
  </ol><p>Link trang này là của riêng bạn, đừng chia sẻ cho người khác. Cần hỗ trợ, bạn nhắn Zalo <a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a>.</p></details>
</div></section>'''
    return layout(CTV_PATH, f"Cộng tác viên {BRAND}", f"Trang riêng của Cộng tác viên {BRAND}: khách, đơn hàng và hoa hồng.", body, body_class="page-ctv", noindex=True)


def page_quiz():
    """Trò chơi "Bạn còn mấy ngón tay?" (data/quiz.json, sửa ở /admin): 10 câu thói quen → điểm + gợi ý + thử thách 7 ngày + ảnh chia sẻ.
    main.js initQuiz; gửi điểm (không tên/SĐT) về api journey.js → thống kê CRM 📣 Marketing."""
    qs = [q for q in QUIZ.get("questions") or [] if q.get("q")]
    prods = {}
    for q in qs:
        p = PROD_BY.get(q.get("product") or "")
        if p:
            prods[p["slug"]] = {"name": p.get("short_name") or p["name"], "pitch": p.get("pitch") or "", "url": f'/san-pham/{p["slug"]}/', "img": img_url(p["images"][0], 200) if p.get("images") else ""}
    data = {"questions": qs, "results": sorted(QUIZ.get("results") or [], key=lambda r: -int(r.get("min") or 0)), "products": prods}
    n = len(qs)
    data_js = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    body = f'''<section class="section qz-page"><div class="container qz-in">
  <p class="join-eye">Trò chơi 1 phút · Hành trình 10 triệu người Việt sống khỏe hơn</p>
  <h1 class="plg-h">{esc(QUIZ.get("title") or "Bạn còn mấy ngón tay?")}</h1>
  <div class="qz-card" data-quiz>
    {hands_html()}
    <div class="qz-start" data-qz-start>
      <p class="qz-lead">{esc(QUIZ.get("lead") or "")}</p>
      <ul class="qz-rules"><li>✋ Thói quen tốt: <b>giữ ngón tay</b></li><li>👇 Chưa làm được: <b>hạ một ngón</b></li></ul>
      <button class="btn btn-lg qz-go" type="button" data-qz-go>Bắt đầu chơi</button>
      <p class="qz-note">{n} câu · khoảng 1 phút · không cần đăng ký</p>
      <p class="qz-last" data-qz-last hidden></p>
    </div>
    <div class="qz-play" data-qz-play hidden>
      <div class="qz-prog"><span data-qz-step></span><span class="qz-bar"><i data-qz-bar></i></span><span class="qz-left">Còn <b data-qz-left>10</b> ngón</span></div>
      <p class="qz-ic" data-qz-ic></p>
      <h2 class="qz-q" data-qz-q tabindex="-1"></h2>
      <p class="qz-fun" data-qz-fun></p>
      <div class="qz-btns"><button class="btn btn-lg qz-yes" type="button" data-qz-a="1">✋ Có, giữ ngón tay</button><button class="btn btn-lg btn-ghost qz-no" type="button" data-qz-a="0">👇 Chưa, hạ một ngón</button></div>
      <p class="qz-back"><button type="button" class="link-btn" data-qz-back>← Câu trước</button></p>
    </div>
    <div class="qz-done" data-qz-done hidden>
      <p class="qz-score">Bạn còn <b data-qz-score></b><span>/{n} ngón tay</span></p>
      <p class="qz-tier"><span data-qz-tic></span> <b data-qz-title></b></p>
      <p class="qz-msg" data-qz-msg></p>
      <p class="qz-cmp" data-qz-cmp hidden></p>
      <div class="plg-acts"><button class="btn" type="button" data-qz-share>📤 Khoe kết quả</button><button class="btn btn-ghost" type="button" data-qz-invite>🤝 Thách bạn bè chơi</button><a class="btn btn-ghost" data-qz-dl download="ngon-tay-song-lanh.png" href="#">⬇️ Tải ảnh</a></div>
      <img class="qz-img" data-qz-img alt="Ảnh kết quả trò chơi Bạn còn mấy ngón tay" width="1080" height="1080" hidden>
    </div>
  </div>
  <div class="qz-more" data-qz-more hidden>
    <div class="qz-box" data-qz-tips-box><h2>Việc nhỏ để dựng lại từng ngón tay</h2><p class="qz-sub">Không cần đổi hết một lần. Mỗi thói quen chỉ cần một việc nhỏ làm được ngay hôm nay:</p><ul class="qz-tips" data-qz-tips></ul></div>
    {f'<div class="qz-gift" data-qz-gift>{gift_form("camnang", "quiz")}</div>' if CN_PATH else ""}
    <div class="qz-box qz-ch" data-qz-ch><h2>Thử thách 7 ngày: dựng lại 1 ngón tay</h2>
      <div data-qz-ch-pick><p class="qz-sub">Chọn <b>một</b> thói quen bạn muốn sửa trước. Mỗi ngày làm được thì vào đây tích ✓. Sau 7 ngày, chơi lại để xem mình còn mấy ngón nhé!</p><div class="qz-picks" data-qz-picks></div></div>
      <div data-qz-ch-run hidden><p class="qz-sub">Thói quen của bạn: <b data-qz-ch-name></b></p><div class="qz-days" data-qz-days></div><p class="qz-ch-msg" data-qz-ch-msg></p><p class="qz-ch-acts"><button type="button" class="link-btn" data-qz-ch-reset>Đổi thói quen khác</button></p></div>
      {f'<a class="qz-zalo" href="{ZALO_GATE}?tu=quiz" target="_blank" rel="noopener" data-cta="quiz_zalo">👥 Vào nhóm Zalo để được nhắc thử thách mỗi ngày →</a>' if SITE.get("zalo_group") else ""}
      <p class="qz-note">Bảng tích ✓ chỉ lưu trên máy của bạn, không gửi đi đâu.</p>
    </div>
    <div class="qz-box qz-prods" data-qz-prods hidden><h2>Gợi ý nhỏ từ {BRAND}</h2><div data-qz-prod-list></div><p class="qz-disc">Sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</p></div>
    <div class="qz-next"><p>Muốn đi xa hơn? Chọn một điều nhỏ cho chính mình:</p><a class="btn btn-lg" href="{PLEDGE_PATH}" data-cta="quiz_pledge">🌱 Tôi chọn sống lành</a>
      <p class="qz-again"><button type="button" class="link-btn" data-qz-again>🔁 Chơi lại từ đầu</button></p></div>
  </div>
  <p class="qz-foot">Trò chơi chỉ để tham khảo vui, không thay thế lời khuyên của bác sĩ hay chuyên gia y tế. Website chỉ đếm số điểm chung, không lưu tên hay số điện thoại của bạn.</p>
</div></section>
<script type="application/json" id="qz-data">{data_js}</script>'''
    return layout(QUIZ_PATH, f'{QUIZ.get("title") or "Bạn còn mấy ngón tay?"} – Trò chơi lối sống lành', f"Trò chơi 1 phút: trả lời {n} câu về thói quen hằng ngày, xem bạn còn mấy ngón tay, nhận gợi ý nhỏ và thử thách 7 ngày sống lành cùng {BRAND}.", body, og="/assets/img/og-ngon-tay.jpg" if (ROOT / "assets/img/og-ngon-tay.jpg").exists() else None, body_class="page-quiz")


QUIZ_GROUP_PATH = QUIZ_PATH + "nhom/"


OCX_PATH = "/bo-o-cu/"  # landing quảng cáo "Bộ Ở Cữ Thảnh Thơi 21 Ngày" (Trà DILVANG, mẹ ở cữ cùng bà) – offer: Google Doc Offer_Bo_O_Cu_Thanh_Thoi_DILVANG
OCX = {  # số liệu offer: sửa ở đây. Giá trị quà, cam kết là ĐỀ XUẤT trong offer 23/10/2026, chờ anh Sơn chốt (hạn 27/10)
    "product": "tra-hoa-tan-dilvang-dinh-lang-che-vang", "boxes": 3, "price": 369000,
    "up_boxes": 6, "up_price": 699000,
    "until": "",  # hạn quà tặng đợt này "YYYY-MM-DD" (để trống = không hiện; quá hạn trình duyệt tự ẩn dòng hạn). Chỉ ghi khi đợt quà thật sự kết thúc ngày đó
    "bonus": [("Cốc giữ nhiệt có vạch 300–400ml", "", "Pha đúng lượng nước, đêm không nguội nhanh", 89000),
              ("“Thư gửi Bà”", "Tờ in chữ to kể nguồn gốc: chè vằng Quảng Trị có chỉ dẫn địa lý, nhà máy đạt GMP", "Bà đọc, bà yên tâm", 49000),
              ("Sổ tay “21 ngày ở cữ nhẹ nhàng”", "Giờ uống nước, thực đơn gợi ý, mẹ và bà cùng đọc", "Biết làm đúng, đỡ tranh luận", 99000),
              ("Zalo hỏi đáp với chuyên viên VitaGreen 30 ngày", "", "Có người để hỏi khi băn khoăn", 150000),
              ("Thẻ “Việc của Bố” + thiệp để bố tự viết", "", "Bố viết vài dòng cho vợ, tối tự tay pha một cốc", 29000)],
}


def page_ocx():
    """Landing quảng cáo Bộ Ở Cữ Thảnh Thơi (23/10/2026): Hook → Kết quả → Chuyện nhà → Nguồn gốc → Cách pha → Nhận gì → Bảo đảm → 2 bước.
    Form giữ bộ → api {type:'contact'} (khách hỏi kênh "Form website" + Telegram LIÊN HỆ MỚI), không cần sửa api. JS main.js initOcx, CSS .ocx-… cuối style.css.
    Không bán "lợi sữa": DILVANG là thực phẩm tự công bố, chỉ nói tiện lợi + nguồn gốc. noindex, không vào sitemap."""
    p = next((x for x in PRODUCTS if x["slug"] == OCX["product"]), None)
    if not p or not p.get("price"):
        return None
    hot, zl, n = SITE["hotline"], zalo_link(), OCX["boxes"]
    retail, up_retail = p["price"] * n, p["price"] * OCX["up_boxes"]
    ship = lambda price: f"phí giao {ship_fee_for(price) // 1000}.000đ" if ship_fee_for(price) else "miễn phí giao hàng"  # theo mức freeship chung (24/12/2026: từ 500k)
    ship_txt, ship_faq = ship(OCX["price"]), f"Bộ 21 Ngày {ship(OCX['price'])}, Trọn 6 Tuần {ship(OCX['up_price'])}."
    bonus = OCX["bonus"]
    total = retail + sum(b[3] for b in bonus)
    vnd = lambda x: f"{int(x):,}".replace(",", ".") + "đ"
    rows = f'<tr><td><span class="ocx-tag">Chính</span>{n} hộp Trà hòa tan DILVANG<small>{n * 15} gói, đủ khoảng {n * 15 // 3}–{n * 15 // 2} ngày theo nhãn (2–3 gói/ngày)</small></td><td>Cốc chè vằng ấm mỗi ngày</td><td class="v">{vnd(retail)}</td></tr>'
    rows += "".join(f'<tr><td><span class="ocx-tag">Tặng</span>{esc(a)}{f"<small>{esc(s)}</small>" if s else ""}</td><td>{esc(w)}</td><td class="v">{vnd(v)}</td></tr>' for a, s, w, v in bonus)
    img = lambda src, w, alt, cls="", extra="": f'<img src="{img_url(src, w)}" alt="{esc(alt)}" class="{cls}" loading="lazy" decoding="async"{extra}>'
    pk1, pk2 = f"Bộ Ở Cữ Thảnh Thơi 21 Ngày ({n} hộp) – {vnd(OCX['price'])}", f"Trọn 6 Tuần Ở Cữ ({OCX['up_boxes']} hộp, giao 2 lần) – {vnd(OCX['up_price'])}"
    until = f'<p class="ocx-until" data-until="{esc(OCX["until"])}">🎁 Quà tặng kèm bộ áp dụng đến hết ngày {"/".join(reversed(OCX["until"].split("-")))}.</p>' if OCX.get("until") else ""
    disc = "Sản phẩm này là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh."
    body = f'''<div class="ocx">
<section class="ocx-hero"><div class="ocx-wrap">
  <div class="ocx-hero-g">
    <div class="ocx-stack">
      <span class="ocx-eye">Dành cho mẹ đang ở cữ</span>
      <h1>Cốc chè vằng ấm sau 10 giây, <span class="nw">kể cả lúc 2 giờ sáng</span></h1>
      <p class="ocx-lead">Dành cho mẹ đang ở cữ cùng bà. Không cần đun nồi, không phải lọc bã, không cãi nhau với bà chuyện kiêng cữ.</p>
      <div class="ocx-cta"><a class="ocx-btn" href="#dat" data-cta="ocx_hero">Giữ 1 bộ, shop gọi lại</a><a class="ocx-btn ghost" href="#nhan" data-cta="ocx_hero_stack">Xem bộ gồm những gì</a></div>
      <p class="ocx-mini">Trà hòa tan DILVANG · chè vằng – đinh lăng Quảng Trị · {vnd(OCX["price"])} cả bộ, {ship_txt}</p>
    </div>
    {img("/assets/img/products/tra-dilvang-5.webp", 1000, "Xé gói Trà DILVANG, pha nước ấm vào cốc", "ocx-hero-img", ' fetchpriority="high" width="1000" height="1000"').replace(' loading="lazy"', "")}
  </div>
  <div class="ocx-facts">
    <div><b>10 giây</b><span>xé gói, khuấy đều là uống</span></div>
    <div><b>40–50°C</b><span>pha nước ấm, không cần đun sôi</span></div>
    <div><b>300–400ml</b><span>mỗi gói một cốc đầy</span></div>
    <div><b>{n * 15} gói</b><span>{n} hộp trong một bộ</span></div>
  </div>
</div></section>

<section class="ocx-band"><div class="ocx-wrap">
  <div class="ocx-head"><h2>21 ngày tới, trong nhà <span class="nw">sẽ khác thế này</span></h2></div>
  <div class="ocx-g4">
    <div class="ocx-card"><i>1</i><h3>Bà được nghỉ tay</h3><p>Không phải đứng bếp đun nồi chè vằng to mỗi sáng.</p></div>
    <div class="ocx-card"><i>2</i><h3>Không còn chè nguội</h3><p>Mẹ không phải uống cốc chè đã để từ trưa.</p></div>
    <div class="ocx-card"><i>3</i><h3>Đêm vẫn có cốc ấm</h3><p>Một tay bế con, một tay xé gói, khuấy 10 giây là xong.</p></div>
    <div class="ocx-card"><i>4</i><h3>Bà gật đầu</h3><p>Bà đọc “Thư gửi Bà” in chữ to: chè vằng Quảng Trị có chỉ dẫn địa lý, làm ở nhà máy đạt GMP.</p></div>
  </div>
</div></section>

<section><div class="ocx-wrap">
  <div class="ocx-head"><span class="ocx-eye">Chuyện nhà nào có bà chăm cũng gặp</span><h2>Bà bảo phải uống chè vằng. <span class="nw">Mẹ bảo không ai đun.</span></h2></div>
  <div class="ocx-ten">
    <div class="ocx-col"><span class="ocx-lbl">Trước đây</span><h3>Ai cũng mệt</h3><ul><li>Bà đi chợ mua lá, đun nồi to, lọc bã</li><li>Mẹ tự tìm hiểu uống thế nào cho đúng</li><li>Cả nhà tranh luận chuyện kiêng cữ</li><li>Chồng không biết giúp gì</li></ul></div>
    <div class="ocx-col after"><span class="ocx-lbl">Với Bộ Ở Cữ Thảnh Thơi</span><h3>Ai cũng có việc vừa sức</h3><ul><li>Xé gói, pha nước ấm, khuấy đều</li><li>Lịch uống in sẵn trên thẻ: 2–3 gói mỗi ngày theo nhãn</li><li>“Thư gửi Bà” in chữ to, kể rõ nguồn gốc</li><li>Thẻ “Việc của Bố”: tối pha cho vợ một cốc</li></ul></div>
  </div>
  <p class="ocx-quote">Bà vẫn đúng, mẹ vẫn được nghỉ. Chỉ cần đổi nồi chè thành một gói pha 10 giây.</p>
</div></section>

<section class="ocx-band" id="nguon-goc"><div class="ocx-wrap">
  <div class="ocx-proof">
    <div>
      {img("/assets/uploads/cau-chuyen/dilvang-doi-che-vang.webp", 1000, "Đồi chè vằng ở Quảng Trị", "ocx-proof-img", ' width="1200" height="900"')}
      <div class="ocx-thumbs">
        {img("/assets/uploads/cau-chuyen/dilvang-la-che-vang.webp", 480, "Lá chè vằng sẻ")}
        {img("/assets/uploads/cau-chuyen/dilvang-tdl-tham-phong-sach.webp", 480, "Đội ngũ Thực Dưỡng Lành thăm phòng sạch nhà máy Gold Herbal")}
        {img("/assets/img/products/tra-dilvang-2.webp", 480, "Hộp Trà hòa tan DILVANG")}
      </div>
    </div>
    <div>
      <div class="ocx-head"><span class="ocx-eye">Giấy tờ bà đọc được</span><h2>Vì sao bà yên tâm</h2></div>
      <dl class="ocx-pl">
        <div><dt>Chỉ dẫn địa lý</dt><dd>Chè vằng Quảng Trị được Nhà nước bảo hộ Chỉ dẫn địa lý, do Sở Khoa học và Công nghệ tỉnh Quảng Trị quản lý.</dd></div>
        <div><dt>Nhà máy GMP</dt><dd>Nhà máy Gold Herbal (Đông Hà, Quảng Trị) được Cục An toàn thực phẩm, Bộ Y tế cấp chứng nhận GMP (Giấy 09/2025/ATTP-CNGMP).</dd></div>
        <div><dt>Kiểm nghiệm</dt><dd>Viện Kiểm nghiệm An toàn vệ sinh thực phẩm Quốc gia (NIFC) xác nhận đúng chè vằng, đinh lăng; không phát hiện Aflatoxin, Salmonella.</dd></div>
        <div><dt>Công nghệ EECV</dt><dd>Chiết xuất và cô đặc trong chân không ở nhiệt độ thấp, giữ màu và mùi gần với lá tươi.</dd></div>
        <div><dt>4 không</dt><dd>Không chất bảo quản, không chất chống đông vón, không hương liệu tổng hợp, không phẩm màu nhân tạo.</dd></div>
        <div><dt>Hồ sơ</dt><dd>Bản tự công bố số 14.1/GOLDHERBAL/2025. <a href="/san-pham/{p["slug"]}/#kiem-nghiem" target="_blank" rel="noopener" data-cta="ocx_proof">Xem ảnh giấy tờ</a></dd></div>
      </dl>
    </div>
  </div>
</div></section>

<section><div class="ocx-wrap">
  <div class="ocx-head"><h2>Pha trong <span class="nw">3 bước,</span> <span class="nw">đúng theo nhãn</span></h2></div>
  <div class="ocx-steps">
    <div class="ocx-card"><b>1</b><h3>Cho 1 gói vào cốc</h3><p>Dùng cốc giữ nhiệt có vạch đi kèm bộ.</p></div>
    <div class="ocx-card"><b>2</b><h3>Thêm nước ấm</h3><p>300–400ml nước ấm 40–50°C. Không cần đun sôi.</p></div>
    <div class="ocx-card"><b>3</b><h3>Khuấy đều và thưởng thức</h3><p>Khuyến nghị 2–3 gói mỗi ngày.</p></div>
  </div>
  <p class="ocx-note">Không cần cắt cao, không cần hãm, không có bã.</p>
</div></section>

<section class="ocx-band" id="nhan"><div class="ocx-wrap">
  <div class="ocx-head"><span class="ocx-eye">Bộ Ở Cữ Thảnh Thơi 21 Ngày</span><h2>Mẹ nhận được gì</h2></div>
  <div class="ocx-tbl"><table>
    <thead><tr><th>Thành phần</th><th>Để làm gì</th><th class="v">Giá trị</th></tr></thead>
    <tbody>{rows}
      <tr class="ocx-tot"><td>Tổng giá trị</td><td></td><td class="v">{vnd(total)}</td></tr>
      <tr class="ocx-pr"><td><b>Giá cả bộ hôm nay</b><small>Rẻ hơn mua lẻ {n} hộp ({vnd(retail)}), kèm toàn bộ quà tặng, {ship_txt}</small></td><td></td><td class="v">{vnd(OCX["price"])}</td></tr>
    </tbody></table></div>
  <div class="ocx-upg"><span><b>Trọn 6 Tuần Ở Cữ:</b> {OCX["up_boxes"]} hộp ({OCX["up_boxes"] * 15} gói), giao làm 2 lần, kèm toàn bộ quà tặng</span><span><s>{vnd(up_retail)}</s> <b>{vnd(OCX["up_price"])}</b></span></div>
  <p class="ocx-note">Giá trị quà tặng là giá tham khảo để mẹ dễ hình dung. {disc}</p>
</div></section>

<section><div class="ocx-wrap">
  <div class="ocx-guar">
    <div class="ocx-seal">Thử 3 gói<br>Hoàn tiền<br>7 ngày</div>
    <div class="ocx-stack"><h2>Bảo đảm: <span class="nw">rủi ro</span> <span class="nw">thuộc về chúng tôi</span></h2>
    <p class="ocx-lead">Uống thử 3 gói đầu. Mẹ hoặc bà không ưng vị, nhắn shop trong 7 ngày: VitaGreen hoàn tiền 2 hộp chưa bóc. Không hỏi lý do.</p></div>
  </div>
</div></section>

<section class="ocx-scar" id="dat"><div class="ocx-wrap">
  <div class="ocx-head"><span class="ocx-eye">Ở cữ chỉ có 21–42 ngày</span><h2>Giữ bộ cho mẹ <span class="nw">trong 1 phút</span></h2>
  <p class="ocx-lead">Mỗi ngày chờ là thêm một ngày bà đứng bếp đun nồi chè. Mẹ để lại số, shop gọi xác nhận và giao ngay: Hà Nội 1–2 ngày, tỉnh khác 2–5 ngày. Chưa phải trả tiền lúc này.</p>{until}</div>
  <div class="ocx-two">
    <div class="ocx-box" id="ocxBox">
      <form id="ocxForm" novalidate>
        <span class="ocx-n">Cách 1 · Để lại số</span>
        <label>Họ và tên *<input name="name" required autocomplete="name" placeholder="Ví dụ: Nguyễn Thị Lan"></label>
        <label>Số điện thoại (Zalo) *<input name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="Ví dụ: 0912 345 678"></label>
        <fieldset class="ocx-packs"><legend>Chọn bộ</legend>
          <label><input type="radio" name="pack" value="{esc(pk1)}" checked><span><b>Bộ 21 Ngày</b> · {n} hộp<em>{vnd(OCX["price"])}</em></span></label>
          <label><input type="radio" name="pack" value="{esc(pk2)}"><span><b>Trọn 6 Tuần</b> · {OCX["up_boxes"]} hộp, giao 2 lần<em>{vnd(OCX["up_price"])}</em></span></label>
        </fieldset>
        <label>Giao tới đâu? <small>(không bắt buộc, ví dụ: nhà ngoại ở Thanh Hóa)</small><input name="where" autocomplete="off" placeholder="Tỉnh/thành, hoặc ghi chú cho shop"></label>
        <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="ocx-btn" type="submit">Giữ 1 bộ cho mẹ</button>
        <p class="form-msg" role="status"></p>
        <p class="ocx-legal">Khi bấm, mẹ đồng ý để {BRAND} gọi/nhắn Zalo xác nhận đơn và tư vấn, theo <a href="/chinh-sach-bao-mat/" target="_blank">Chính sách bảo mật</a>. Không chia sẻ thông tin cho bên thứ ba.</p>
      </form>
      <div class="ocx-done" hidden>
        <h3>🌿 Shop đã giữ bộ cho mẹ <span data-ocx-name></span></h3>
        <p>Trong giờ làm việc, shop gọi số <b data-ocx-phone></b> trong khoảng 30 phút để xác nhận địa chỉ và giờ giao. Ngoài giờ, shop gọi vào sáng hôm sau.</p>
        <p>Cần gấp? Nhắn Zalo cho shop luôn nhé.</p>
        <a class="ocx-btn zalo" href="{zl}" target="_blank" rel="noopener" data-cta="ocx_done_zalo">💬 Nhắn Zalo {esc(hot)}</a>
      </div>
    </div>
    <div class="ocx-box">
      <span class="ocx-n">Cách 2 · Nhắn tin hoặc gọi</span>
      <p>Nhắn mã dưới đây qua Zalo, shop trả lời ngay:</p>
      <span class="ocx-code">Ở CỮ</span>
      <a class="ocx-btn zalo" href="{zl}" target="_blank" rel="noopener" data-cta="ocx_zalo">💬 Nhắn Zalo “Ở CỮ”</a>
      <a class="ocx-btn ghost" href="tel:{tel(hot)}" data-cta="ocx_call">📞 Gọi {esc(hot)}</a>
      <p class="ocx-note">Giao toàn quốc, nhận hàng rồi mới trả tiền (COD) hoặc chuyển khoản. Giao thẳng tới nhà nội hoặc nhà ngoại nơi mẹ đang ở cữ.</p>
    </div>
  </div>
</div></section>

<section id="hoi-dap"><div class="ocx-wrap ocx-faq">
  <div class="ocx-head"><h2>Câu hỏi thường gặp</h2></div>
  <details><summary>Trà hòa tan DILVANG gồm những gì?</summary><p>Cao khô chè vằng 820mg và cao khô đinh lăng 180mg mỗi gói, phụ liệu maltodextrin. Hộp 15 gói x 5g, hạn dùng 24 tháng. Sản xuất tại Công ty Cổ phần Dược liệu Gold Herbal, Quảng Trị.</p></details>
  <details><summary>Mẹ đang cho con bú có dùng được không?</summary><p>Sản phẩm là thực phẩm, không phải thuốc. Mỗi người có thể trạng khác nhau, mẹ nên hỏi ý kiến bác sĩ đang theo dõi mình nếu có băn khoăn. Chuyên viên VitaGreen trên Zalo sẽ gửi mẹ đầy đủ thành phần và hồ sơ sản phẩm.</p></details>
  <details><summary>Pha thế nào cho đúng?</summary><p>1 gói với 300–400ml nước ấm 40–50°C, khuấy đều. Khuyến nghị 2–3 gói mỗi ngày.</p></details>
  <details><summary>Một bộ dùng được bao lâu?</summary><p>Bộ 21 Ngày có {n * 15} gói. Uống 2 gói mỗi ngày thì đủ khoảng 3 tuần, 3 gói mỗi ngày thì khoảng 2 tuần. Ở cữ 6 tuần thì gói Trọn 6 Tuần tiện hơn: shop giao 2 lần để trà luôn mới.</p></details>
  <details><summary>Giao hàng và thanh toán thế nào?</summary><p>Shop gọi xác nhận trước khi giao, có thể giao thẳng tới nhà nội hoặc nhà ngoại nơi mẹ đang ở cữ. {ship_faq} Mẹ nhận hàng rồi trả tiền hoặc chuyển khoản.</p></details>
  <details><summary>Chỉ muốn mua lẻ 1 hộp?</summary><p>Mẹ xem và đặt ở <a href="/san-pham/{p["slug"]}/" data-cta="ocx_single">trang Trà DILVANG</a>. Mua lẻ không kèm quà tặng của bộ.</p></details>
  <p class="ocx-ps"><b>Tái bút:</b> mẹ chưa chắc bà có ưng vị chè vằng không? Cứ uống thử 3 gói đầu, không ưng thì nhắn shop trong 7 ngày, VitaGreen hoàn tiền 2 hộp chưa bóc. Nhận hàng rồi mới trả tiền. <a href="#dat" data-cta="ocx_ps">Giữ 1 bộ cho mẹ</a></p>
  <p class="ocx-disc">{disc}</p>
</div></section>
</div>
<div class="ocx-bar"><span><b>{vnd(OCX["price"])}</b> cả bộ · {ship_txt}</span><a class="ocx-btn" href="#dat" data-cta="ocx_bar">Giữ 1 bộ</a></div>'''
    return layout(OCX_PATH, "Bộ Ở Cữ Thảnh Thơi 21 Ngày – Trà DILVANG chè vằng Quảng Trị",
                  "Dành cho mẹ ở cữ cùng bà: cốc chè vằng ấm sau 10 giây, kể cả lúc 2 giờ sáng. Chè vằng Quảng Trị có chỉ dẫn địa lý, nhà máy GMP. Bộ 3 hộp kèm quà, giao toàn quốc.",
                  body, og=img_url("/assets/img/products/tra-dilvang-5.webp", 1000), body_class="page-ocx", noindex=True)


QTET_PATH = "/qua-tet/"  # trang Quà Tết 2027 (11/11/2026, chiến dịch V-2026-11-022 khoá content K131 + K133, anh Sơn duyệt giá)
QTET = {
    "sets": QTGD_SLUGS,  # data/qua-tet-gd.json → content/combos/*.json
    "until_far": "27/1/2027", "until_hn": "30/1/2027",  # hạn đặt: giao tỉnh / nội thành Hà Nội. Sau Tết: đặt published=false cho 3 set để tắt trang
    "early_end": "2026-12-15", "early_gift": "1 hũ Ruốc Rong Biển Vị Sườn Non",  # 🧧 quà đặt sớm (anh Sơn chốt 11/11/2026): set từ 849k, đặt hết 15/12; máy chủ tự thêm quà (api/src/ngaydoi.js qtetApply)
    # 🏢 Lời chào riêng cho từng tệp cửa ngõ (khoá K133 Buổi 4: 6 thư mời riêng cho 6 hiệp hội → 6/6 đăng ký; anh Sơn duyệt 02/12/2026).
    # Link /qua-tet/?tep=<mã> (main.js initQtet đổi chữ đầu trang + phần mua chung, form ghi thêm dòng "🏷 Tệp"). Thư mời Zalo gửi kèm: Drive 09_Phòng Marketing AI.
    "tep": {
        "cong-ty": {"n": "Công ty", "eye": "Quà Tết cho nhân viên, đối tác",
                    "h1": 'Quà Tết cho nhân viên: <span class="nw">món cả nhà họ dùng</span> <span class="nw">được mỗi sáng</span>',
                    "lead": "Thay giỏ bánh kẹo để dành bằng set quà Sống khỏe chủ động: bữa sáng từ hạt, trà chè vằng Quảng Trị, xì dầu lên men 99 ngày. In tên công ty lên thiệp, giao về 1 điểm hoặc tận nhà từng người.",
                    "h2": 'Báo giá quà Tết <span class="nw">cho công ty trong ngày</span>', "org": "Ví dụ: Công ty TNHH An Phát, 45 nhân viên"},
        "clb": {"n": "CLB / hội", "eye": "Quà Tết cho hội viên CLB, hội người cao tuổi",
                "h1": 'Quà Tết cho hội viên: <span class="nw">món dùng mỗi ngày,</span> <span class="nw">có hướng dẫn chữ to</span>',
                "lead": "Chủ nhiệm CLB dưỡng sinh, hưu trí, hội người cao tuổi chọn quà cho cả hội: ngũ cốc từ hạt ngọt bằng cỏ ngọt, trà chè vằng pha nước ấm, xì dầu lên men 99 ngày. Từ 10 set tính theo bảng giá quà công ty.",
                "h2": 'Mua chung cho cả hội <span class="nw">giá riêng theo số lượng</span>', "org": "Ví dụ: CLB dưỡng sinh phường Yên Hòa, 40 hội viên"},
        "chua": {"n": "Đạo tràng", "eye": "Quà Tết thuần chay cho đạo tràng, nhóm Phật tử",
                 "h1": 'Quà Tết thuần chay <span class="nw">cho đạo tràng,</span> <span class="nw">thêm món cho mâm cỗ chay</span>',
                 "lead": "Set Sum Vầy hợp người ăn chay: bữa sáng từ hạt và ngũ cốc, ruốc rong biển chay, trà chè vằng Quảng Trị. Hợp người ăn chay trường lẫn ăn chay ngày rằm, mùng 1. Giao về chùa hoặc tận nhà từng người.",
                 "h2": 'Mua chung cho đạo tràng <span class="nw">giá riêng theo số lượng</span>', "org": "Ví dụ: Đạo tràng chùa X, 30 Phật tử"},
    },
}
def on_home(p):
    """Có hiện ở trang chủ không. Sản phẩm lẻ: ô "Sản phẩm nổi bật" (featured). Gói / set: ô "Hiện ở trang chủ" (home, mặc định bật).
    Bật / tắt ngay trong CRM → Marketing → 🛍 Sản phẩm trên website (api web_prods, 11/11/2026), hoặc ở /admin."""
    return p.get("home") is not False if p.get("combo") else bool(p.get("featured"))


def home_products():
    return [p for p in PRODUCTS if on_home(p)]


def qt_vv(body):
    """Ảnh quà Tết được thay cùng tên: gắn mã nội dung để máy khách và Cloudflare không giữ ảnh cũ."""
    return re.sub(r'(?<=src=")/assets/img/products/qt(?:dn|gd\d*)-[a-z0-9-]+[.]webp(?=")', lambda m: f"{m.group(0)}?v={hashlib.md5((ROOT / m.group(0).lstrip('/')).read_bytes()).hexdigest()[:8]}", body)


QT_PROOF = [("bua", "bua-an-dinh-duong-vitagreen", "Bữa Ăn Dinh Dưỡng VitaGreen", "Kiểm nghiệm tại Viện NIFC. Nhà máy đạt GMP và ISO 22000:2018."), ("ruoc", "ruoc-rong-bien-vi-suon-non", "Ruốc chay rong biển", "Thuần chay, không chất bảo quản. Nhà máy đạt ISO 22000:2018."),
            ("tra", "tra-hoa-tan-dilvang-dinh-lang-che-vang", "Trà thảo mộc DILVANG", "Đạt OCOP 3 sao tỉnh Quảng Trị 2026. Nhà máy đạt GMP."), ("xidau", "xi-dau-2s-do-den-nguu-bang", "Xì dầu 2S đỗ đen ngưu bàng", "Lên men 99 ngày. Giải Ba Sáng tạo Khoa học Công nghệ Việt Nam 2025."),
            ("curcumin", "dinh-duong-tu-hat-va-curcumin", "Sữa hạt Curcumin", "Thử nghiệm tại QUATEST 3. Nhà máy đạt GMP và ISO 22000:2018.")]


def page_qtet():
    """Trang Quà Tết 2027 /qua-tet/ cho CON CÁI BIẾU BỐ MẸ, NGƯỜI THÂN (viết lại 30/12/2026; quà công ty có trang riêng page_qtdn). Lời riêng: data/qua-tet-gd.json; món, giá: content/combos.
    Big idea "biếu bố mẹ một thói quen" → 3 set theo người nhận (đặt bằng giỏ hàng) → thiệp viết tay (lời tự điền vào đơn: main.js giftBox) → gửi thẳng bố mẹ → mua chung cho hội, CLB, đạo tràng (form → khách hỏi + Telegram).
    Khoá K133: offer gỡ đúng vế "nhưng" của tension (quà bị cất tủ, ở xa, sợ hàng thổi phồng). JS main.js initQtet, CSS .qtd-… dùng chung với trang công ty, phần riêng .qtet-…"""
    sets = [x for slug in QTET["sets"] for x in PRODUCTS if x["slug"] == slug]
    if len(sets) < 2:
        return None
    hot, zl = SITE["hotline"], zalo_link("Chào shop, mình muốn hỏi quà Tết")
    lo, fs_min, fee = min(x["price"] for x in sets), SITE.get("free_ship_threshold") or 0, SITE.get("shipping_fee") or 0
    vnd = lambda x: f"{int(x):,}".replace(",", ".") + "đ"
    meta = {x["slug"]: x for x in QTGD["sets"]}
    tiers = (f'<p class="qtet-cty">Từ 10 set, nhóm được tính theo cùng bảng giá với quà công ty. <a href="{QTDN_PATH}#set" data-cta="qtet_hoi_gia">Xem giá theo số lượng</a></p>' if QTDN else "")
    tep_js = json.dumps(QTET["tep"], ensure_ascii=False).replace("</", "<\\/")
    opts = "".join(f'<label><input type="radio" name="pack" value="{esc(n)}"{" checked" if i == 0 else ""}><span><b>{esc(n)}</b><em>{g}</em></span></label>' for i, (n, g) in enumerate(
        [("Set " + x["name"], f'từ 50 set: {vnd(x["price"][-1])}') for x in QTDN["sets"]] if QTDN else [(x.get("short_name") or x["name"], f'{vnd(x["price"])} / set') for x in sets]))  # 10 set trở lên: chung bảng giá quà công ty
    main = sets[min(1, len(sets) - 1)]
    im = lambda x, w=1200: img_url(f'/assets/img/products/{meta[x["slug"]]["img"]}.webp', w)
    LY = {"bua-an-dinh-duong-vitagreen": "ly bữa sáng", "tra-hoa-tan-dilvang-dinh-lang-che-vang": "ly trà"}
    SHORT = {"bua-an-dinh-duong-vitagreen": "Bữa Ăn 500g", "ruoc-rong-bien-vi-suon-non": "Ruốc chay", "tra-hoa-tan-dilvang-dinh-lang-che-vang": "Trà DILVANG", "xi-dau-2s-do-den-nguu-bang": "Xì dầu 2S", "dinh-duong-tu-hat-va-curcumin": "Sữa hạt Curcumin"}
    units = lambda q: q["qty"] * (next((v.get("units") for v in q["p"]["variants"] if v["name"] == q["unit"]), 1) or 1)

    def card(x):
        m = meta[x["slug"]]
        chips = "".join(f"<li><b>{units(q)}</b> {esc(SHORT.get(q['p']['slug'], q['p']['name']))}</li>" for q in x["parts"])
        ly = " và ".join(f"<b>{units(q) * g} {LY[q['p']['slug']]}</b>" for q in x["parts"] for g in [{"bua-an-dinh-duong-vitagreen": 20, "tra-hoa-tan-dilvang-dinh-lang-che-vang": 15}.get(q["p"]["slug"])] if g)
        ship = "Đã gồm phí giao tận nhà." if x.get("free_ship") or x["price"] >= fs_min else f"Phí giao {vnd(fee)}. Đơn từ {vnd(fs_min)} thì miễn phí."
        ref = f"Mua lẻ từng món: {vnd(x['parts_web'])}" if x["parts_web"] > x["price"] else ""
        return f"""<article class="qtd-card{' qtet-main' if x is main else ''}">
  <a href="/san-pham/{x["slug"]}/" tabindex="-1" aria-hidden="true"><img src="{im(x)}" alt="Hộp quà Tết {esc(x.get("short_name") or x["name"])}" width="1200" height="1000" loading="lazy"></a>
  <div class="qtd-b">
    <p class="qtd-for">{esc(m["for"])}</p>
    <h3>{esc((x.get("short_name") or x["name"]).replace("Set ", ""))} <small>{sum(units(q) for q in x["parts"])} món</small></h3>
    <p class="qtd-wish">{esc(m["wish"])}</p>
    <ul class="qtd-chips">{chips}</ul>
    {f'<p class="qtd-ly">Đủ cho {ly}</p>' if ly else ""}
    <div class="qtd-price"><b>{vnd(x["price"])}</b><span>{ref}</span></div>
    <p class="qtet-ship">{ship}</p>
    <button type="button" class="ocx-btn qtd-add" data-add="{x["slug"]}" data-cta="qtet_add">Thêm vào giỏ</button>
    <a class="qtet-xem" href="/san-pham/{x["slug"]}/" data-cta="qtet_xem">Xem từng món</a>
  </div>
</article>"""
    used = {q["p"]["slug"] for x in sets for q in x["parts"]}
    proof = "".join(f'<a href="/san-pham/{slug}/" target="_blank" data-cta="qtet_proof_{k}"><img src="/assets/img/products/qt-{k}.webp" alt="" loading="lazy"><span><b>{esc(nm)}</b>{esc(tx)} <u>Xem giấy tờ</u></span></a>' for k, slug, nm, tx in QT_PROOF if slug in used)
    thiep_js = json.dumps(QTGD["thiep"], ensure_ascii=False).replace("</", "<\\/")
    early = (f'<p class="qtet-early"><b>Quà đặt sớm:</b> đơn set quà Tết từ {vnd(849000)} đặt đến hết 15/12 được tặng kèm <b>{esc(QTET["early_gift"])}</b>, đóng chung hộp.</p>'
             if datetime.date.today().isoformat() <= QTET["early_end"] else "")
    dn_line = f'<p class="qtet-cty">Mua từ 10 hộp cho công ty? <a href="{QTDN_PATH}" data-cta="qtet_to_dn">Xem trang quà tặng nhân viên, đối tác</a>, có giá theo số lượng và hóa đơn công ty.</p>' if QTDN else ""
    body = f"""<div class="ocx qtd qtet">
<section class="qtd-hero qtet-hero"><div class="ocx-wrap qtd-hg">
  <div class="qtd-h1"><p class="qtd-eye ocx-eye">Quà Tết biếu bố mẹ, người thân</p>
    <h1>Tết này biếu bố mẹ <span class="nw">một thói quen,</span> <span class="nw">không biếu thêm</span> <span class="nw">một món để dành</span></h1></div>
  <img class="qtd-hero-img" src="{im(main)}" alt="Hộp quà Tết {esc(main.get("short_name") or main["name"])} mở nắp trên bàn gỗ, bên cạnh là tấm thiệp con viết cho bố mẹ và cành đào" width="1200" height="1000" fetchpriority="high">
  <div class="ocx-stack qtd-h2">
    <p class="ocx-lead">Những món bố mẹ ăn uống mỗi ngày, đóng trong một hộp quà Tết. Kèm tấm thiệp viết tay, đúng lời anh chị nhắn.</p>
    {early}<div class="ocx-cta"><a class="ocx-btn" href="#set" data-cta="qtet_hero_set">Chọn set quà, từ {vnd(lo)}</a><a class="ocx-btn ghost" href="{zl}" target="_blank" rel="noopener" data-cta="qtet_hero_zalo">Nhắn Zalo {esc(hot)}</a></div>
    <ul class="qtd-ticks"><li>Mua một set cũng được</li><li>Giao thẳng tới nhà bố mẹ</li><li>Kiểm hàng trước khi trả tiền</li></ul>
  </div>
</div></section>

<section class="qtd-say"><div class="ocx-wrap">
  <h2>Mùng 4 dọn tủ, hộp quà Tết năm ngoái vẫn còn nguyên tem.</h2>
  <div><p><b>Bố mẹ tiếc</b>Để dành, có khách mới lấy ra, rồi lại đem biếu người khác.</p>
  <p><b>Con ở xa</b>Chỉ gửi được quà về, không ở bên nhắc bố mẹ ăn uống.</p>
  <p><b>Nên hộp quà này</b>Chỉ có món dùng hằng ngày, kèm tờ hướng dẫn chữ to: món nào, dùng lúc nào.</p></div>
</div></section>

<section class="qtd-sets" id="set"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Anh chị biếu ai?</h2><p class="ocx-lead">Chọn set theo người nhận. Set nào cũng có hộp quà Tết, thiệp viết tay và tờ hướng dẫn chữ to.</p></div>
  <div class="qtd-grid qtet-g3">{"".join(card(x) for x in sets)}</div>
  <p class="qtd-cap">Ảnh dựng từ ảnh thật của từng sản phẩm, đúng món và số lượng. Hộp đỏ, thiệp, hoa và quýt là minh họa. Muốn xem ảnh hộp thật, anh chị nhắn Zalo bên em.</p>
  {dn_line}
</div></section>

<section class="qtd-day"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Hết Tết, <span class="nw">bố mẹ vẫn dùng mỗi ngày</span></h2></div>
  <ol>
    <li><img src="/assets/img/products/qtdn-sang.webp" alt="Ly ngũ cốc nóng bên hộp Bữa Ăn Dinh Dưỡng VitaGreen" width="960" height="720" loading="lazy"><b>Buổi sáng</b><strong>Một ly ngũ cốc ấm</strong><p>Xé một gói, thêm nước ấm là xong. 12 loại hạt và ngũ cốc, ngọt từ cỏ ngọt. Có trong {esc(" và ".join((x.get("short_name") or x["name"]).replace("Set ", "") for x in sets if any(q["p"]["slug"] == "bua-an-dinh-duong-vitagreen" for q in x["parts"])) if not all(any(q["p"]["slug"] == "bua-an-dinh-duong-vitagreen" for q in x["parts"]) for x in sets) else "cả ba set")}.</p></li>
    <li><img src="/assets/img/products/qtdn-com.webp" alt="Bát cơm trắng rắc ruốc chay rong biển" width="960" height="720" loading="lazy"><b>Bữa cơm</b><strong>Thêm món đậm đà</strong><p>Ruốc chay rắc cơm, rắc cháo. Xì dầu lên men 99 ngày để chấm bánh chưng, kho nấm, rim đậu.</p></li>
    <li><img src="/assets/img/products/qtdn-chieu.webp" alt="Rót trà thảo mộc DILVANG ra ly" width="960" height="720" loading="lazy"><b>Buổi chiều</b><strong>Chén trà mời khách</strong><p>Trà chè vằng, đinh lăng Quảng Trị. Hòa với nước ấm, không phải đun, có khách tới là mời được ngay.</p></li>
  </ol>
</div></section>

<section class="qtd-thiep" id="thiep"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Tấm thiệp viết tay, <span class="nw">lời của anh chị</span></h2><p class="ocx-lead">Chọn một lời rồi sửa theo ý mình. Lời này tự điền vào đơn khi anh chị đặt set quà, bên em viết tay lên thiệp.</p></div>
  <div class="qtd-tg" id="qtetThiep">
    <figure class="qtd-card3" aria-live="polite"><svg viewBox="0 0 220 70" aria-hidden="true"><path d="M4 60C40 58 62 40 96 34M216 60c-36-2-58-20-92-26" fill="none" stroke="#7A4A2C" stroke-width="3" stroke-linecap="round"/><g>{qt_hoa()}</g></svg>
      <blockquote data-tg-text></blockquote><figcaption><b data-tg-ky></b></figcaption><small>Tết Đinh Mùi 2027</small></figure>
    <div class="qtd-tf">
      <div class="qtd-seg" role="group" aria-label="Thiệp gửi cho ai"><button type="button" data-tg-for="bm" aria-pressed="true">Gửi bố mẹ</button><button type="button" data-tg-for="nt" aria-pressed="false">Họ hàng, thầy cô</button></div>
      <div class="qtd-mau" data-tg-mau></div>
      <label>Lời trên thiệp<textarea id="qtetWish" rows="4" maxlength="240" placeholder="Bấm một lời ở trên, hoặc tự viết ở đây"></textarea></label>
      <label>Ký tên<input id="qtetKy" maxlength="60" placeholder="Ví dụ: Con gái của bố mẹ, Hà"></label>
      <a class="ocx-btn" href="#set" data-cta="qtet_thiep_set" data-tg-go>Xong thiệp, chọn set quà</a>
    </div>
  </div>
</div></section>

<section class="qtd-order qtet-gui"><div class="ocx-wrap ocx-two">
  <div class="qtd-how"><h2>Gửi thẳng tới nhà bố mẹ</h2>
  <ol>
    <li><b>Chọn set, thêm vào giỏ.</b> Gửi hai nhà thì đặt mỗi nhà một đơn.</li>
    <li><b>Điền tên, số điện thoại, địa chỉ của bố mẹ.</b> Ghi số của anh chị ở ô Quà Tết để bên em gọi xác nhận với anh chị, không gọi bố mẹ.</li>
    <li><b>Chọn chuyển khoản.</b> Bố mẹ chỉ việc mở quà, không phải trả tiền.</li>
    <li><b>Sau 7 ngày, bên em gọi hỏi bố mẹ</b> dùng có hợp không, nếu anh chị muốn. Đánh dấu ở ô Quà Tết là được.</li>
  </ol></div>
  <div class="qtd-how"><h2>Đặt trước ngày nào?</h2>
  <ol class="qtet-ngay"><li><b>{QTET["until_far"]}</b>Giao các tỉnh, thành kịp trước Tết.</li><li><b>{QTET["until_hn"]}</b>Giao nội thành Hà Nội, 23 tháng Chạp.</li><li><b>6/2/2027</b>Mùng 1 Tết Đinh Mùi.</li></ol></div>
</div></section>

<section class="qtd-proof"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Biếu bố mẹ thì phải <span class="nw">biết rõ nguồn gốc</span></h2><p class="ocx-lead">Món nào cũng có giấy tờ để anh chị xem trước khi gửi về nhà. <a href="/gioi-thieu/" target="_blank" data-cta="qtet_story" class="nw">Đọc câu chuyện của Thực Dưỡng Lành</a></p></div>
  <div class="qtd-pl">{proof}</div>
</div></section>

<section class="qtet-hoi" id="mua-chung"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Hội, CLB, đạo tràng <span class="nw">mua chung</span></h2>
  <p class="ocx-lead">Một người đứng ra gom từ 10 set, cả nhóm được giá thấp hơn. Giao về một điểm; cần giao từng nhà thì bên em báo phí trước.</p>
  {tiers}</div>
  <div class="ocx-box qtet-form" id="qtetBox">
      <form id="qtetForm" novalidate>
        <span class="ocx-n">Nhận báo giá trong ngày</span>
        <label>Họ và tên người liên hệ *<input name="name" required autocomplete="name" placeholder="Ví dụ: Nguyễn Văn An"></label>
        <label>Số điện thoại (Zalo) *<input name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="Ví dụ: 0912 345 678"></label>
        <label>Tên hội, CLB, đạo tràng <small>(không bắt buộc)</small><input name="org" autocomplete="organization" placeholder="Ví dụ: CLB dưỡng sinh phường Yên Hòa"></label>
        <label>Số set dự kiến <small>(ước chừng cũng được)</small><input name="qty" inputmode="numeric" placeholder="Ví dụ: 30"></label>
        <fieldset class="ocx-packs"><legend>Set quan tâm</legend>{opts}<label><input type="radio" name="pack" value="Chưa chọn, cần tư vấn"><span><b>Chưa chọn, cần tư vấn</b></span></label></fieldset>
        <label>Cần nhận trước ngày <small>(không bắt buộc)</small><input name="when" placeholder="Ví dụ: 20/1/2027"></label>
        <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="ocx-btn" type="submit">Nhận báo giá mua chung</button>
        <p class="form-msg" role="status"></p>
        <p class="ocx-legal">Khi bấm, anh chị đồng ý để {BRAND} gọi hoặc nhắn Zalo gửi báo giá, theo <a href="/chinh-sach-bao-mat/" target="_blank">Chính sách bảo mật</a>. Không chia sẻ thông tin cho bên thứ ba.</p>
      </form>
      <div class="ocx-done" hidden>
        <h3>Đã nhận yêu cầu của <span data-qtet-name></span></h3>
        <p>Trong giờ làm việc, bên em gọi hoặc nhắn Zalo số <b data-qtet-phone></b> để gửi báo giá trong ngày. Ngoài giờ, bên em liên hệ vào sáng làm việc kế tiếp.</p>
        <a class="ocx-btn zalo" href="{zl}" target="_blank" rel="noopener" data-cta="qtet_done_zalo">Nhắn Zalo {esc(hot)}</a>
      </div>
  </div>
</div></section>

<section class="ocx-band" id="hoi-dap"><div class="ocx-wrap ocx-faq">
  <div class="ocx-head"><h2>Anh chị hay hỏi</h2></div>
  <details><summary>Bố mẹ có phải trả tiền khi nhận không?</summary><p>Anh chị chọn chuyển khoản khi đặt thì bố mẹ chỉ việc nhận quà. Nếu chọn trả tiền khi nhận hàng thì người nhận trả.</p></details>
  <details><summary>Bố mẹ đang kiêng đường, dùng được không?</summary><p>Bữa Ăn ngọt từ cỏ ngọt, không dùng đường tinh luyện, nhưng vẫn có tinh bột từ ngũ cốc. Bố mẹ đang theo dõi đường huyết thì hỏi bác sĩ trước khi dùng.</p></details>
  <details><summary>Ai cần lưu ý khi dùng?</summary><p>Bữa Ăn, sữa hạt có các loại hạt; ruốc có mè: người dị ứng xem thành phần trước. Ruốc và xì dầu có vị mặn, dùng vừa phải. Người mang thai, cho con bú hoặc đang dùng thuốc hỏi bác sĩ trước khi dùng trà và sữa hạt Curcumin.</p></details>
  <details><summary>Có đổi món trong set được không?</summary><p>Được. Anh chị nhắn Zalo {esc(hot)}, bên em ghép theo món bố mẹ hay dùng và báo giá trước khi giao.</p></details>
  <details><summary>Sao giá ở đây khác trang quà công ty?</summary><p>{esc(QTGD["gia_khac"])}{f' <a href="{QTDN_PATH}">Xem quà công ty</a>.' if QTDN else ""}</p></details>
  <details><summary>Đổi trả thế nào?</summary><p>Kiểm tra hàng trước khi trả tiền. Đổi trả trong 7 ngày nếu lỗi nhà sản xuất. Xem <a href="/chinh-sach-doi-tra/">Chính sách đổi trả</a>.</p></details>
  <p class="ocx-ps"><b>Tái bút:</b> cận Tết bên giao hàng rất đông đơn. Đặt trước <b>{QTET["until_far"]}</b> để quà kịp về tới nhà bố mẹ. <a href="#set" data-cta="qtet_ps">Chọn set cho bố mẹ</a></p>
  <p class="ocx-disc">Các sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</p>
</div></section>
</div>
<div class="ocx-bar"><span><b>Từ {vnd(lo)}</b> một set, kèm thiệp viết tay</span><a class="ocx-btn" href="#set" data-cta="qtet_bar">Chọn set</a></div>
<script type="application/json" id="qtetTep">{tep_js}</script><script type="application/json" id="qtetLoi">{thiep_js}</script>"""
    return layout(QTET_PATH, "Quà Tết 2027 biếu bố mẹ: hộp quà dùng mỗi ngày, kèm thiệp viết tay",
                  f"Tết này biếu bố mẹ một thói quen, không biếu thêm một món để dành. Hộp quà Tết từ {vnd(lo)}: bữa sáng từ hạt, trà Quảng Trị, xì dầu lên men 99 ngày. Giao thẳng tới nhà bố mẹ, thiệp viết tay.",
                  qt_vv(body), og=img_url(main["images"][0], 1000), body_class="page-ocx page-qtet")


def qt_hoa():
    """Hoa mai, hoa đào trên thiệp xem trước (dùng chung 2 trang quà Tết)."""
    def one(x, y, r, c):
        return "".join(f'<circle cx="{x + r * .6 * math.cos(-math.pi / 2 + i * 2 * math.pi / 5):.1f}" cy="{y + r * .6 * math.sin(-math.pi / 2 + i * 2 * math.pi / 5):.1f}" r="{r * .47:.1f}" fill="{c}"/>' for i in range(5)) + f'<circle cx="{x}" cy="{y}" r="{r * .2:.1f}" fill="#FBF4E4"/>'
    return one(110, 30, 22, "#E0A034") + one(72, 41, 14, "#CE4A36") + one(148, 41, 14, "#CE4A36") + one(40, 55, 10, "#E0A034") + one(180, 55, 10, "#E0A034")


QTDN_PATH = "/qua-tet-song-lanh/"  # trang Quà Tết doanh nghiệp (30/12/2026): chủ doanh nghiệp chọn số set, thấy ngay giá theo bậc, gửi đơn → khách hỏi "Form website" + Telegram
_qtdn = json.loads((ROOT / "data/qua-tet-dn.json").read_text("utf-8")) if (ROOT / "data/qua-tet-dn.json").exists() else {}
QTDN = _qtdn if _qtdn.get("published") else {}

# ---- 🧧 Làm nổi bật quà Tết toàn web (30/12/2026, anh Sơn: "bất cứ ai vào website cũng nhìn thấy"). Bật / tắt và ngày tự ẩn: data/qua-tet-dn.json → noi_bat.
TET_ANCHOR = "/#qua-tet"
TET_DEN = (QTDN.get("noi_bat") or {}) if IS_VI and QTDN and (QTDN.get("noi_bat") or {}).get("bat") else {}
TET_OFF = (QTDN_PATH, QTET_PATH, "/thanh-toan/", "/dat-hang-thanh-cong/")  # đang ở trang quà Tết hoặc đang trả tiền thì không hiện dải
if TET_DEN:
    NAV.insert(1, ("Quà Tết", TET_ANCHOR, []))


def tet_strip(active):
    """Dải đỏ trên cùng mọi trang: 2 lối vào quà công ty / quà gia đình. Ngày tự ẩn: data-tet-den (main.js initTetNoiBat)."""
    if not TET_DEN or active in TET_OFF:
        return ""
    return f'''
<div class="tet-strip" data-tet-den="{TET_DEN["den_gia_dinh"]}"><div class="container tet-strip-in"><b><span aria-hidden="true">🧧</span> Quà Tết<span class="ts-l"> 2027</span></b>
  <a href="{QTDN_PATH}" data-tet-den="{TET_DEN["den_cong_ty"]}" data-cta="tet_strip_cty">Tặng nhân viên, đối tác</a>
  <a href="{QTET_PATH}" data-cta="tet_strip_gd">Biếu bố mẹ</a></div></div>'''


def tet_home():
    """Khối quà Tết đầu trang chủ: 2 thẻ, công ty và gia đình, giá lấy từ dữ liệu."""
    fam = [x for slug in QTET["sets"] for x in PRODUCTS if x["slug"] == slug]
    if not TET_DEN or not fam:
        return ""
    vnd = lambda n: money(n).replace(" ₫", "đ")
    lo, flo = min(s["price"][0] for s in QTDN["sets"]), min(x["price"] for x in fam)

    def card(href, den, im, eye, name, tx, btn, k):
        d = f' data-tet-den="{den}"' if den else ""
        return f'''<a class="tet-card" href="{href}"{d} data-cta="tet_home_{k}">
  <img src="{im}" alt="" width="600" height="500" fetchpriority="high"><span class="tet-tx"><small>{eye}</small><b>{name}</b><span>{tx}</span><em>{btn} →</em></span></a>'''
    cty = card(QTDN_PATH, TET_DEN["den_cong_ty"], img_url("/assets/img/products/qtdn-phuc-lanh.webp", 600), "Tặng nhân viên, đối tác", esc(QTDN["name"]),
               f"Từ {vnd(lo)} một set, đơn từ {QTDN['min']} set. Có hóa đơn công ty.", "Chọn quà công ty", "cty")
    gd = card(QTET_PATH, "", img_url(fam[min(1, len(fam) - 1)]["images"][0], 600), "Biếu bố mẹ, người thân", "Quà Tết gia đình",
              f"Từ {vnd(flo)} một set, mua một set cũng được. Kèm thiệp viết tay.", "Chọn quà gia đình", "gd")
    return f'''<section class="tet-home" id="qua-tet" data-tet-den="{TET_DEN["den_gia_dinh"]}"><div class="container">
  <p class="tet-eye">Quà Tết 2027</p><h2>Hết Tết, <span class="nw">món quà vẫn còn</span> <span class="nw">trên bàn ăn</span></h2>
  <div class="tet-cards">{cty}
{gd}</div>
</div></section>
'''


def page_qtdn():
    """Tên set, món, giá, hạn đặt: chỉ ở data/qua-tet-dn.json. Ảnh set: scripts/anh-qua-tet-dn.py. JS main.js initQtdn, CSS .qtd-…
    Ý lớn: "Hết Tết, món quà vẫn còn trên bàn ăn". Tension: chủ muốn anh em, đối tác thấy được trân trọng ↔ sợ quà giống nhau, nằm góc tủ. noindex: giá công ty khác giá web lẻ, chỉ người có link mới thấy."""
    if not QTDN:
        return None
    it, sets, tiers, hot, zl = QTDN["items"], QTDN["sets"], QTDN["tiers"], SITE["hotline"], zalo_link()
    vnd = lambda x: f"{int(x):,}".replace(",", ".") + "đ"
    lo = min(min(s["price"]) for s in sets)
    lbl = [f"{a}–{tiers[i + 1] - 1} set" if i + 1 < len(tiers) else f"Từ {a} set" for i, a in enumerate(tiers)]

    def card(s):
        n, retail = sum(q for _, q in s["items"]), sum(it[k]["price"] * q for k, q in s["items"])
        chips = "".join(f"<li><b>{q}</b> {esc(it[k]['short'])}</li>" for k, q in s["items"])
        rows = "".join(f"<li><b>{q} {esc(it[k]['name'])}</b> ({esc(it[k]['unit'])}): {esc(it[k]['use'])}</li>" for k, q in s["items"])
        pr = (f"<tr><td>5–9 set</td><td>{vnd(s['small'])}</td></tr>" if s.get("small") else "") + "".join(f"<tr><td>{a}</td><td>{vnd(p)}</td></tr>" for a, p in zip(lbl, s["price"]))
        im = f"/assets/img/products/qtdn-{s['id']}.webp"
        lyn = sum(q * it[k].get("ly", 0) for k, q in s["items"] if k == "bua"); lyt = sum(q * it[k].get("ly", 0) for k, q in s["items"] if k == "tra")
        return f'''<article class="qtd-card" data-qtd-set="{s["id"]}">
  <img src="{img_url(im, 1200)}" alt="Set {esc(s["name"])}: {esc(", ".join(f"{q} {it[k]['short']}" for k, q in s["items"]))}" width="1200" height="1000" loading="lazy">
  <div class="qtd-b">
    <p class="qtd-for">{esc(s["for"])}</p>
    <h3>{esc(s["name"])} <small>{n} món</small></h3>
    <p class="qtd-wish">{esc(s["wish"])}</p>
    <ul class="qtd-chips">{chips}</ul>
    <p class="qtd-ly">Đủ cho <b>{lyn} ly bữa sáng</b> và <b>{lyt} ly trà</b></p>
    <div class="qtd-price"><b data-qtd-price>{vnd(s["price"][0])}</b><span>mỗi set. Mua lẻ từng món: {vnd(retail)}</span></div>
    <button type="button" class="ocx-btn qtd-add" data-qtd-add data-cta="qtdn_add_{s["id"]}">Chọn {QTDN["min"]} set</button>
    <div class="qtd-step" hidden><button type="button" data-qtd-minus aria-label="Bớt 1 set {esc(s["name"])}">−</button><input id="qtd_{s["id"]}" data-qtd-qty type="text" inputmode="numeric" maxlength="4" value="0" aria-label="Số set {esc(s["name"])}"><button type="button" data-qtd-plus aria-label="Thêm 1 set {esc(s["name"])}">+</button><span data-qtd-line></span></div>
    <details><summary>Xem từng món và giá theo số lượng</summary><ul>{rows}<li>{esc(s["box"])}, kèm thiệp và tờ hướng dẫn cách dùng.</li></ul><table><tbody>{pr}</tbody></table></details>
  </div>
</article>'''

    proofs = [("bua", "Kiểm nghiệm tại Viện NIFC. Nhà máy đạt GMP và ISO 22000:2018."), ("ruoc", "Thuần chay, không chất bảo quản. Nhà máy đạt ISO 22000:2018."), ("tra", "Đạt OCOP 3 sao tỉnh Quảng Trị 2026. Nhà máy đạt GMP."),
              ("xidau", "Lên men 99 ngày. Giải Ba Sáng tạo Khoa học Công nghệ Việt Nam 2025."), ("curcumin", "Thử nghiệm tại QUATEST 3. Nhà máy đạt GMP và ISO 22000:2018.")]
    used = {k for s in sets for k, _ in s["items"]}
    proof = "".join(f'<a href="/san-pham/{it[k]["slug"]}/" target="_blank" data-cta="qtdn_proof_{k}"><img src="/assets/img/products/qt-{k}.webp" alt="" loading="lazy"><span><b>{esc(it[k]["name"])}</b>{esc(tx)} <u>Xem giấy tờ</u></span></a>' for k, tx in proofs if k in used)
    hoa = qt_hoa()
    cfg = {"thiep": QTDN["thiep"], "min": QTDN["min"], "min_small": QTDN["min_small"], "tiers": tiers, "sets": [{"id": s["id"], "name": s["name"], "price": s["price"], "small": s.get("small") or 0, "goi": s.get("goi_y") or ""} for s in sets], "zalo": zl, "hot": hot}
    body = f'''<div class="ocx qtd" id="qtdn">
<section class="qtd-hero"><div class="ocx-wrap qtd-hg">
  <div class="qtd-h1"><p class="qtd-eye">Quà Tết doanh nghiệp 2027</p>
    <h1>Hết Tết, <span class="nw">món quà vẫn còn</span> <span class="nw">trên bàn ăn</span></h1></div>
  <img class="qtd-hero-img" src="{img_url("/assets/img/products/qtdn-hero.webp", 1200)}" alt="Hộp quà Tết {esc(sets[min(1, len(sets) - 1)]["name"])} mở nắp trên bàn gỗ, bên cạnh là tấm thiệp cảm ơn và cành mai" width="1200" height="1114" fetchpriority="high">
  <div class="ocx-stack qtd-h2">
    <p class="ocx-lead">Hộp quà cho bữa sáng, bữa cơm và ly trà chiều của cả nhà người nhận. Bên trong có tấm thiệp mang lời cảm ơn của công ty anh chị.</p>
    <div class="ocx-cta"><a class="ocx-btn" href="#set" data-cta="qtdn_hero_set">Chọn set quà, từ {vnd(lo)}</a><a class="ocx-btn ghost" href="{zl}" target="_blank" rel="noopener" data-cta="qtdn_hero_zalo">Nhắn Zalo {esc(hot)}</a></div>
    <ul class="qtd-ticks"><li>Có hóa đơn VAT cho công ty</li><li>{esc(QTDN["giao"]["ngan"])}</li><li>Mang hộp mẫu tới công ty ở Hà Nội</li><li>Nhận đơn đến hết {QTDN["until"]}</li></ul>
  </div>
</div></section>

<section class="qtd-20"><div class="ocx-wrap">
  <img src="{img_url("/assets/img/products/qtdn-20-buoi-sang.webp", 1200)}" alt="Một hộp Bữa Ăn Dinh Dưỡng VitaGreen và 20 ly ngũ cốc đã pha, xếp thành bốn hàng trên bàn gỗ" width="1200" height="960" loading="lazy">
  <div class="ocx-stack"><h2>Một hộp quà, <span class="nw">hai mươi buổi sáng</span></h2>
    <p>Mỗi hộp Bữa Ăn có 20 gói nhỏ. Bắt đầu pha từ {QTDN["sau_tet"][0]}, mỗi sáng một ly, thì đến <b class="nw">{QTDN["sau_tet"][1]}</b> mới hết hộp.</p>
    <p>Lúc ấy công ty đã vào việc được mấy tuần, mà món quà cuối năm của anh chị vẫn còn trên bàn ăn nhà họ.</p>
    <p class="qtd-cap">Ảnh minh họa, tính một người dùng một gói mỗi sáng.</p></div>
</div></section>

<section class="qtd-say"><div class="ocx-wrap">
  <h2>Người ta đi cùng mình cả một năm. Lời cảm ơn cũng nên ở lại lâu hơn mấy ngày Tết.</h2>
  <div><p><b>Với nhân viên</b>Thưởng để anh em lo Tết. Món quà để anh em mang về, người nhà mở ra và biết con em mình được quý ở chỗ làm.</p>
  <p><b>Với đối tác</b>Không cần đoán họ thích gì. Nhà nào cũng có một bữa sáng, một bữa cơm và một ly trà.</p></div>
</div></section>

<section class="qtd-day"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Mở hộp ra là <span class="nw">trọn một ngày lành</span></h2><p class="ocx-lead">Tết nhà nào cũng sẵn bánh kẹo, rượu bia. Hộp quà này dành cho những ngày sau đó.</p></div>
  <ol>
    <li><img src="/assets/img/products/qtdn-sang.webp" alt="Ly ngũ cốc nóng bên hộp Bữa Ăn Dinh Dưỡng VitaGreen" width="960" height="720" loading="lazy"><b>Buổi sáng</b><strong>Một ly ngũ cốc ấm</strong><p>Xé một gói, thêm nước ấm là có bữa sáng từ 12 loại hạt và ngũ cốc.</p></li>
    <li><img src="/assets/img/products/qtdn-com.webp" alt="Bát cơm trắng rắc ruốc chay rong biển" width="960" height="720" loading="lazy"><b>Bữa cơm</b><strong>Thêm một món đậm đà</strong><p>Ruốc chay thơm lá chanh, mè rang. {esc(" và ".join(s["name"] for s in sets if any(k == "xidau" for k, _ in s["items"])))} có thêm chai xì dầu lên men 99 ngày.</p></li>
    <li><img src="/assets/img/products/qtdn-chieu.webp" alt="Rót trà thảo mộc DILVANG ra ly" width="960" height="720" loading="lazy"><b>Buổi chiều</b><strong>Ly trà mời khách</strong><p>Trà chè vằng, đinh lăng Quảng Trị. Hòa với nước ấm, có khách tới nhà là mời được ngay.</p></li>
  </ol>
</div></section>

<section class="qtd-sets" id="set"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Anh chị tặng bao nhiêu người?</h2><p class="ocx-lead">Điền số người, trang gợi ý set và tính tiền luôn. Hoặc chọn từng set ở bên dưới.</p></div>
  <div class="qtd-goi" id="qtdGoi">
    <div class="qtd-goi-in"><label for="qtdNv">Nhân viên<input id="qtdNv" type="text" inputmode="numeric" maxlength="4" placeholder="Ví dụ: 30" autocomplete="off"></label>
    <label for="qtdDt">Khách hàng, đối tác<input id="qtdDt" type="text" inputmode="numeric" maxlength="4" placeholder="Ví dụ: 10" autocomplete="off"></label></div>
    <div class="qtd-goi-ra" data-qtd-goi aria-live="polite" hidden></div>
  </div>
  <div class="qtd-grid">{"".join(card(s) for s in sets)}</div>
  <p class="qtd-cap">Giá tính theo tổng số set của cả đơn: đặt càng nhiều, mỗi set càng thấp. Ảnh dựng từ ảnh thật của từng sản phẩm, đúng món và số lượng. Hộp đỏ, thiệp, hoa và quýt là minh họa, bên em gửi ảnh hộp thật khi xác nhận đơn.</p>
</div></section>

<section class="qtd-thiep" id="thiep"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Tấm thiệp nói hộ anh chị</h2><p class="ocx-lead">Món quà là để dùng, lời cảm ơn là để nhớ. Điền tên công ty, chọn một lời rồi sửa theo ý mình, thiệp đổi theo ngay.</p></div>
  <div class="qtd-tg">
    <figure class="qtd-card3" aria-live="polite"><svg viewBox="0 0 220 70" aria-hidden="true"><path d="M4 60C40 58 62 40 96 34M216 60c-36-2-58-20-92-26" fill="none" stroke="#7A4A2C" stroke-width="3" stroke-linecap="round"/><g id="qtdHoa">{hoa}</g></svg>
      <blockquote data-tp-text></blockquote><figcaption><b data-tp-org></b><span data-tp-ky></span></figcaption><small>Tết Đinh Mùi 2027</small></figure>
    <div class="qtd-tf">
      <div class="qtd-seg" role="group" aria-label="Thiệp gửi cho ai"><button type="button" data-tp-for="nv" aria-pressed="true">Gửi nhân viên</button><button type="button" data-tp-for="dt" aria-pressed="false">Gửi đối tác</button></div>
      <div class="qtd-t2"><label>Tên công ty<input id="qtdOrg2" autocomplete="organization" maxlength="60" placeholder="Ví dụ: Công ty An Phát"></label>
      <label>Người ký tên<input id="qtdKy" name="ky" form="qtdForm" maxlength="60" placeholder="Ví dụ: Giám đốc Nguyễn Văn An"></label></div>
      <div class="qtd-mau" data-tp-mau></div>
      <label>Lời cảm ơn<textarea id="qtdWish" name="wish" form="qtdForm" rows="4" maxlength="260" placeholder="Bấm một lời ở trên, hoặc tự viết ở đây"></textarea></label>
      <a class="ocx-btn" href="#dat" data-cta="qtdn_thiep_dat">Xong thiệp, sang gửi đơn</a>
      <p class="qtd-cap">Thiệp ở đây là hình xem trước. Bên em chốt lại lời chúc với anh chị rồi mới in.</p>
    </div>
  </div>
</div></section>

<section class="qtd-order" id="dat"><div class="ocx-wrap ocx-two">
  <div class="ocx-box" id="qtdBox">
    <form id="qtdForm" novalidate>
      <h2>Gửi đơn trong 1 phút</h2>
      <div class="qtd-sum" data-qtd-sum aria-live="polite"></div>
      <label>Họ và tên *<input id="qtdName" name="name" required autocomplete="name" placeholder="Ví dụ: Nguyễn Văn An"></label>
      <label>Số điện thoại (Zalo) *<input id="qtdPhone" name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="Ví dụ: 0912 345 678"></label>
      <label>Tên công ty<input id="qtdOrg" name="org" autocomplete="organization" placeholder="Ví dụ: Công ty An Phát"></label>
      <label>Cần nhận trước ngày<input id="qtdWhen" name="when" placeholder="Ví dụ: 20/1"></label>
      <p class="qtd-tpin" data-tp-in hidden></p>
      <details class="qtd-more"><summary>Thêm yêu cầu: hóa đơn, xem mẫu, nơi nhận</summary>
        <label class="qtd-ck"><input id="qtdVat" type="checkbox" name="vat"> Cần hóa đơn VAT</label>
        <label class="qtd-ck"><input id="qtdMau" type="checkbox" name="mau"> Muốn xem hộp mẫu trước khi chốt (công ty ở Hà Nội)</label>
        <label>Nơi nhận hàng<input id="qtdWhere" name="where" placeholder="Ví dụ: Gia Lâm, Hà Nội"></label>
      </details>
      <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="ocx-btn" type="submit" data-qtd-send>Gửi đơn đặt quà</button>
      <p class="form-msg" role="status"></p>
      <p class="ocx-legal">Gửi đơn chưa phải trả tiền. Bên em gọi lại xác nhận món, thiệp, ngày giao rồi mới chốt. Khi bấm, anh chị đồng ý để {BRAND} liên hệ theo <a href="/chinh-sach-bao-mat/" target="_blank">Chính sách bảo mật</a>.</p>
    </form>
    <div class="ocx-done" hidden tabindex="-1">
      <h2>Đã nhận đơn của <span data-qtd-name></span></h2>
      <div class="qtd-sum" data-qtd-done></div>
      <p>Trong giờ làm việc (Thứ 2 đến Thứ 7, 8h đến 17h), bên em gọi hoặc nhắn Zalo số <b data-qtd-phone></b> để xác nhận. Ngoài giờ thì sáng làm việc kế tiếp.</p>
      <a class="ocx-btn zalo" href="{zl}" target="_blank" rel="noopener" data-cta="qtdn_done_zalo">Nhắn Zalo {esc(hot)}</a>
    </div>
  </div>
  <div class="qtd-how">
    <h2>Phần còn lại để bên em</h2>
    <ol><li><b>Anh chị gửi đơn.</b> Chọn số set, để lại số điện thoại.</li><li><b>Bên em gọi xác nhận.</b> Gửi báo giá, chốt lời chúc trên thiệp, thông tin hóa đơn và ngày giao.</li><li><b>Đóng hộp, giao tận nơi.</b> {esc(QTDN["giao"]["mien_phi"])} Mỗi hộp có thiệp và tờ hướng dẫn chữ to: món nào, dùng lúc nào.</li></ol>
    <p>Muốn trao đổi trước? Gọi hoặc nhắn Zalo <a href="tel:{tel(hot)}" data-cta="qtdn_call" class="nw">{esc(hot)}</a>.</p>
  </div>
</div></section>

<section class="qtd-proof"><div class="ocx-wrap">
  <div class="ocx-head"><h2>Ai làm hộp quà này</h2><p class="ocx-lead">Thực Dưỡng Lành ra đời từ một câu hỏi chưa kịp có lời đáp: “Giá như mình chăm sóc tốt hơn…”. Vì vậy hộp quà bắt đầu từ bữa ăn của cả nhà, và món nào cũng có giấy tờ để anh chị xem trước khi tặng. <a href="/gioi-thieu/" target="_blank" data-cta="qtdn_story" class="nw">Đọc câu chuyện của chúng tôi</a></p></div>
  <div class="qtd-pl">{proof}</div>
</div></section>

<section class="ocx-band" id="hoi-dap"><div class="ocx-wrap ocx-faq">
  <div class="ocx-head"><h2>Anh chị hay hỏi</h2></div>
  <details><summary>Nhân viên thích tiền hơn thì sao?</summary><p>Thưởng vẫn là thưởng. Món quà đi cùng để người nhà ở quê cũng thấy mình được nhớ đến, và cả nhà dùng được chứ không riêng ai.</p></details>
  <details><summary>Có phải đồ dành cho người bệnh không?</summary><p>Không. Đây là món ăn, đồ uống hằng ngày của gia đình: ngũ cốc từ hạt, ruốc chay, nước chấm, trà thảo mộc.</p></details>
  <details><summary>Có hóa đơn VAT không?</summary><p>Có, công ty bên em xuất hóa đơn cho mọi set. Giá trên trang đã gồm thuế. Anh chị gửi thông tin công ty khi bên em gọi xác nhận đơn.</p></details>
  <details><summary>Đặt dưới {QTDN["min"]} set được không?</summary><p>{esc(" và ".join(s["name"] for s in sets if s.get("small")))} nhận từ {QTDN["min_small"]} set. Các set khác nhận từ {QTDN["min"]} set. Mua một vài hộp biếu bố mẹ, người thân thì xem <a href="{QTET_PATH}">quà Tết cho gia đình</a>.</p></details>
  <details><summary>Phí giao hàng thế nào?</summary><p>{esc(QTDN["giao"]["mien_phi"])} {esc(QTDN["giao"]["con_lai"])}</p></details>
  <details><summary>Cho xem hộp mẫu trước được không?</summary><p>{esc(QTDN["giao"]["mau"])}</p></details>
  <details><summary>Hạn dùng còn dài không?</summary><p>{esc(QTDN.get("han_dung") or "Hạn dùng in trên vỏ từng món. Bên em báo rõ hạn của lô hàng khi xác nhận đơn.")}</p></details>
  <details><summary>Ai cần lưu ý khi dùng?</summary><p>Bữa Ăn, sữa hạt có các loại hạt; ruốc có mè: người dị ứng xem thành phần trước khi dùng. Ruốc và xì dầu có vị mặn, dùng vừa phải. Người mang thai, cho con bú hoặc đang dùng thuốc hỏi bác sĩ trước khi dùng trà và sữa hạt Curcumin.</p></details>
  <p class="ocx-disc">Các sản phẩm là thực phẩm, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.</p>
</div></section>
</div>
<div class="ocx-bar qtd-bar" id="qtdBar"><span data-qtd-bar><b>Từ {vnd(lo)}</b> mỗi set</span><a class="ocx-btn" href="#set" data-qtd-go data-cta="qtdn_bar">Chọn set</a></div>
<script type="application/json" id="qtdData">{json.dumps(cfg, ensure_ascii=False).replace("</", "<" + chr(92) + "/")}</script>'''
    # ảnh được thay cùng tên: gắn mã nội dung để máy khách và Cloudflare không giữ ảnh cũ
    vv = lambda u: f"{u}?v={hashlib.md5((ROOT / u.lstrip('/')).read_bytes()).hexdigest()[:8]}"
    body = re.sub(r'(?<=src=")/assets/img/products/qtdn-[a-z0-9-]+[.]webp(?=")', lambda m: vv(m.group(0)), body)
    return layout(QTDN_PATH, f'{QTDN["name"]} cho doanh nghiệp 2027', f"Hết Tết, món quà vẫn còn trên bàn ăn. Set quà cho nhân viên, đối tác từ {vnd(lo)}: bữa sáng từ hạt, ruốc chay, trà Quảng Trị. {QTDN["giao"]["ngan"]}, có hóa đơn VAT.",
                  body, og=vv("/assets/img/ads/qtdn-chia-se.jpg"), body_class="page-ocx page-qtdn", noindex=True)


def page_quiz_group():
    """Màn hình lớn chơi nhóm (trà đàm, hội thảo, sự kiện): người dẫn chiếu lên TV/máy chiếu, bấm → / Space / bút trình chiếu để sang câu.
    Cuối buổi hiện mã QR: nhận quà cẩm nang, chơi lại trên điện thoại (thử thách 7 ngày), vào nhóm Zalo; link gắn utm_campaign = tên buổi để CRM đếm khách từ sự kiện.
    JS riêng assets/js/quiz-nhom.js (+ qrcode.js), không tải main.js / đo lường. noindex."""
    qs = [q for q in QUIZ.get("questions") or [] if q.get("q")]
    data = {"questions": qs, "results": sorted(QUIZ.get("results") or [], key=lambda r: -int(r.get("min") or 0)), "title": QUIZ.get("title") or "Bạn còn mấy ngón tay?",
            "gift": {"url": CN_PATH, "title": CN.get("title", "")} if CN_PATH else None, "zalo": "/nhom-zalo/" if SITE.get("zalo_group") else "", "quiz": QUIZ_PATH, "domain": DOMAIN}
    data_js = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    return f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Chơi nhóm – {esc(data["title"])} | {BRAND}</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/assets/fonts/fonts.css?v={VERSION}">
<link rel="stylesheet" href="/assets/css/style.css?v={VERSION}">
</head><body class="gm-body">
<main class="gm" id="gm">
  <header class="gm-top"><img src="/assets/img/brand/logo.webp" alt="{BRAND}" height="56"><span class="gm-step" data-gm-step></span>
    <span class="gm-tools"><button type="button" data-gm-fs title="Toàn màn hình (phím F)">⛶</button></span></header>
  <section class="gm-stage" data-gm-stage></section>
  <footer class="gm-nav"><button type="button" class="gm-btn gm-prev" data-gm-prev>◀ Quay lại</button><span class="gm-hint">Phím → hoặc Space để sang tiếp · F: toàn màn hình</span><button type="button" class="gm-btn gm-next" data-gm-next>Tiếp ▶</button></footer>
</main>
<script type="application/json" id="gm-data">{data_js}</script>
<script src="/assets/js/qrcode.js?v={VERSION}" defer></script>
<script src="/assets/js/quiz-nhom.js?v={VERSION}" defer></script>
</body></html>'''


def post_card(p):
    cat = PCATS.get(p["category"], {}).get("name", "")
    d = datetime.date.fromisoformat(p["date"]).strftime("%d/%m/%Y")
    return f'''<article class="post-card"><a class="post-media" href="/goc-song-lanh/{p["slug"]}/"><img src="{img_url(p["image"], 800)}" alt="{esc(p["title"])}" loading="lazy" width="600" height="600"></a>
<div class="post-body"><div class="post-meta"><span>{esc(cat)}</span> · <time datetime="{p["date"]}">{d}</time></div><h3><a href="/goc-song-lanh/{p["slug"]}/">{esc(p["title"])}</a></h3><p>{esc(p["excerpt"])}</p><a class="more" href="/goc-song-lanh/{p["slug"]}/">{t("Đọc tiếp")} {I["right"]}</a></div></article>'''


def needs_html(active="", compact=False):
    """Khối "Chọn theo nhu cầu": trang chủ (thẻ lớn) và trang danh sách sản phẩm (gọn)."""
    if not NEEDS:
        return ""
    cards = "".join(f'''<a class="nd-card{" active" if n["url"] == active else ""}" href="{n["url"]}" data-cta="need_{n["slug"]}"><span class="nd-ic" aria-hidden="true">{esc(n.get("icon") or "🌿")}</span><span class="nd-tx"><b>{esc(n["name"])}</b>{"" if compact else f'<small>{esc(n.get("desc") or "")}</small>'}</span></a>''' for n in NEEDS)
    if compact:
        return f'<div class="nd-row" aria-label="{t("Chọn theo nhu cầu")}"><span class="nd-lbl">{t("Theo nhu cầu:")}</span>{cards}</div>'
    return f'''<section class="section section-tight nd-sec"><div class="container">
  <h2 class="sec-title">{t("Chọn theo nhu cầu")}</h2>
  <div class="nd-grid">{cards}</div>
</div></section>'''


def page_listing(path, title, products, intro="", crumbs=None, about=""):
    bc, bld = breadcrumb(crumbs or [(title, None)])
    chips = '<a href="/san-pham/" class="chip{}">{}</a>'.format(" active" if path == "/san-pham/" else "", t("Tất cả"))
    for c in CATS:
        href = f"/danh-muc/{c['slug']}/"
        chips += f'<a href="{href}" class="chip{" active" if path == href else ""}">{esc(c["name"])}</a>'
    if HAS_SALE:
        chips += f'<a href="/khuyen-mai/" class="chip{" active" if path == "/khuyen-mai/" else ""}">{t("Khuyến Mãi")}</a>'
    body = f'''<section class="section pt-2"><div class="container">
  <div class="shop-banner">{benefits_banner()}</div>
  {bc}
  <div class="shop-head"><h1 class="shop-title">{esc(title)}</h1>
    <div class="shop-tools"><span class="muted">{tf("{n} sản phẩm", n=len(products))}</span>
    <label class="sort">{t("Sắp xếp")} <select data-sort><option value="default">{t("Mặc định")}</option><option value="price-asc">{t("Giá tăng dần")}</option><option value="price-desc">{t("Giá giảm dần")}</option><option value="name">{t("Tên A–Z")}</option></select></label></div></div>
  {f'<p class="shop-intro">{esc(intro)}</p>' if intro else ''}
  <div class="chips">{chips}</div>
  {needs_html(path, compact=True)}
  {grid(products, "p-grid shop-grid")}
  {f'<div class="cat-about prose">{md(about)}</div>' if about else ""}
</div></section>'''
    desc = intro or tf("{title} chính hãng tại {brand}. Nguồn gốc rõ ràng, giao hàng toàn quốc.", title=title, brand=BRAND)
    return layout(path, title, desc, body, jsonld=[bld])


def section_html(i, s, anchor=None):
    style = s.get("style") or "box"
    if style == "list":
        inner = "<ul>" + "".join(f"<li>{md_inline(x)}</li>" for x in (s.get("items") or []) if x) + "</ul>"
    elif style == "table":
        inner = '<table class="nutri">' + "".join(f"<tr><th>{esc(r.get('label'))}</th><td>{esc(r.get('value'))}</td></tr>" for r in (s.get("rows") or [])) + "</table>"
    else:
        inner = md(s.get("text"))
    anchor = ' id="kiem-nghiem"' if (anchor if anchor is not None else TEST_RE.search(s.get("title") or "")) else ""
    return f'<div class="d-sec d-type-{style}"{anchor}><h3>{i}. {esc(s.get("title"))}</h3><div class="d-box">{inner}</div></div>'


def gift_text():
    w = WEB_OFFER
    if not (w.get("gift_enabled") and w.get("gift_title")):
        return ""
    return f'Tặng <b>{esc(w["gift_title"])}</b>' + (f' (trị giá {esc(w["gift_value"])})' if w.get("gift_value") else "") + (f' {esc(w["gift_how"])}' if w.get("gift_how") else "")


def offer_box(p=None):
    """Khung "Ưu đãi chỉ có khi đặt tại website": trang sản phẩm (p) và trang thanh toán (p=None, gọn)."""
    w, items, compact = WEB_OFFER, [], p is None
    if w.get("headline"):
        items.append(f'<li>{ic("check","wo-ic")}<span><b>{esc(w["headline"])}</b></span></li>')
    if p is not None and p.get("web_off_max"):
        vs = {v["web_off"] for v in p["variants"]} or {p["web_off"]}
        txt = f'<b>{p["web_off_max"]}%</b>' if len(vs) == 1 else tf('đến <b>{pct}%</b>', pct=p["web_off_max"])
        items.append(f'<li>{ic("check","wo-ic")}<span>{tf("Giảm {txt} cho sản phẩm này – đã trừ trực tiếp vào giá", txt=txt)}</span></li>')
    elif p is None and WEB_OFF_MAX and not w.get("headline"):
        items.append(f'<li>{ic("check","wo-ic")}<span>{tf("Giá trên web đã giảm <b>{pct}</b> – trừ trực tiếp vào giá", pct=upto(WEB_OFF_MAX))}</span></li>')
    if gift_text():
        join = ("" if compact else f' <a href="{KH_PATH}?tu=uu_dai_sp" data-cta="khoahoc_offer">Học thử bài 1 →</a>' if KH_PATH and IS_VI
                else f' <a href="{ZALO_GATE}?tu=uu_dai_sp" data-cta="zalo_group_offer">Tham gia nhóm →</a>' if SITE.get("zalo_group") else "")
        items.append(f'<li>{ic("check","wo-ic")}<span>{gift_text()}{join}</span></li>')
    if not items:
        return ""
    return f'<div class="wo-box{" wo-compact" if compact else ""}"><b class="wo-head">🎁 {esc(w.get("label") or t("Ưu đãi chỉ có khi đặt tại website"))}</b><ul>{"".join(items)}</ul></div>'


def combo_parts_html(p):
    """Trang gói: danh sách sản phẩm trong gói + tiết kiệm + miễn phí ship."""
    rows = "".join(f'<li><a href="/san-pham/{x["p"]["slug"]}/"><img src="{pimg(x["p"]["images"][0], True)}" alt="" width="56" height="56" loading="lazy"><span><b>{x["qty"]} × {esc(x["p"]["name"])}</b><small>{esc(x["unit"])}</small></span></a><s>{money(x["base"])}</s></li>' for x in p["parts"])
    save = []  # chỉ 1 mức "tiết kiệm" (so với giá gốc, khớp nhãn Tiết kiệm / -X%); giá mua lẻ trên web chỉ nêu để so sánh
    if p.get("price") and p["parts_base"] > p["price"]:
        save.append(tf('Mua lẻ {a} → <b>Gói chỉ {b}, tiết kiệm {c}</b>', a=money(p["parts_base"]), b=money(p["price"]), c=money(p["parts_base"] - p["price"])))
        if p["parts_web"] > p["price"] and p["parts_web"] != p["parts_base"]:
            save.append(tf('Rẻ hơn cả khi mua lẻ trên web ({a})', a=money(p["parts_web"])))
    ship = f'<span class="cb-ship">🚚 {t("Miễn phí vận chuyển")}</span>' if p.get("free_ship") else ""
    days = f'<span class="cb-ship">📅 {tf("Dùng trong {n} ngày", n=num(p.get("days")))}</span>' if num(p.get("days")) else ""
    return f'''<div class="cb-box"><b class="cb-head">{tf("Gói gồm {n} sản phẩm", n=len(p["parts"]))}</b><ul class="cb-parts">{rows}</ul>
{f'<p class="cb-save">💰 {". ".join(save)}.</p>' if save else ""}<div class="cb-tags">{ship}{days}</div></div>'''


def in_combos_html(p):
    """Trang sản phẩm lẻ: gợi ý các gói có chứa sản phẩm này."""
    cs = [c for c in PRODUCTS if c.get("combo") and c.get("price") and any(x["p"]["slug"] == p["slug"] for x in c.get("parts", []))]  # PRODUCTS = gói đã có bản dịch
    if not cs:
        return ""
    li = "".join(f'<a class="ic-item" href="/san-pham/{c["slug"]}/"><img src="{pimg(c["images"][0], True)}" alt="" width="52" height="52" loading="lazy"><span><b>{esc(c["name"])}</b><small>{tf("{n} sản phẩm · chỉ {price}", n=len(c["parts"]), price=money(c["price"]))}{t(" · miễn phí ship") if c.get("free_ship") else ""}</small></span><i>{t("Xem gói →")}</i></a>' for c in cs)
    return f'<div class="ic-box"><b class="ic-head">💡 {t("Tiết kiệm hơn khi mua theo gói")}</b>{li}</div>'


def nl(t):
    """Chữ nhiều dòng từ /admin → xuống dòng bằng <br>."""
    return "<br>".join(esc(x.strip()) for x in str(t or "").split("\n") if x.strip())


def combo_save_tags(c, cls=""):
    """Nhãn Tiết kiệm / Miễn phí ship / Lộ trình – chỉ hiện quyền lợi khách thật sự nhận được."""
    tags = []
    if c.get("price") and c["parts_base"] > c["price"]:
        tags.append(f'<span class="{cls}save">{tf("Tiết kiệm {amount}", amount=money(c["parts_base"] - c["price"]))}</span>')
    if c.get("free_ship"):
        tags.append(f"<span>🚚 {t('Miễn phí vận chuyển')}</span>")
    if c.get("roadmap_link"):
        tags.append(f'<span>🎁 {tf("Lộ trình đồng hành {n} ngày", n=num(c.get("days")) or "")}</span>')
    return "".join(tags)


def combo_bens(c):
    """Lợi ích của gói (Ăn lành hơn – Bữa phụ tốt hơn – Uống lành hơn), lấy từ ô Lợi ích của từng sản phẩm trong gói."""
    return [x for x in c.get("parts", []) if x["it"].get("benefit")]


def combo_card_v2(c):
    """Thẻ gói "khởi động" ở trang chủ: tên gói → thông điệp → ảnh → lợi ích → giá → nút (thứ tự trên điện thoại)."""
    url = f'/san-pham/{c["slug"]}/'
    bens = ""
    for x in combo_bens(c):
        it = x["it"]
        note = f'<p>{esc(it["note"])}</p>' if it.get("note") else ""
        bens += f'<li><span class="cbh-ic" aria-hidden="true">{esc(it.get("icon") or "✓")}</span><div><b>{esc(it["benefit"])}</b><small>{esc(it.get("title") or x["p"]["name"])}</small>{note}</div></li>'
    eye = f'<span class="cbh-eye">{esc(c["eyebrow"])}</span>' if c.get("eyebrow") else ""
    tagline = f'<p class="cbh-tagline">{esc(c["tagline"])}</p>' if c.get("tagline") else ""
    sub = f'<p class="cbh-sub">{esc(c["subline"])}</p>' if c.get("subline") else ""
    if c.get("journey"):
        more = f'<a class="btn btn-lg btn-ghost" href="{url}#cach-trai-nghiem" data-cta="combo_how_home">{t("Xem cách trải nghiệm")}</a>'
    else:
        more = f'<a class="btn btn-lg btn-ghost" href="{url}">{t("Xem chi tiết")}</a>'
    return f'''<article class="cbh-card cbh-v2">
<div class="cbh-head">{eye}<h3><a href="{url}">{esc(c["headline"])}</a></h3>{tagline}{sub}</div>
<a class="cbh-media" href="{url}"><img src="{pimg(c["images"][0])}" alt="{esc(c["name"])}" width="1000" height="1000" loading="lazy"></a>
<div class="cbh-body">{f'<ul class="cbh-bens">{bens}</ul>' if bens else ""}
<div class="cbh-buy">{price_html(c, "price big")}<div class="cbh-tags">{combo_save_tags(c, "cbh-")}</div></div>
<div class="cbh-btns"><button class="btn btn-lg btn-buy cbh-cta" data-buy-now="{c["slug"]}" data-cta="combo_start_home">{esc(c.get("cta") or t("Mua ngay"))}</button>{more}</div></div></article>'''


def combos_home():
    cs = [c for c in home_products() if c.get("combo") and c.get("price")]
    if not cs:
        return ""
    cards = ""
    for c in cs:
        if c.get("headline"):
            cards += combo_card_v2(c)
            continue
        save = f'<span class="cbh-save">{tf("Tiết kiệm {amount}", amount=money(c["parts_base"] - c["price"]))}</span>' if c["parts_base"] > c["price"] else ""
        parts = "".join(f"<li>{esc(x['label'])}</li>" for x in c["parts"])
        fs_tag = f'<span>🚚 {t("Miễn phí ship")}</span>'
        cards += f'''<article class="cbh-card"><a class="cbh-media" href="/san-pham/{c["slug"]}/"><img src="{pimg(c["images"][0])}" alt="{esc(c["name"])}" width="1000" height="1000" loading="lazy"></a>
<div class="cbh-body"><h3><a href="/san-pham/{c["slug"]}/">{esc(c["name"])}</a></h3><ul class="cbh-parts">{parts}</ul>
{price_html(c)}<div class="cbh-tags">{save}{fs_tag if c.get("free_ship") else ""}</div>
<div class="cbh-btns"><button class="btn" data-buy-now="{c["slug"]}">{ic("bolt")} {t("Mua ngay")}</button><a class="btn btn-outline" href="/san-pham/{c["slug"]}/">{t("Xem chi tiết")}</a></div></div></article>'''
    return f'''<section class="section pt-0"><div class="container">
  <h2 class="sec-title">{t("Gói Giải Pháp Sống Lành")}</h2>
  <div class="cbh-grid">{cards}</div>
</div></section>'''


def combo_cta(p, where):
    return f'<button class="btn btn-lg btn-buy cbl-cta" data-buy-now="{p["slug"]}" data-cta="combo_start_{where}">{esc(p.get("cta") or t("Mua ngay"))}</button>'


def combo_hero_head(p):
    """Trang gói: eyebrow + tiêu đề + câu dẫn (trên điện thoại đứng trước ảnh)."""
    h = p["hero"]
    eye = f'<span class="cbl-eye">{esc(h["eyebrow"])}</span>' if h.get("eyebrow") else ""
    sub = f'<p class="cbl-sub">{nl(h["sub"])}</p>' if h.get("sub") else ""
    return f'<div class="cbl-head">{eye}<h1 class="p-title cbl-title">{nl(h.get("title") or p["name"])}</h1>{sub}</div>'


def combo_hero_info(p):
    """Trang gói: mô tả → 3 lợi ích → giá → nút chính → câu nhỏ dưới nút."""
    h = p["hero"]
    desc = f'<p class="cbl-desc">{nl(h["desc"])}</p>' if h.get("desc") else ""
    bens = "".join(f'<li><span aria-hidden="true">{esc(x["it"].get("icon") or "✓")}</span>{esc(x["it"]["benefit"])}</li>' for x in combo_bens(p))
    note = f'<p class="cbl-micro">{esc(p["cta_note"])}</p>' if p.get("cta_note") else ""
    return f'''{desc}{f'<ul class="cbl-bens">{bens}</ul>' if bens else ""}
<div class="cbl-price" id="pPrice">{price_html(p, "price big")}<div class="cbh-tags">{combo_save_tags(p, "cbh-")}</div></div>
<div class="cbl-main">{combo_cta(p, "hero")}{note}</div>'''


def combo_landing(p):
    """Trang gói: các phần dưới hero – vấn đề → giải pháp → 10 ngày → nhận được gì → giá & nút cuối trang."""
    out = []
    pa = p.get("pains") or {}
    if [x for x in pa.get("items") or [] if x]:
        li = "".join(f"<li>{ic('check', 'cbl-ck')}<span>{esc(x)}</span></li>" for x in pa["items"] if x)
        callout = f'<p class="cbl-callout">{nl(pa["callout"])}</p>' if pa.get("callout") else ""
        out.append(f'<section class="cbl-sec cbl-pains"><h2 class="cbl-h2">{nl(pa.get("title"))}</h2><ul class="cbl-checks">{li}</ul>{callout}</section>')
    so, bens = p.get("solution") or {}, combo_bens(p)
    if bens:
        cards = ""
        for i, x in enumerate(bens, 1):
            it, q = x["it"], x["p"]
            quote = f'<blockquote>“{esc(it["quote"])}”</blockquote>' if it.get("quote") else ""
            cards += f'''<article class="cbl-card"><a class="cbl-card-img" href="/san-pham/{q["slug"]}/"><img src="{pimg(q["images"][0], True)}" alt="{esc(q["name"])}" width="480" height="480" loading="lazy"><span class="cbl-no">{i:02d}</span></a>
<b class="cbl-ben">{esc(it.get("icon") or "")} {esc(it["benefit"])}</b><h3><a href="/san-pham/{q["slug"]}/">{esc(it.get("title") or q["name"])}</a></h3>
<p>{esc(it.get("detail") or it.get("note") or "")}</p>{quote}</article>'''
        intro = f'<p class="cbl-lead">{nl(so["intro"])}</p>' if so.get("intro") else ""
        out.append(f'<section class="cbl-sec"><h2 class="cbl-h2 center">{nl(so.get("title") or t("3 thay đổi nhỏ"))}</h2>{intro}<div class="cbl-cards">{cards}</div></section>')
    jo = p.get("journey") or {}
    steps = [x for x in jo.get("steps") or [] if x.get("text")]
    if steps:
        st = "".join(f'<li><b>{esc(x.get("label"))}</b><span>{esc(x["text"])}</span></li>' for x in steps)
        sub = f'<p class="cbl-lead center"><b>{nl(jo["sub"])}</b></p>' if jo.get("sub") else ""
        quote = f'<blockquote class="cbl-quote">“{nl(jo["quote"])}”</blockquote>' if jo.get("quote") else ""
        road = f'<p class="center"><a class="btn btn-lg btn-outline" href="{esc(p["roadmap_link"])}" target="_blank" rel="noopener" data-cta="combo_roadmap">{tf("Xem lộ trình {n} ngày", n=num(p.get("days")) or "")}</a></p>' if p.get("roadmap_link") else ""
        out.append(f'<section class="cbl-sec cbl-journey" id="cach-trai-nghiem"><h2 class="cbl-h2 center">{nl(jo.get("title"))}</h2>{sub}<ol class="cbl-steps">{st}</ol>{quote}{road}</section>')
    rc = p.get("receive") or {}
    if rc.get("title"):
        li = [f'{x["qty"]:02d} {x["it"].get("title") or x["p"]["name"]}' + (f' · {x["unit"]}' if x["unit"] else "") for x in p["parts"]]
        li += [t("Miễn phí vận chuyển")] if p.get("free_ship") else []
        li += [tf('Lộ trình trải nghiệm Sống Lành {n} ngày', n=num(p.get("days")) or "")] if p.get("roadmap_link") else []
        li += [x for x in rc.get("extras") or [] if x]
        rows = "".join(f"<li>{ic('check', 'cbl-ck')}<span>{esc(x)}</span></li>" for x in li)
        out.append(f'<section class="cbl-sec cbl-receive"><h2 class="cbl-h2">{nl(rc["title"])}</h2><ul class="cbl-checks">{rows}</ul></section>')
    fi = p.get("final") or {}
    if fi.get("title"):
        sub = f'<p class="cbl-final-sub">{nl(fi["sub"])}</p>' if fi.get("sub") else ""
        note = f'<p class="cbl-micro">{esc(fi["note"])}</p>' if fi.get("note") else ""
        out.append(f'<section class="cbl-final"><h2>{nl(fi["title"])}</h2>{sub}{price_html(p, "price big")}<div class="cbh-tags">{combo_save_tags(p, "cbh-")}</div>{combo_cta(p, "final")}{note}</section>')
    return f'<div class="cbl" data-product="{p["slug"]}">{"".join(out)}</div>' if out else ""


def page_product(p):
    path = f"/san-pham/{p['slug']}/"
    cat = CAT_BY.get(p["category"])
    bc, bld = breadcrumb([(t("Sản phẩm"), "/san-pham/"), (cat["name"], f"/danh-muc/{cat['slug']}/"), (p["name"], None)])
    d = discount(p)
    main_imgs = "".join(f'<a class="g-slide{" is-active" if i == 0 else ""}" href="{pimg(im)}" data-lightbox="product" data-index="{i}"><img src="{pimg(im)}" alt="{esc(p["name"])} – {t("ảnh")} {i+1}" width="1000" height="1000"{" fetchpriority=high" if i == 0 else " loading=lazy"}></a>' for i, im in enumerate(p["images"]))
    thumbs = "".join(f'<button class="g-thumb{" is-active" if i == 0 else ""}" data-thumb="{i}" aria-label="{t("Ảnh")} {i+1}"><img src="{pimg(im, True)}" alt="" width="120" height="120" loading="lazy"></button>' for i, im in enumerate(p["images"]))
    badge = f'<span class="badge-sale">-{d}%</span>' if d else ""
    variants = ""
    if p.get("variants"):
        best = max(((discount(v), i) for i, v in enumerate(p["variants"]) if (v.get("units") or 0) >= 2 and v.get("price")), default=(0, -1))
        opts = "".join(v_opt(i, v, p, i == best[1] and best[0] > 0, i == p.get("vdef", 0)) for i, v in enumerate(p["variants"]))
        variants = f'<div class="variants"><span class="lbl">{t("Chọn quy cách:")}</span><div class="v-opts">{opts}</div></div>'
    unit = f'<p class="unit"><span class="lbl">{t("Quy cách:")}</span> {esc(p["unit"])}</p>' if p.get("unit") else ""
    _bset = {(b or "").strip().lower() for b in (p.get("badges") or [])}  # ý đã có trong khung "Vì sao nên chọn" thì không lặp lại
    highlights = "".join(f"<li>{ic('check','hl-ic')}{esc(h)}</li>" for h in p.get("highlights", []) if h and h.strip().lower() not in _bset)
    purchasable = p.get("price") is not None or any(v.get("price") is not None for v in p.get("variants", []))
    if purchasable:
        buy = f'''<div class="buy-box">
  <div class="qty-line"><span class="lbl" id="qtyLbl">{t("Số lượng")}</span><div class="qty" data-qty role="group" aria-labelledby="qtyLbl"><button type="button" data-qminus aria-label="{t("Giảm số lượng")}">−</button><input type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="{t("Số lượng")}" id="qtyInput"><button type="button" data-qplus aria-label="{t("Tăng số lượng")}">+</button></div></div>
  <div class="buy-btns"><button class="btn btn-lg btn-buy" data-buy-now="{p["slug"]}">{ic("bolt")} {t("Mua ngay")}</button>
  <button class="btn btn-outline btn-lg" data-add-detail="{p["slug"]}">{ic("cart")} {t("Thêm vào giỏ hàng")}</button></div>
  <a class="btn btn-lg btn-zalo buy-zalo" href="{zalo_link()}" target="_blank" rel="noopener">{ic("zalo")} {t("Hỏi tư vấn qua Zalo")}</a>
  {tv_callout(p)}
</div>'''
    else:
        buy = f'''<div class="contact-price"><p>{t("Sản phẩm đang cập nhật giá trên website. Anh/chị vui lòng liên hệ để được báo giá và ưu đãi tốt nhất.")}</p></div>
  <div class="buy-row"><a class="btn btn-lg btn-buy" href="tel:{tel(SITE["hotline"])}">{ic("phone")} {t("Gọi")} {esc(SITE["hotline"])}</a>
  <a class="btn btn-lg btn-zalo" href="{zalo_link()}" target="_blank" rel="noopener">{ic("zalo")} {t("Tư vấn qua Zalo")}</a></div>'''
    landing = bool(p.get("combo") and p.get("hero"))  # gói "khởi động": hero + các phần thuyết phục, nút chính là lời mời bắt đầu
    if landing and purchasable:
        buy = f'''<div class="qty-row"><div class="qty" data-qty><button type="button" data-qminus aria-label="{t("Giảm số lượng")}">−</button><input type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="{t("Số lượng")}" id="qtyInput"><button type="button" data-qplus aria-label="{t("Tăng số lượng")}">+</button></div>
  <button class="btn btn-outline" data-add-detail="{p["slug"]}">{t("Thêm vào giỏ hàng")}</button></div>
  <div class="buy-row"><a class="btn btn-zalo" href="{zalo_link()}" target="_blank" rel="noopener">{ic("zalo")} {t("Tư vấn qua Zalo")}</a></div>'''
    has_cert = any(TEST_RE.search(s.get("title") or "") for s in p.get("sections", []))
    cert_img = f' data-cert-img="{esc(pimg(p["test_cert_img"]))}"' if p.get("test_cert_img") else ""
    badges = "".join((f'<a class="p-badge" href="#kiem-nghiem" data-cert{cert_img}>✓ {esc(b)}</a>' if has_cert and (TEST_RE.search(b) or "nifc" in b.lower()) else f'<span class="p-badge">✓ {esc(b)}</span>')
                     for b in (p.get("badges") or []) if b)
    v0 = p["variants"][p.get("vdef", 0)] if p.get("variants") else p
    proof_cta, proof_box = proof_drawer(p)
    unit_line = f'<p class="p-unit">{t("Quy cách:")} <b>{esc(p["unit"])}</b></p>' if p.get("unit") and not p.get("variants") and not p.get("combo") else ""
    why = "".join(f"<li>{ic('check', 'ic why-ic')}<span>{esc(b)}</span></li>" for b in (p.get("badges") or []) if b)
    why_box = f'<div class="p-why"><b class="p-why-h">{tf("Vì sao nên chọn {name}?", name=esc(p.get("short_name") or p["name"]))}</b><ul>{why}</ul>{proof_cta}</div>' if (why or proof_cta) and not landing else ""
    if landing:
        info_top = combo_hero_info(p)
    else:
        info_top = f'''<h1 class="p-title">{esc(p["name"])}</h1>{f'<a class="p-rating" href="#danh-gia">{stars_html(p)}</a>' if rating_of(p) else ""}
      <div class="p-summary">{p["summary"]}</div>
      <div class="p-price" id="pPrice">{price_html(v0, "price big", off=True)}<div class="p-save" id="pSave">{save_text(v0)}</div><div class="p-per" id="pPer">{per_serving(v0, p)}</div>{unit_line}{f'<p class="p-ship" id="pShip">{ship_hint(p, v0)}</p>' if purchasable else ""}</div>'''
    share_url = DOMAIN + path
    proof_i = next((i for i, s in enumerate(p.get("sections", []), 1) if PROOF_ANCHOR_RE.search(s.get("title") or "")), 0)
    sections = "".join(section_html(i, s, i == proof_i) for i, s in enumerate(p.get("sections", []), 1))
    disc = f'<p class="disclaimer">{esc(p["disclaimer"])}</p>' if p.get("disclaimer") else ""
    related = [x for x in PRODUCTS if x["slug"] != p["slug"] and x["category"] == p["category"]]
    related += [x for x in PRODUCTS if x["slug"] != p["slug"] and x not in related]
    faqs = product_faqs(p, purchasable)
    cb = chat_cfg()
    ask_btn = f'<div class="pfaq-ask"><span>Chưa thấy câu anh/chị cần?</span><button type="button" class="btn btn-outline" data-chat="Cho em hỏi về {esc(p.get("short_name") or p["name"])}: " data-chat-from="product_faq">💬 Hỏi {esc(cb["name"])} – trả lời ngay</button></div>' if cb else ""
    faq_box = f'<section class="pfaq-wrap" id="hoi-dap"><h2 class="sec-title left">{t("Câu hỏi thường gặp")}</h2>' + "".join(
        f'<details class="pfaq-q"><summary>{esc(q)}</summary><div class="pfaq-a">{md(a)}</div></details>' for q, a in faqs) + ask_btn + "</section>" if faqs else ""
    body = f'''<section class="section pt-2"><div class="container">
  {bc}
  <div class="product{" product-cbl" if landing else ""}" data-product="{p["slug"]}">
    {combo_hero_head(p) if landing else ""}<div class="gallery" id="gallery">
      <div class="g-main">{badge}{main_imgs}<span class="g-zoom">{I["zoom"]}</span>
      <button class="g-nav prev" data-gprev aria-label="Ảnh trước">{I["left"]}</button><button class="g-nav next" data-gnext aria-label="Ảnh sau">{I["right"]}</button></div>
      <div class="g-thumbs">{thumbs}</div>
    </div>
    <div class="p-info">
      {info_top}
      {"" if landing else (combo_parts_html(p) if p.get("combo") else "")}{variants}
      {buy}
      {trust_line(p) if purchasable else ""}
      {why_box}
      {combo_parts_html(p) if landing else ""}
      {offer_box(p) if purchasable else ""}
      {"" if p.get("combo") else in_combos_html(p)}
      {f'<ul class="p-highlights">{highlights}</ul>' if highlights else ""}
      <div class="p-meta"><p><b>SKU:</b> {esc(p["sku"])}</p><p><b>{t("Danh mục:")}</b> <a href="/danh-muc/{cat["slug"]}/">{esc(cat["name"])}</a>, <a href="/san-pham/">{t("Toàn bộ sản phẩm")}</a></p></div>
      <div class="share"><b>{t("Chia sẻ")}</b>
        <a href="https://www.facebook.com/sharer/sharer.php?u={share_url}" target="_blank" rel="noopener" aria-label="{t("Chia sẻ Facebook")}">{I["facebook"]}</a>
        <a href="https://zalo.me/share?url={share_url}" target="_blank" rel="noopener" aria-label="{t("Chia sẻ Zalo")}" class="z">Z</a>
        <button data-copy="{share_url}" aria-label="{t("Sao chép liên kết")}">🔗</button>
        <button class="wish-lg" data-wish="{p["slug"]}" aria-label="{t("Yêu thích")}">{I["heart"]}<span>{t("Yêu thích")}</span></button>
      </div>
    </div>
  </div>
  {origin_story(p)}
  {videos_html(p)}
  {reviews_html(p)}
  {combo_landing(p) if landing else ""}

  <div class="tabs" data-tabs>
    <div class="tab-nav" role="tablist"><button role="tab" class="is-active" data-tab="desc">{t("Mô tả")}</button><button role="tab" data-tab="ship">{t("Giao hàng & đổi trả")}</button></div>
    <div class="tab-panel is-active" data-panel="desc">
      <div class="desc-intro">{p["summary"]}</div>
      {sections}
      {disc}
    </div>
    <div class="tab-panel" data-panel="ship">
      <div class="d-sec"><div class="d-box"><ul>
        <li>{t("Giao hàng toàn quốc; nội thành Hà Nội 1–2 ngày, tỉnh thành khác 2–5 ngày làm việc.")}</li>
        <li>{t("Được kiểm tra hàng trước khi thanh toán.")}</li>
        <li>{t("Đổi trả trong 7 ngày nếu sản phẩm lỗi do nhà sản xuất hoặc hư hỏng khi vận chuyển.")}</li>
        <li>{t('Chi tiết: <a href="/chinh-sach-giao-hang/">Chính sách giao hàng</a> · <a href="/chinh-sach-doi-tra/">Chính sách đổi trả</a>')}</li>
      </ul></div></div>
    </div>
  </div>

  {faq_box}
  <h2 class="sec-title left">{t("Sản phẩm tương tự")}</h2>
  {grid(related[:4], "p-grid related-grid")}
</div></section>
{satc_html(p) if purchasable else ""}{proof_box}'''
    ld = {"@context": "https://schema.org", "@type": "Product", "name": p["name"], "sku": p["sku"], "url": DOMAIN + path,
          "image": [DOMAIN + pimg(i) for i in p["images"]], "description": strip_tags(md_inline(p["summary"])),
          "brand": {"@type": "Brand", "name": BRAND}, "category": cat["name"]}
    if p.get("manufacturer"):
        ld["manufacturer"] = {"@type": "Organization", "name": p["manufacturer"]}
    prices = [v["price"] for v in p.get("variants", []) if v.get("price") is not None] or ([p["price"]] if p.get("price") is not None else [])
    if prices:
        ld["offers"] = [offer_ld(p, v.get("price"), DOMAIN + path, v.get("name")) for v in p["variants"] if v.get("price") is not None] \
            if len(prices) > 1 else offer_ld(p, prices[0], DOMAIN + path)
    if rating_of(p):  # chỉ khi có ≥ 3 đánh giá thật
        ld["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": rating_of(p)[0], "reviewCount": rating_of(p)[1], "bestRating": 5, "worstRating": 1}
    desc = strip_tags(p["summary"])[:158]
    lds = [ld, bld]
    if faqs:  # Google ít khi hiện khung hỏi đáp cho web bán hàng, nhưng ChatGPT / Gemini / Perplexity đọc dạng này rất tốt
        lds.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": strip_tags(md(a)).strip()}} for q, a in faqs]})
    sv = (p.get("story") or {}).get("video") or {}
    if yt_id(sv.get("youtube")):  # video câu chuyện → VideoObject cho Google
        vid = yt_id(sv["youtube"])
        thumb = (DOMAIN + img_url(sv["image"], 1200)) if sv.get("image") else f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
        lds.append({"@context": "https://schema.org", "@type": "VideoObject", "name": sv.get("title") or p["name"],
                    "description": sv.get("caption") or sv.get("title") or p["name"], "thumbnailUrl": [thumb],
                    "uploadDate": sv.get("upload_date") or "2026-10-16", "embedUrl": f"https://www.youtube-nocookie.com/embed/{vid}",
                    "contentUrl": f"https://www.youtube.com/watch?v={vid}"})
    return layout(path, p["name"], desc, body, og=pimg(p["images"][0]), jsonld=lds, body_class="page-product", preload=pimg(p["images"][0]))


def ship_fee_for(price, p=None):
    """Phí ship khi mua 1 món giá price (theo cài đặt chung ở /admin)."""
    th, fee = SITE.get("free_ship_threshold") or 0, SITE.get("shipping_fee") or 0
    return 0 if (p and p.get("free_ship")) or (th and price >= th) else fee


def offer_ld(p, price, url, name=None):
    """Offer cho Google (giá, còn hàng, phí ship, đổi trả 7 ngày khi lỗi NSX – theo /chinh-sach-doi-tra/)."""
    o = {"@type": "Offer", "priceCurrency": "VND", "price": price, "availability": "https://schema.org/InStock", "url": url,
         "itemCondition": "https://schema.org/NewCondition", "seller": {"@type": "Organization", "name": BRAND},
         "shippingDetails": {"@type": "OfferShippingDetails",
                             "shippingRate": {"@type": "MonetaryAmount", "value": ship_fee_for(price, p), "currency": "VND"},
                             "shippingDestination": {"@type": "DefinedRegion", "addressCountry": "VN"},
                             "deliveryTime": {"@type": "ShippingDeliveryTime",
                                              "handlingTime": {"@type": "QuantitativeValue", "minValue": 0, "maxValue": 1, "unitCode": "DAY"},
                                              "transitTime": {"@type": "QuantitativeValue", "minValue": 1, "maxValue": 5, "unitCode": "DAY"}}},
         "hasMerchantReturnPolicy": {"@type": "MerchantReturnPolicy", "applicableCountry": "VN",
                                     "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow", "merchantReturnDays": 7,
                                     "returnMethod": "https://schema.org/ReturnByMail", "itemDefectReturnFees": "https://schema.org/FreeReturn",
                                     "merchantReturnLink": DOMAIN + lp("/chinh-sach-doi-tra/")}}
    if name:
        o["name"] = name
    return o


def product_faqs(p, purchasable=True):
    """Hỏi đáp của sản phẩm: các câu soạn ở /admin (ô "Hỏi đáp") + 1 câu "mua ở đâu, phí ship" tự tạo từ cài đặt chung (luôn đúng số mới nhất)."""
    out = [((x.get("q") or "").strip(), (x.get("a") or "").strip()) for x in (p.get("faq") or []) if isinstance(x, dict)]
    out = [(q, a) for q, a in out if q and a]
    if purchasable and not p.get("combo"):
        th, fee = SITE.get("free_ship_threshold") or 0, SITE.get("shipping_fee") or 0
        ship = t("miễn phí vận chuyển") if p.get("free_ship") else (tf("phí giao hàng {fee}, miễn phí cho đơn từ {th}", fee=money(fee), th=money(th)) if th and fee else "")
        out.append((tf("Mua {name} chính hãng ở đâu? Phí giao hàng bao nhiêu?", name=p.get("short_name") or p["name"]),
                    tf("Anh/chị đặt trực tiếp trên website {site} (bấm **Mua ngay** hoặc **Thêm vào giỏ hàng**), hoặc nhắn Zalo / gọi hotline **{hotline}**. "
                       "Giao hàng toàn quốc{ship}. Được kiểm tra hàng trước khi thanh toán; đổi trả trong 7 ngày nếu sản phẩm lỗi do nhà sản xuất.",
                       site=DOMAIN.split("//")[-1], hotline=SITE["hotline"], ship=(", " + ship) if ship else "")))
    return out


PROOF_ANCHOR_RE = re.compile(r"kiểm nghiệm|chứng nhận|pháp lý|testing|tested|certif|legal", re.I)
LEGAL_RE = re.compile(r"pháp lý|legal", re.I)
PROOF_RE = re.compile(r"kiểm nghiệm|chứng nhận|pháp lý|tiêu chuẩn|xuất xứ|testing|tested|certif|legal|standard|origin", re.I)
TEST_RE = re.compile(r"kiểm nghiệm|testing|tested|lab test", re.I)  # mục / huy hiệu "Kiểm nghiệm" (bản dịch: "Lab testing"…)


def proof_drawer(p):
    """Nút "Xem hồ sơ chất lượng" + khung trượt: CHỈ hiện tài liệu có thật trong dữ liệu sản phẩm –
    hồ sơ có cấu trúc (proofs: đơn vị, ngày, phạm vi, ảnh/PDF), ảnh phiếu kiểm nghiệm, ảnh nhãn thật, và các mục mô tả về tiêu chuẩn/kiểm nghiệm/pháp lý/xuất xứ.
    Không có gì thì không hiện nút. Logic mở/đóng trong main.js (initProof)."""
    if p.get("combo"):
        return "", ""
    secs = [s for s in p.get("sections", []) if PROOF_RE.search(s.get("title") or "")]
    proofs = [x for x in (p.get("proofs") or []) if x.get("title") and (x.get("org") or x.get("file"))]
    if proofs:  # đã có danh sách giấy tờ (kèm ảnh) thì bỏ mục "Hồ sơ pháp lý" của phần mô tả để không lặp giấy/ảnh
        secs = [s for s in secs if not LEGAL_RE.search(s.get("title") or "")]
    labels = [x for x in (p.get("label_imgs") or []) if x]
    cert = p.get("test_cert_img")
    if not (secs or proofs or labels or cert):
        return "", ""
    def doc(url, alt):
        u = pimg(url) if not str(url).lower().endswith(".pdf") else url
        if str(url).lower().endswith(".pdf"):
            return f'<a class="pf-pdf" href="{esc(u)}" target="_blank" rel="noopener">📄 {t("Mở tài liệu PDF:")} {esc(alt)}</a>'
        return f'<a class="pf-img" href="{esc(u)}" target="_blank" rel="noopener"><img src="{esc(u)}" alt="{esc(alt)}" loading="lazy"></a>'
    parts = []
    for x in proofs:
        meta = "".join(f"<li><b>{k}:</b> {esc(x[n])}</li>" for k, n in ((t("Đơn vị"), "org"), (t("Ngày"), "date"), (t("Phạm vi"), "scope"), (t("Số hiệu"), "number")) if x.get(n))
        parts.append(f'<div class="pf-doc"><h3>{esc(x["title"])}</h3>{f"<ul>{meta}</ul>" if meta else ""}{doc(x["file"], x["title"]) if x.get("file") else ""}</div>')
    if cert:
        parts.append(f'<div class="pf-doc"><h3>{t("Phiếu kiểm nghiệm")}</h3>{doc(cert, t("Phiếu kiểm nghiệm") + " " + p["name"])}</div>')
    if labels:
        parts.append(f'<div class="pf-doc"><h3>{t("Ảnh nhãn thật trên bao bì")}</h3>' + "".join(doc(u, tf("Nhãn thật {name} – ảnh {i}", name=p["name"], i=i)) for i, u in enumerate(labels, 1)) + "</div>")
    for s in secs:
        style = s.get("style") or "box"
        inner = ("<ul>" + "".join(f"<li>{md_inline(x)}</li>" for x in (s.get("items") or []) if x) + "</ul>") if style == "list" else md(s.get("text"))
        inner = re.sub(r'<p class="hs-grid">.*?</p>', "", inner, flags=re.S)  # lưới ảnh giấy tờ đã có ở danh sách giấy tờ
        inner = inner.replace('data-lightbox="', 'data-lightbox="pd-')  # ảnh còn lại: nhóm riêng, không lặp với ảnh ở trang
        parts.append(f'<div class="pf-doc pf-sec"><h3>{esc(s.get("title"))}</h3>{inner}</div>')
    has_docs = bool(cert or labels or any(x.get("file") for x in proofs))
    label = t("Xem phiếu kiểm nghiệm & nhãn thật" if (cert or any(x.get("file") for x in proofs)) and labels else
              "Xem phiếu kiểm nghiệm" if cert or any(x.get("file") for x in proofs) else
              "Xem nhãn thật & hồ sơ chất lượng" if labels else "Xem hồ sơ chất lượng")
    cta = f'<button type="button" class="pf-open" data-proof aria-haspopup="dialog" aria-controls="proofBox"><span class="pf-ic" aria-hidden="true">📄</span><span>{label}</span><i aria-hidden="true">›</i></button>'
    disc = f'<p class="pf-note">{esc(p["disclaimer"])}</p>' if p.get("disclaimer") else ""
    box = f'''<div class="pf" id="proofBox" hidden><div class="pf-box" role="dialog" aria-modal="true" aria-labelledby="pfTitle">
  <div class="pf-head"><h2 id="pfTitle">{t("Hồ sơ chất lượng")}</h2><button type="button" class="icon-btn pf-x" data-proof-close aria-label="{t("Đóng")}">{I["close"]}</button></div>
  <div class="pf-body"><p class="pf-lead">{esc(p["name"])}{"" if has_docs else t(" · Thông tin dưới đây lấy từ hồ sơ công bố của sản phẩm.")}</p>{"".join(parts)}{disc}</div>
</div></div>'''
    return cta, box


UNIT_WORDS = ("hộp", "hũ", "chai", "gói", "túi", "lọ", "bịch")


def unit_word(p, v):
    if not IS_VI:
        return t("sản phẩm")  # tiếng Anh: "items" (tên quy cách đã dịch không tách được chữ đơn vị)
    w = ((v.get("name") if v is not p else p.get("unit")) or "").strip().split(" ")[0].lower()
    return w if w in UNIT_WORDS else "sản phẩm"


def ship_hint(p, v):
    """Dòng ship trong khung giá – tính theo giá quy cách: "Mua từ 2 chai được miễn phí vận chuyển". JS (shipHint) cập nhật theo số lượng."""
    th, fee, price = SITE.get("free_ship_threshold") or 0, SITE.get("shipping_fee") or 0, v.get("price")
    if p.get("free_ship"):
        return t("🚚 Được <b>miễn phí vận chuyển</b>")
    if not th or not fee or not price:
        return t("🚚 Giao hàng toàn quốc")
    n = -(-th // price)
    if n <= 1:
        return t("🚚 Được <b>miễn phí vận chuyển</b>")
    if n <= 5:
        return tf("🚚 Mua từ <b>{n} {unit}</b> được miễn phí vận chuyển", n=n, unit=unit_word(p, v))
    return tf("🚚 Đơn từ <b>{amount}</b> được miễn phí vận chuyển", amount=money(th).replace(' ₫', 'đ'))


def save_text(v):
    d = discount(v)
    return tf('Tiết kiệm <b>{amount}</b> so với giá gốc', amount=money(v["regular_price"] - v["price"])) if d else ""


def v_opt(i, v, p=None, best=False, sel=False):
    """Nút chọn quy cách: tên + giá (người lớn tuổi không phải bấm thử mới biết giá).
    Quy cách nhiều hộp: thêm "≈ giá/hộp", "-X%" (so với giá gốc, khớp nhãn giảm giá) và nhãn "Lợi nhất" cho combo tiết kiệm nhiều nhất."""
    price = f"<small>{money(v['price'])}</small>" if v.get("price") is not None else ""
    extra, u, d = [], v.get("units") or 0, discount(v)
    if u >= 2 and v.get("price") and p:
        uw = unit_word(p, p["variants"][0]) if IS_VI else "unit"
        uw = uw if uw != "sản phẩm" else "hộp"
        extra.append(f'≈ {money(round(v["price"] / u / 1000) * 1000).replace(" ₫", "đ")}/{uw}')
    if d and u >= 2:  # quy luật 100 (Hiệu ứng chim mồi): từ 100.000đ ghi số tiền tiết kiệm, dưới 100.000đ ghi %
        save = (v.get("regular_price") or 0) - v["price"]
        extra.append(tf('<b>tiết kiệm {amount}</b>', amount=money(save).replace(" ₫", "đ")) if v["price"] >= 100000 and save > 0 else f'<b>-{d}%</b>')
    more = f'<i class="v-per">{" · ".join(extra)}</i>' if extra else ""
    tag = f'<em class="v-best">{t("Lợi nhất")}</em>' if best else ""
    on = "true" if sel else "false"
    return f'<button type="button" class="v-opt{" is-active" if sel else ""}{" v-has-best" if best else ""}" data-variant="{i}" aria-pressed="{on}">{tag}<span>{esc(v["name"])}</span>{price}{more}</button>'


def satc_html(p):
    """Thanh mua nhanh dính đáy (chỉ điện thoại < 768px): tên + quy cách, tổng tiền theo số lượng, − số lượng +, Thêm vào giỏ.
    Chỉ hiện sau khi khách đã cuộn qua hẳn nút Mua ngay. Logic trong main.js (initSatc) – mọi thao tác dùng lại ô số lượng và nút Thêm vào giỏ gốc."""
    v0 = p["variants"][p.get("vdef", 0)] if p.get("variants") else p
    return f'''<div class="satc" id="satc" role="region" aria-label="{t("Thanh mua nhanh")}" aria-hidden="true" inert>
  <div class="satc-row"><div class="satc-txt"><div class="satc-name">{esc(p.get("short_name") or p["name"])}</div><div class="satc-var" id="satcVar">{esc(v0.get("name") or p.get("unit") or "")}</div></div>
  <div class="satc-sum" aria-live="polite" aria-atomic="true"><b class="satc-price" id="satcPrice">{money(v0.get("price"))}</b><small id="satcEach"></small></div></div>
  <div class="satc-row satc-actions"><div class="satc-qty" role="group" aria-label="{t("Số lượng")}"><button type="button" data-satc-q="-1" aria-label="{t("Giảm số lượng")}">−</button><input id="satcQty" type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="{t("Số lượng")}"><button type="button" data-satc-q="1" aria-label="{t("Tăng số lượng")}">+</button></div>
  <button type="button" class="satc-add" id="satcAdd">{t("Thêm vào giỏ")}</button></div>
</div>'''


def reviews_of(p):
    """Đánh giá thật của khách (ô "Đánh giá khách hàng" trong /admin). Không có thì không hiện gì."""
    return [r for r in (p.get("reviews") or []) if r.get("name") and (r.get("text") or r.get("video") or r.get("img"))]


def rating_of(p):
    """Sao trung bình + số đánh giá: chỉ khi có từ 3 đánh giá thật có chấm sao."""
    rs = [min(5, num(r.get("rating"))) for r in reviews_of(p) if num(r.get("rating"))]
    return (round(sum(rs) / len(rs), 1), len(rs)) if len(rs) >= 3 else None


def stars_html(p, cls="stars"):
    r = rating_of(p)
    if not r:
        return ""
    avg, n = r
    return f'<span class="{cls}" aria-label="{tf("{avg} trên 5 sao, {n} đánh giá", avg=avg, n=n)}"><span class="st" style="--r:{avg / 5 * 100:.0f}%" aria-hidden="true"></span><b>{str(avg).replace(".", "," if IS_VI else ".")}</b><small>({n}{"" if "pc-" in cls else t(" đánh giá")})</small></span>'


def origin_story(p):
    """Khối "Câu chuyện sản phẩm" trên trang sản phẩm (ô `story`): hành trình từ vùng nguyên liệu tới tách trà,
    con số thật, báo chí đưa tin. Không có chặng nào thì không hiện."""
    s = p.get("story") or {}
    steps = [x for x in (s.get("steps") or []) if x.get("title")]
    if not steps:
        return ""
    items = "".join(f'''<li class="ogs-step">{f'<figure class="ogs-fig"><img src="{img_url(x["image"], 700)}" alt="{esc(x.get("alt") or x["title"])}" width="700" height="525" loading="lazy" decoding="async"></figure>' if x.get("image") else ""}
<div class="ogs-body"><span class="ogs-n">{i:02d}</span><h3>{esc(x["title"])}</h3>{md(x.get("text"))}</div></li>''' for i, x in enumerate(steps, 1))
    facts = "".join(f'<li><b>{esc(f["value"])}</b><span>{esc(f.get("label"))}</span></li>' for f in (s.get("facts") or []) if f.get("value"))
    facts = f'<ul class="ogs-facts">{facts}</ul>' if facts else ""
    press = "".join(f'''<a class="ogs-press-card" href="{esc(x["url"])}" target="_blank" rel="noopener"><span class="ogs-press-org">{esc(x.get("org"))}{f' · {esc(x["date"])}' if x.get("date") else ""}</span>
<b>{esc(x.get("title"))}</b>{f'<span class="ogs-press-sum">{esc(x["summary"])}</span>' if x.get("summary") else ""}<span class="ogs-press-go">{t("Xem bài gốc")} ›</span></a>''' for x in (s.get("press") or []) if x.get("url"))
    press = f'<div class="ogs-press"><h3 class="ogs-press-h">{t("Báo chí nói về nơi làm ra sản phẩm")}</h3>{press}</div>' if press else ""
    n_press = len([x for x in (s.get("press") or []) if x.get("url")])
    if n_press > 1:
        press = press.replace('<div class="ogs-press">', '<div class="ogs-press ogs-press-2">', 1)
    more = f'<p class="ogs-more"><a class="btn btn-outline" href="{esc(s["link"])}">{esc(s.get("link_text") or t("Đọc trọn câu chuyện"))}</a></p>' if s.get("link") else ""
    q = s.get("quote") or {}
    cite = f'<cite>{esc(q["by"])}</cite>' if q.get("by") else ""
    quote = f'<blockquote class="ogs-quote"><p>{esc(q["text"])}</p>{cite}</blockquote>' if q.get("text") else ""
    v = s.get("video") or {}
    vid = yt_id(v.get("youtube"))
    video = ""
    if vid:  # ảnh bìa, bấm mới tải YouTube (dùng chung xử lý .v-frame[data-yt] trong main.js)
        vt = esc(v.get("title") or "")
        vimg = img_url(v["image"], 1200) if v.get("image") else f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
        vcap = f'<span>{esc(v["caption"])}</span>' if v.get("caption") else ""
        vfig = f'<figcaption><b>{vt}</b>{vcap}</figcaption>' if vt else ""
        video = f'''<figure class="ogs-video"><div class="v-frame" data-yt="{vid}" data-title="{vt}"><img src="{esc(vimg)}" alt="{vt}" loading="lazy" width="1200" height="675"><button class="v-play" aria-label="{t("Phát video:")} {vt}">{I["play"]}</button></div>{vfig}</figure>'''
    pl = s.get("pledge") or {}
    pl_h = f'<h3>{esc(pl["title"])}</h3>' if pl.get("title") else ""
    pl_s = f'<p class="ogs-sign">{esc(pl["sign"])}</p>' if pl.get("sign") else ""
    def pl_fig(x):
        cap = esc(x.get("caption") or "")
        fc = f"<figcaption>{cap}</figcaption>" if cap else ""
        return f'<figure><a href="{esc(x["image"])}" data-lightbox="ogs-pledge"><img src="{img_url(x["image"], 800)}" alt="{cap}" width="800" height="600" loading="lazy" decoding="async"></a>{fc}</figure>'
    pl_imgs = "".join(pl_fig(x) for x in (pl.get("images") or []) if x.get("image"))
    pl_imgs = f'<div class="ogs-pledge-imgs">{pl_imgs}</div>' if pl_imgs else ""
    pledge = f'<div class="ogs-pledge">{pl_h}{pl_imgs}{md(pl.get("text"))}{pl_s}</div>' if pl.get("text") else ""
    return f'''<section class="ogs" id="cau-chuyen" aria-labelledby="ogsTitle">
  <div class="ogs-head">{f'<span class="ogs-eye">{esc(s["eyebrow"])}</span>' if s.get("eyebrow") else ""}<h2 class="ogs-title" id="ogsTitle">{esc(s.get("title") or t("Câu chuyện sản phẩm"))}</h2>{f'<div class="ogs-intro">{md(s["intro"])}</div>' if s.get("intro") else ""}</div>
  {video}
  <ol class="ogs-steps">{items}</ol>
  {quote}{facts}{press}{pledge}{more}
</section>'''


def home_origin():
    """Trang chủ: khối "Từ vùng nguyên liệu" lấy từ câu chuyện của sản phẩm có bật `story.home`."""
    p = next((x for x in PRODUCTS if (x.get("story") or {}).get("home") and (x["story"].get("steps"))), None)
    if not p:
        return ""
    s = p["story"]
    imgs = [x for x in s["steps"] if x.get("image")][:3]
    pics = "".join(f'<img src="{img_url(x["image"], 600)}" alt="{esc(x.get("alt") or x["title"])}" width="600" height="450" loading="lazy" decoding="async">' for x in imgs)
    href = s.get("link") or f'/san-pham/{p["slug"]}/#cau-chuyen'
    return f'''<section class="section ogs-home"><div class="container">
  <div class="ogs-home-grid">
    <div class="ogs-home-pics">{pics}</div>
    <div class="ogs-home-text">{f'<span class="ogs-eye">{esc(s["eyebrow"])}</span>' if s.get("eyebrow") else ""}<h2 class="story-title">{esc(s.get("home_title") or s.get("title") or "")}</h2>
      {md(s.get("home_text") or s.get("intro") or "")}
      <div class="slide-cta"><a class="btn btn-lg" href="{esc(href)}">{esc(s.get("link_text") or t("Đọc trọn câu chuyện"))}</a><a class="btn btn-lg btn-ghost" href="/san-pham/{p["slug"]}/">{t("Xem sản phẩm")}</a></div>
    </div>
  </div>
</div></section>'''


def videos_html(p):
    """Khối "Video" trên trang sản phẩm (lễ trao giải, nhà máy, cách pha...). Ô `videos` trong /admin: file .mp4 hoặc link YouTube."""
    vs = [v for v in (p.get("videos") or []) if v.get("video")]
    if not vs:
        return ""
    cards = ""
    for v in vs:
        vt, yt = esc(v.get("title") or ""), yt_id(v.get("video"))
        cover = v.get("img") or (f"https://i.ytimg.com/vi/{yt}/hqdefault.jpg" if yt else "")
        frame = f'data-yt="{yt}" data-title="{vt}"' if yt else f'data-video="{esc(v["video"])}"'
        pic = f'<img src="{esc(img_url(cover, 800) if cover.startswith("/") else cover)}" alt="{vt}" loading="lazy" width="800" height="450">' if cover else ""
        sub = f'<span>{esc(v["caption"])}</span>' if v.get("caption") else ""
        cap = f'<figcaption><b>{vt}</b>{sub}</figcaption>' if vt else ""
        cards += f'<figure class="v-card pvid-card"><div class="v-frame pvid-frame" {frame}>{pic}<button class="v-play" aria-label="{t("Phát video:")} {vt}">{I["play"]}</button></div>{cap}</figure>'
    return f'<section class="rv-sec pvid-sec" id="video"><h2 class="sec-title left">{t("Video")}</h2><div class="pvid-grid">{cards}</div></section>'


def reviews_html(p):
    """Khối "Khách hàng nói gì" trên trang sản phẩm – dùng lại thẻ video cảm nhận của trang chủ."""
    rv = reviews_of(p)
    if not rv:
        return ""
    vids = quotes = ""
    for i, r in enumerate(rv):
        who = f'<b>{esc(r["name"])}</b>' + (f'<span>{esc(r["location"])}</span>' if r.get("location") else "")
        star = num(r.get("rating"))
        star = f'<span class="st" style="--r:{min(5, star) * 20}%" aria-label="{tf("{n} sao", n=min(5, star))}"></span>' if star else ""
        vid, yt = r.get("video") or "", yt_id(r.get("video"))
        if vid:
            cover = r.get("img") or (f"https://i.ytimg.com/vi/{yt}/hqdefault.jpg" if yt else "")
            frame = f'data-yt="{yt}" data-title="{esc(r["name"])}"' if yt else f'data-video="{esc(vid)}"'
            vids += f'''<figure class="v-card rv-card"><div class="v-frame" {frame}>{f'<img src="{esc(img_url(cover, 480) if cover.startswith("/") else cover)}" alt="{tf("Video cảm nhận của {name}", name=esc(r["name"]))}" loading="lazy" width="480" height="854">' if cover else ""}<button class="v-play" aria-label="{t("Phát video")}">{I["play"]}</button></div><figcaption>{who}{star}{f"<p>{esc(r['text'])}</p>" if r.get("text") else ""}</figcaption></figure>'''
        else:
            pic = f'<a class="rv-img" href="{esc(img_url(r["img"], 1000))}" data-lightbox="rv" aria-label="{t("Xem ảnh lớn")}"><img src="{esc(img_url(r["img"], 600))}" alt="{tf("Ảnh khách {name} gửi", name=esc(r["name"]))}" loading="lazy" width="600" height="400"><span class="rv-zoom">🔍</span></a>' if r.get("img") else ""
            quotes += f'<figure class="rv-q">{pic}{star}<blockquote>“{esc(r.get("text", ""))}”</blockquote><figcaption>{who}</figcaption></figure>'
    return f'''<section class="rv-sec" id="danh-gia"><h2 class="sec-title left">{t("Khách hàng nói gì")} {stars_html(p, "stars rv-sum")}</h2>{f'<div class="rv-vids">{vids}</div>' if vids else ""}{f'<p class="rv-swipe">{t("Vuốt ngang để xem thêm video")} →</p>' if vids.count("rv-card") > 1 else ""}{f'<div class="rv-quotes">{quotes}</div>' if quotes else ""}</section>'''


def trust_line(p):
    """Cam kết ngay dưới nút mua (khớp chính sách giao hàng / kiểm hàng). Ý miễn phí ship nằm trong khung giá (ship_hint)."""
    g = f'<li>💚 {esc(p["guarantee"])} <a href="{lp("/chinh-sach-doi-tra/")}#dung-thu">{t("Xem điều kiện")}</a></li>' if p.get("guarantee") else ""  # cam kết dùng thử riêng (04/12/2026, anh Sơn chọn Curcumin)
    return f'<ul class="p-trust">{g}<li>✅ {t("Được kiểm tra hàng rồi mới trả tiền")}</li><li>📦 {t("Giao Hà Nội 1–2 ngày, tỉnh khác 2–5 ngày")}</li><li>📞 {t("Nhân viên gọi xác nhận trước khi giao")}</li></ul>'


def brochure_promo():
    b = BROCHURE
    if not b:
        return ""
    return f"""<section class="section"><div class="container"><a class="br-promo" href="{BR_PATH}">
  <img src="{img_url(b.get("cover"), 480)}" alt="Bìa {esc(b.get("title"))}" width="400" height="566" loading="lazy">
  <div><span class="eyebrow">Hồ sơ thương hiệu · {esc(b.get("pages", ""))} trang</span>
  <h2>Hiểu sâu hơn về {BRAND}</h2><p>{esc(b.get("intro"))}</p>
  <span class="btn btn-lg">📖 Đọc hồ sơ thương hiệu</span></div></a></div></section>"""


def page_brochure():
    b = BROCHURE
    bc, bld = breadcrumb([("Giới thiệu", "/gioi-thieu/"), ("Hồ sơ thương hiệu", None)])
    pdf = b.get("pdf")
    size = ""
    if pdf and (ROOT / pdf.lstrip("/")).exists():
        size = f" ({(ROOT / pdf.lstrip('/')).stat().st_size / 1048576:.1f} MB)".replace(".", ",")
    pdf_btn = f'<a class="btn btn-lg btn-outline" href="{esc(pdf)}" download>⬇ Tải bản PDF{size}</a>' if pdf else ""
    chapters = "".join(f'<li><span class="ch-no">{esc(c.get("no"))}</span><div><b>{esc(c.get("title"))}</b><span>{esc(c.get("desc"))}</span></div></li>' for c in b.get("chapters", []))
    stats = "".join(f'<div class="br-stat"><b>{esc(x.get("value"))}</b><span>{esc(x.get("label"))}</span></div>' for x in b.get("stats", []))
    award = f'<div class="br-award"><span class="br-award-ic">🏆</span><div><b>{esc(b["award"])}</b><small>{esc(b.get("award_note", ""))}</small></div></div>' if b.get("award") else ""
    fb = esc(b.get("flipbook_url"))
    body = f"""<section class="br-hero"><div class="container br-hero-in">
  <div class="br-hero-text">{bc}
    <span class="eyebrow">Công ty VitaGreen Nutrition</span>
    <h1>{esc(b.get("title"))}</h1>
    <blockquote>“{esc(b.get("quote"))}”</blockquote>
    <p>{esc(b.get("intro"))}</p>
    <div class="slide-cta"><a class="btn btn-lg" href="{fb}" target="_blank" rel="noopener">⛶ Đọc toàn màn hình</a>{pdf_btn}</div>
  </div>
  <div class="br-hero-cover"><img src="{img_url(b.get("cover"), 800)}" alt="Bìa {esc(b.get("title"))}" width="800" height="1132"></div>
</div></section>

<section class="section"><div class="container">
  <h2 class="sec-title">Đọc trực tiếp <span class="accent">{esc(b.get("pages", ""))} trang</span></h2>
  <div class="br-viewer" data-flipbook="{fb}">
    <img src="{img_url(b.get("cover"), 800)}" alt="" loading="lazy">
    <button class="br-play" type="button">📖 Bấm để mở hồ sơ thương hiệu</button>
  </div>
  <p class="sec-note">Trên điện thoại, nên bấm <a href="{fb}" target="_blank" rel="noopener">Đọc toàn màn hình</a> để xem rõ hơn.</p>
</div></section>

<section class="section bg-soft"><div class="container">
  <h2 class="sec-title">Trong hồ sơ có gì?</h2>
  <ol class="br-chapters">{chapters}</ol>
</div></section>

<section class="section"><div class="container">
  <h2 class="sec-title">Cộng đồng {BRAND} hôm nay</h2>
  <div class="br-stats">{stats}</div>
  <p class="sec-note">{esc(b.get("stats_note", ""))}</p>
  {award}
</div></section>

<section class="section bg-soft center"><div class="container narrow">
  <h2 class="sec-title">Bắt đầu từ một điều lành</h2>
  <div class="slide-cta center"><a class="btn btn-lg" href="/san-pham/">Khám phá sản phẩm</a><a class="btn btn-lg btn-outline" href="{zalo_link()}" target="_blank" rel="noopener">Tư vấn & hợp tác qua Zalo</a><a class="btn btn-lg btn-ghost" href="/lien-he/">Liên hệ</a></div>
</div></section>"""
    return layout(BR_PATH, b.get("title", "Hồ sơ thương hiệu"), strip_tags(b.get("intro", ""))[:158], body, og=img_url(b.get("cover"), 800), jsonld=[bld])


def page_about():
    values = [(t("Tử tế & Chính trực"), t("Minh bạch – sản phẩm thật, giá trị thật")), (t("Thân – Tâm – Trí"), t("Chăm sóc con người toàn diện, từ dinh dưỡng đến tinh thần và nhận thức")),
              (t("Sống tỉnh thức"), t("Nuôi dưỡng lòng biết ơn, yêu thương cuộc sống")), (t("Lan tỏa cộng đồng"), t("Gắn kết – chia sẻ – đồng hành")), (t("Phát triển bền vững"), t("Dẫn đầu bằng sự kiên định và chất lượng"))]
    vals = "".join(f'<div class="val-card"><span class="val-no">0{i}</span><h3>{esc(a)}</h3><p>{esc(b)}</p></div>' for i, (a, b) in enumerate(values, 1))
    bc, bld = breadcrumb([(t("Giới thiệu"), None)])
    bv_html, bv_ld = brand_video("about")
    story3 = tf("Từ đó, VitaGreen được xây dựng trên triết lý: <b>Sống xanh – sống lành – sống có giá trị</b>. Thương hiệu con <b>{brand}</b> ra đời không chỉ để bán sản phẩm, mà là lời xin lỗi muộn với những người ta không kịp chăm sóc, lời hứa sớm với những người ta vẫn còn được đồng hành, và lời cam kết với chính mình: <b>“Tôi chọn sống lành – để sống đáng.”</b>", brand=BRAND)
    # Tuyên ngôn theo khung "eat happy" của Candylicious: mỗi nhóm là 1 khổ, mỗi phần tử là 1 dòng
    stanzas = [[tf("Ở {brand}, sứ mệnh của chúng tôi rất giản dị: <b>sống lành, để sống đáng.</b>", brand=BRAND),
                t("Qua từng bữa ăn lành, chúng tôi mong mỗi ngày của người Việt là một ngày đáng sống.")],
               [t("Pha một ly sữa hạt cho mình, bạn có một buổi sáng nhẹ nhàng."),
                t("Pha thêm một ly cho mẹ, mẹ sẽ mỉm cười thật dịu dàng."),
                t("Suy cho cùng, sống lành cũng như yêu thương: trao đi là lan khắp mọi nẻo đường.")],
               [t("<b>Sống lành, để sống đáng.</b> Chúng tôi giữ điều đó trong mọi việc mình làm."),
                t("Mỗi ngày, không ngoại lệ, chúng tôi chọn từng sản phẩm như chọn cho chính bố mẹ mình,"),
                t("để mỗi người khách ghé qua, khi về mang theo chút an lòng, chút nghĩa tình.")],
               [t("Và trong mọi việc, chúng tôi luôn nhắc nhau: điều giản dị nhất thường là điều quý nhất."),
                t("Mà điều giản dị nhất, chính là một bữa cơm lành, ăn thật chậm, bên người mình thương.")]]
    manifesto = "".join("<p>" + "<br>".join(s) + "</p>" for s in stanzas)
    body = f'''{page_hero(tf("Giới thiệu {brand}", brand=BRAND), esc(SITE["slogan"]))}
<section class="section"><div class="container">{bc}
  {f'<div class="bv-about">{bv_html}</div>' if bv_html else ""}
  <div class="story about-story">
    <div class="story-text">
      <h2 class="story-title">{t("Câu chuyện thương hiệu")}</h2>
      <p>{t("Công ty VitaGreen Nutrition ra đời không phải từ một bản kế hoạch kinh doanh, mà từ một câu hỏi chưa kịp có lời đáp: <i>“Giá như mình chăm sóc tốt hơn…”</i>")}</p>
      <p>{t("Sau khi một người thân ra đi đột ngột, không kịp lời tạm biệt, cùng lúc đó hàng loạt vụ thực phẩm kém chất lượng vỡ lở, những người sáng lập nhận ra: <i>“Ai rồi cũng sẽ đến lúc phải rời khỏi cuộc đời này. Và nếu ngày mai là ngày cuối, thì mình đã sống xứng đáng và trọn vẹn chưa?”</i>")}</p>
      <p>{story3}</p>
    </div>
    <div class="story-media"><img src="/assets/img/brand/logo-gold.webp" alt="{BRAND} – {esc(SITE["slogan"])}" class="about-logo about-logo-gold" width="900" height="900" loading="lazy"></div>
  </div>
</div></section>
<section class="section manifesto"><div class="container narrow">
  <h2 class="sec-title">{t("Điều chúng tôi tin")}</h2>
  <div class="mf-lines">{manifesto}</div>
</div></section>
<section class="section bg-soft"><div class="container vm-grid">
  <div class="vm-card"><h3>{t("Tầm nhìn")}</h3><p>{t("Trở thành hệ sinh thái sản phẩm thực dưỡng uy tín hàng đầu Việt Nam — một biểu tượng uy tín được tin chọn trong từng gia đình. Không ngừng kiến tạo hệ sinh thái sản phẩm chất lượng – lành mạnh – bền vững, giúp người Việt sống khỏe từ THÂN đến TÂM, để mỗi ngày sống là một ngày thật sự đáng sống.")}</p></div>
  <div class="vm-card"><h3>{t("Sứ mệnh")}</h3><p>{t("Truyền cảm hứng về một lối sống lành mạnh – tỉnh thức – đầy yêu thương. Hướng tới hành trình giúp <b>10 triệu người Việt</b> sống khỏe mạnh từ THÂN đến TÂM, để mỗi bữa ăn là một lần trở về với chính mình, và mỗi ngày sống là một ngày thật sự đáng sống.")}</p></div>
</div></section>
{brochure_promo()}
<section class="section"><div class="container">
  <h2 class="sec-title">{t("Giá trị cốt lõi")}</h2>
  <div class="val-grid">{vals}</div>
</div></section>
<section class="parallax" style="background-image:url('/assets/img/brand/parallax-tea.webp')"><div class="container"><h2>{t("Sống lành<br>từ trong gốc")}</h2></div></section>
<section class="section"><div class="container narrow culture">
  <h2 class="sec-title">{tf("Văn hóa {brand}", brand=BRAND)}</h2>
  <p class="center">{t("Văn hóa của chúng tôi không phải là khẩu hiệu, mà là hành động nhỏ, đều đặn, chân thành, được gieo mỗi ngày:")}</p>
  <ul class="culture-list">
    <li>{ic("leaf","cl-ic")}<div><b>{t("Ăn chay – đi chùa vào mùng 1 và rằm")}</b><span>{t("Cách nhắc mình sống chậm – sống biết ơn – sống tỉnh thức.")}</span></div></li>
    <li>{ic("heart","cl-ic")}<div><b>{t("Hoạt động thiện nguyện cộng đồng")}</b><span>{t("Gieo điều lành ngay từ bây giờ, không đợi thành công rồi mới cho đi.")}</span></div></li>
    <li>{ic("check","cl-ic")}<div><b>{t("Thực hành sống lành trong từng việc nhỏ")}</b><span>{t("Uống nước ấm, ăn thuận tự nhiên, viết lời biết ơn mỗi sáng, giúp nhau sống chậm giữa đời nhanh.")}</span></div></li>
  </ul>
  <div class="center mt-2"><a class="btn btn-lg" href="/san-pham/">{t("Khám phá sản phẩm")}</a></div>
</div></section>'''
    about_ld = {"@context": "https://schema.org", "@type": "AboutPage", "url": DOMAIN + "/gioi-thieu/", "inLanguage": LANG,
                "about": {k: v for k, v in org_ld().items() if k != "@context"}}
    return layout("/gioi-thieu/", tf("Giới thiệu {brand}", brand=BRAND), tf("Câu chuyện thương hiệu {brand} – Sống xanh, sống lành, sống có giá trị. Tầm nhìn, sứ mệnh và giá trị cốt lõi của VitaGreen Nutrition.", brand=BRAND), body + bv_float(), jsonld=[about_ld, bld] + ([bv_ld] if bv_ld else []))


def page_contact():
    bc, bld = breadcrumb([(t("Liên hệ"), None)])
    body = f'''{page_hero(tf("Liên hệ {brand}", brand=BRAND), t("Chúng tôi luôn sẵn sàng lắng nghe và hỗ trợ anh/chị"))}
<section class="section"><div class="container">{bc}
<div class="contact-grid">
  <div class="contact-info">
    <h2>{t("Thông tin liên hệ")}</h2>
    <p class="muted">{esc(SITE["company"])}</p>
    <ul class="ci-list">
      <li>{ic("pin","ci-ic")}<div><b>{t("Địa chỉ")}</b><span>{esc(SITE["address"])}</span></div></li>
      <li>{ic("phone","ci-ic")}<div><b>Hotline / Zalo</b><a href="tel:{tel(SITE["hotline"])}">{esc(SITE["hotline"])}</a></div></li>
      <li>{ic("mail","ci-ic")}<div><b>Email</b><a href="mailto:{esc(SITE["email"])}">{esc(SITE["email"])}</a></div></li>
      <li>{ic("clock","ci-ic")}<div><b>{t("Giờ làm việc")}</b><span>{esc(SITE["opening_hours"])}</span></div></li>
    </ul>
    {social_links("socials socials-lg")}
  </div>
  <form class="contact-form card" id="contactForm" novalidate>
    <h2>{t("Gửi lời nhắn cho chúng tôi")}</h2>
    <div class="f-row"><label>{t("Họ và tên *")}<input name="name" required autocomplete="name"></label><label>{t("Số điện thoại *")}<input name="phone" type="tel" required autocomplete="tel" inputmode="tel"></label></div>
    <label>Email<input name="email" type="email" autocomplete="email"></label>
    <label>{t("Nội dung *")}<textarea name="message" rows="5" required></textarea></label>
    <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn-lg" type="submit">{t("Gửi liên hệ")}</button>
    <p class="form-msg" role="status"></p>
  </form>
</div>
<div class="map"><iframe src="{esc(SITE["map_embed"])}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="{t("Bản đồ")} {BRAND}" allowfullscreen></iframe></div>
</div></section>'''
    return layout("/lien-he/", tf("Liên hệ {brand}", brand=BRAND), tf("Liên hệ {brand}: hotline {hotline}, email {email}, địa chỉ {address}.", brand=BRAND, hotline=SITE['hotline'], email=SITE['email'], address=SITE['address']), body, jsonld=[bld])


def page_simple(slug, title, content):
    bc, bld = breadcrumb([(title, None)])
    body = f'''{page_hero(title)}<section class="section"><div class="container narrow">{bc}<article class="prose">{fill(content)}</article></div></section>'''
    return layout(f"/{slug}/", title, strip_tags(fill(content))[:155], body, jsonld=[bld])


def page_blog(path, title, posts, crumbs):
    bc, bld = breadcrumb(crumbs)
    chips = f'<a class="chip{" active" if path == "/goc-song-lanh/" else ""}" href="/goc-song-lanh/">{t("Tất cả")}</a>' + "".join(
        f'<a class="chip{" active" if path.endswith(c["slug"] + "/") else ""}" href="/goc-song-lanh/chuyen-muc/{c["slug"]}/">{esc(c["name"])}</a>' for c in POSTS["categories"] if IS_VI or any(p["category"] == c["slug"] for p in POSTS["posts"]))
    cards = "".join(post_card(p) for p in posts) or f'<p class="empty">{t("Chưa có bài viết trong chuyên mục này.")}</p>'
    body = f'''{page_hero(title, t("Kiến thức dinh dưỡng, lối sống lành và câu chuyện sản phẩm"))}
<section class="section"><div class="container">{bc}<div class="chips">{chips}</div><div class="post-grid">{cards}</div></div></section>'''
    return layout(path, title, tf("{title} – kiến thức dinh dưỡng, lối sống lành mạnh và câu chuyện sản phẩm từ {brand}.", title=title, brand=BRAND), body, jsonld=[bld])


def post_products(p):
    """Sản phẩm gợi ý trong bài viết (23/10/2026): ô `products` của bài (danh sách slug) nếu có, không thì lấy các sản phẩm bài đã nhắc tới (link /san-pham/…), theo thứ tự xuất hiện."""
    slugs = p.get("products") or re.findall(r'/san-pham/([a-z0-9-]+)/', p["content"])
    out = []
    for s in slugs:
        q = PROD_BY.get(s)
        if q and q.get("price") is not None and q not in out:
            out.append(q)
    return out


def post_pbox(items, where):
    """Khung mua nhanh trong bài viết: where = mid (giữa bài, 1 sản phẩm) | end (cuối bài, tối đa 2)."""
    if not items:
        return ""
    rows = ""
    for q in items:
        url = f'/san-pham/{q["slug"]}/'
        if not q.get("variants"):
            act = f'<button class="btn btn-buy pbx-btn" data-add="{q["slug"]}">{I["cart"]}<span>{t("Thêm vào giỏ")}</span></button>'
        else:
            act = f'<a class="btn btn-buy pbx-btn" href="{url}" data-pick="{q["slug"]}" data-cta="post_pbox_{where}">{t("Chọn loại")} →</a>'
        rows += f'''<div class="pbx-item"><a class="pbx-img" href="{url}" data-cta="post_pbox_{where}"><img src="{pimg(q["images"][0], True)}" alt="{esc(q["name"])}" width="96" height="96" loading="lazy"></a>
<div class="pbx-tx"><a class="pbx-name" href="{url}" data-cta="post_pbox_{where}">{esc(q["name"])}</a>{f'<small>{esc(q["pitch"])}</small>' if q.get("pitch") else ""}{price_html(q, "price pbx-price", from_=True)}</div>{act}</div>'''
    return f'''<aside class="pbx pbx-{where}"><p class="pbx-eye">🌿 {t("Gợi ý cho bữa ăn hằng ngày")}</p>{rows}
<p class="pbx-note">{t("Sản phẩm là thực phẩm, không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh.")}</p></aside>'''


def post_with_pbox(p):
    """Chèn khung sản phẩm vào giữa bài (trước tiêu đề mục ở khoảng giữa, bài có ≥ 3 mục) và cuối bài."""
    items, html = post_products(p), p["content"]
    if not items:
        return html, ""
    cuts = [m.start() for m in re.finditer(r"<h2[ >]", html)]
    if len(cuts) >= 3:
        i = cuts[len(cuts) // 2]
        html = html[:i] + post_pbox(items[:1], "mid") + html[i:]
    return html, post_pbox(items[:2], "end")


def post_faq(html):
    """Mục "Hỏi đáp nhanh" / "Câu hỏi thường gặp" trong bài → [(hỏi, đáp)] cho FAQPage (11/12/2026, mang từ dinhminhthaison.com).
    Nhận 2 dạng: <p><strong>Hỏi?</strong> đáp</p> (trợ lý viết bài) và <h3>Hỏi?</h3><p>đáp</p>. Đoạn không phải hỏi đáp (gợi ý sản phẩm, câu miễn trừ) bị bỏ qua."""
    m = re.search(r"<h2[^>]*>\s*(?:Hỏi đáp nhanh|Câu hỏi thường gặp|Hỏi đáp)\s*</h2>(.*?)(?=<h2|\Z)", html, re.S | re.I)
    if not m:
        return []
    sec, out = m.group(1), []
    for q, a in re.findall(r"<p>\s*<strong>([^<]{3,200}\?)\s*</strong>(?:\s*<br\s*/?>)?(.*?)</p>", sec, re.S):
        out.append((q, a))
    for q, a in re.findall(r"<h3[^>]*>(.*?)</h3>\s*<p>(.*?)</p>", sec, re.S):
        out.append((q, a))
    return [(strip_tags(q).strip(), " ".join(strip_tags(a).split())) for q, a in out if strip_tags(a).strip()]


assert post_faq('<h2>Hỏi đáp nhanh</h2><p><strong>Có nên uống tối?</strong>\nNên uống <a href="/x">ít</a>.</p><p>Gợi ý sản phẩm.</p><h2>Khác</h2><p><strong>Ngoài?</strong> x</p>') == [("Có nên uống tối?", "Nên uống ít.")]


def page_post(p):
    path = f"/goc-song-lanh/{p['slug']}/"
    post_html, pbox_end = post_with_pbox(p)
    cat = PCATS.get(p["category"], {"name": "", "slug": ""})
    bc, bld = breadcrumb([(t("Góc Sống Lành"), "/goc-song-lanh/"), (cat["name"], f"/goc-song-lanh/chuyen-muc/{cat['slug']}/"), (p["title"], None)])
    d = datetime.date.fromisoformat(p["date"]).strftime("%d/%m/%Y")
    others = sorted([x for x in POSTS["posts"] if x["slug"] != p["slug"]], key=lambda x: x["date"], reverse=True)[:3]
    # E-E-A-T (14/11/2026): người duyệt nội dung (data/site.json → reviewer) + ô "Trải nghiệm thật" (tuỳ chọn, /admin → bài viết)
    rv = SITE.get("reviewer") or {}
    rv_line = (f'<p class="post-rv"><span>{t("Người duyệt nội dung")}:</span> <a href="{esc(rv["url"])}" target="_blank" rel="noopener">{esc(rv["name"])}</a>'
               f' · <span>{t("cập nhật")} <time datetime="{p["modified"]}">{datetime.date.fromisoformat(p["modified"]).strftime("%d/%m/%Y")}</time></span></p>') if rv.get("name") and rv.get("url") else ""
    exp_box = (f'<aside class="post-exp"><p class="post-exp-h">🌿 {t("Trải nghiệm thật")}</p>{md(p["experience"])}'
               + (f'<p class="post-exp-by">– {esc(p["experience_by"])}</p>' if p.get("experience_by") else "") + '</aside>') if p.get("experience") else ""
    # Cuối bài (29/11/2026): hỏi "có ích không" (không hiện số), chia sẻ, chọn web làm nguồn ưu tiên trên Google
    share_url = DOMAIN + path
    post_end = f'''<div class="post-end">
  <div class="post-help" data-help="{p["slug"]}" role="status"><b>{t("Bài này có ích không?")}</b> <button type="button" data-v="yes">👍 {t("Có")}</button> <button type="button" data-v="no">🤔 {t("Chưa")}</button></div>
  <div class="share"><b>{t("Chia sẻ")}</b>
    <a href="https://www.facebook.com/sharer/sharer.php?u={share_url}" target="_blank" rel="noopener" aria-label="{t("Chia sẻ Facebook")}">{I["facebook"]}</a>
    <a href="https://zalo.me/share?url={share_url}" target="_blank" rel="noopener" aria-label="{t("Chia sẻ Zalo")}" class="z">Z</a>
    <button type="button" data-copy="{share_url}" aria-label="{t("Sao chép liên kết")}">🔗</button>
  </div>
  <a class="post-gsrc" href="https://www.google.com/preferences/source?q={DOMAIN.split("//")[-1]}" target="_blank" rel="noopener">⭐ {t("Chọn Thực Dưỡng Lành làm nguồn ưu tiên trên Google")}</a>
</div>'''
    body = f'''<section class="section pt-2"><div class="container narrow">{bc}
<article class="prose post">
  <div class="post-meta"><a href="/goc-song-lanh/chuyen-muc/{cat["slug"]}/">{esc(cat["name"])}</a> · <time datetime="{p["date"]}">{d}</time></div>
  <h1>{esc(p["title"])}</h1>
  {rv_line}
  <img class="post-cover" src="{img_url(p["image"], 1400)}" alt="{esc(p["title"])}" width="1200" height="1200">
  {exp_box}{post_html}
</article>
{post_end}
{pbox_end}{cn_cta("post")}{f'<p class="post-quiz">🖐 Bạn sống lành tới đâu? <a href="{QUIZ_PATH}?tu=post" data-cta="post_quiz">Chơi thử 1 phút: Bạn còn mấy ngón tay? →</a></p>' if IS_VI and QUIZ.get("questions") else ""}</div></section>
<section class="section bg-soft"><div class="container"><h2 class="sec-title">{t("Bài viết khác")}</h2><div class="post-grid">{"".join(post_card(x) for x in others)}</div></div></section>'''
    org = {"@type": "Organization", "name": BRAND, "url": DOMAIN + "/", "logo": {"@type": "ImageObject", "url": DOMAIN + "/assets/img/brand/logo@2x.png"}}
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": p["title"], "description": p["excerpt"], "inLanguage": LANG,
          "datePublished": p["date"], "dateModified": p["modified"], "image": DOMAIN + img_url(p["image"], 1200),
          "mainEntityOfPage": DOMAIN + path, "articleSection": cat["name"] or None, "author": org, "publisher": org}
    ld = {k: v for k, v in ld.items() if v}
    jl = [ld, bld]
    if rv.get("name") and rv.get("url"):  # Google: trang có người duyệt nội dung (WebPage.reviewedBy), bài vẫn do thương hiệu đăng
        person = {"@type": "Person", "name": rv["name"], "url": rv["url"]}
        ld["mainEntityOfPage"] = {"@type": "WebPage", "@id": DOMAIN + path, "reviewedBy": person, "lastReviewed": p["modified"]}
        ld["editor"] = person
    faq = post_faq(p["content"])
    if faq:  # Google / ChatGPT / Gemini đọc phần hỏi đáp của bài
        jl.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
    meta = f'<meta property="article:published_time" content="{p["date"]}"><meta property="article:modified_time" content="{p["modified"]}">'
    return layout(path, p["title"], p["excerpt"], body + bv_float(), og=img_url(p["image"], 1200), jsonld=jl, og_type="article", extra_head=meta)


def page_cart():
    bc, _ = breadcrumb([(t("Giỏ hàng"), None)])
    body = f'''<section class="section pt-2"><div class="container">{bc}
<div class="steps"><span class="is-active">{t("1. Giỏ hàng")}</span><span>{t("2. Thanh toán")}</span><span>{t("3. Hoàn tất")}</span></div>
<div id="cartPage" class="cart-page"><div class="loading">{t("Đang tải giỏ hàng…")}</div></div>
</div></section>'''
    return layout("/gio-hang/", t("Giỏ hàng"), t("Giỏ hàng của bạn tại ") + BRAND, body, noindex=True, body_class="page-cart")


def page_checkout():
    bc, _ = breadcrumb([(t("Giỏ hàng"), "/gio-hang/"), (t("Thanh toán"), None)])
    agree = tf('Bằng việc đặt hàng, bạn đồng ý với <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a> và <a href="/chinh-sach-doi-tra/">chính sách đổi trả</a> của {brand}.', brand=BRAND)
    body = f'''<section class="section pt-2"><div class="container">{bc}
<div class="steps"><span class="done">{t("1. Giỏ hàng")}</span><span class="is-active">{t("2. Thanh toán")}</span><span>{t("3. Hoàn tất")}</span></div>
<form id="checkoutForm" class="checkout" novalidate>
  <div class="co-left card">
    <h2>{t("Thông tin nhận hàng")}</h2>
    <div data-order-fields><div class="loading">{t("Đang tải…")}</div></div>
  </div>
  <aside class="co-right card">
    <h2>{t("Đơn hàng của bạn")}</h2>
    <div id="coItems"></div>
    <div id="coUpsell"></div>
    {offer_box()}
    <button class="btn btn-lg btn-block btn-order" type="submit" id="placeOrder">✅ {t("Đặt hàng")}</button>
    <p class="form-msg" role="status"></p>
    <p class="qo-note">{t("Nhân viên sẽ gọi xác nhận trước khi giao hàng.")}</p>
    <div class="qo-alt"><a class="btn btn-outline" href="tel:{tel(SITE["hotline"])}">📞 {t("Gọi đặt hàng")}</a><a class="btn btn-zalo" href="{zalo_link()}" target="_blank" rel="noopener">💬 {t("Đặt qua Zalo")}</a></div>
    <p class="small muted">{agree}</p>
  </aside>
</form>
</div></section>'''
    return layout("/thanh-toan/", t("Thanh toán"), t("Thanh toán đơn hàng tại ") + BRAND, body, noindex=True, body_class="page-checkout")


def page_thanks():
    body = f'''<section class="section pt-2"><div class="container narrow">
<div class="steps"><span class="done">{t("1. Giỏ hàng")}</span><span class="done">{t("2. Thanh toán")}</span><span class="is-active">{t("3. Hoàn tất")}</span></div>
<div id="thanksPage" class="card thanks"><div class="loading">{t("Đang tải…")}</div></div>
</div></section>'''
    return layout("/dat-hang-thanh-cong/", t("Đặt hàng thành công"), t("Cảm ơn bạn đã đặt hàng tại ") + BRAND, body, noindex=True)


def page_wish():
    body = f'''{page_hero(t("Sản phẩm yêu thích"))}<section class="section"><div class="container"><div id="wishPage"></div></div></section>'''
    return layout("/yeu-thich/", t("Sản phẩm yêu thích"), t("Danh sách sản phẩm yêu thích"), body, noindex=True)


def page_search():
    body = f'''{page_hero(t("Tìm kiếm sản phẩm"))}<section class="section"><div class="container">
<form class="search-page-form" action="/tim-kiem/" method="get"><input type="search" name="q" id="spq" placeholder="{t("Nhập tên sản phẩm, thành phần…")}" aria-label="{t("Từ khóa")}"><button class="btn">{t("Tìm kiếm")}</button></form>
<p id="searchSummary" class="muted"></p><div id="searchPage" class="p-grid shop-grid"></div></div></section>'''
    return layout("/tim-kiem/", t("Tìm kiếm"), t("Tìm kiếm sản phẩm tại ") + BRAND, body, noindex=True)


def page_404():
    body = f'''<section class="section"><div class="container narrow center nf">
<p class="nf-code">404</p><h1>{t("Không tìm thấy trang")}</h1><p>{t("Trang bạn tìm có thể đã được di chuyển hoặc không còn tồn tại.")}</p>
<div class="slide-cta center"><a class="btn btn-lg" href="/">{t("Về trang chủ")}</a><a class="btn btn-lg btn-outline" href="/san-pham/">{t("Xem sản phẩm")}</a></div></div></section>'''
    return layout("/404.html", t("Không tìm thấy trang"), t("Không tìm thấy trang"), body, noindex=True)


# ---------------------------------------------------------------- write
PENDING = {}  # ngôn ngữ khác: giữ trang trong bộ nhớ, đổi đường dẫn xong mới ghi (biết trang nào đã có bản dịch)


def write(rel, content):
    if rel.endswith("/") or rel.endswith(".html"):
        content = new_tab(content)  # link ra trang ngoài luôn mở tab mới
    if not IS_VI:
        PENDING[rel] = content
        return rel
    p = DIST / rel.lstrip("/")
    if rel.endswith("/"):
        p = p / "index.html"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, "utf-8")
    return rel


def finish_lang(public):
    """Ngôn ngữ khác: đổi mọi link nội bộ sang bản dịch (nếu trang đó đã có), link tới trang chưa dịch giữ bản tiếng Việt; rồi ghi ra dist/<mã>/."""
    routes = {r: lp(r) for r in PENDING}
    have = {lp(r).split("?")[0].split("#")[0] for r in PENDING}

    def conv(path):
        if path.startswith(("/assets/", "/admin", f"/{LANG}/")) or path == f"/{LANG}":
            return path
        new = lp(path)
        return new if re.match(r"[^?#]*", new).group(0) in have else path

    attr = re.compile(r'(?<![\w-])(href|action|data-href)="(/[^"]*)"')
    absu = re.compile(re.escape(DOMAIN) + r'(/[^"\'\s<>]*)')
    for rel, html_ in PENDING.items():
        out = attr.sub(lambda m: f'{m.group(1)}="{conv(m.group(2))}"', html_)
        out = absu.sub(lambda m: DOMAIN + conv(m.group(1)), out)
        if rel != "/404.html":
            out = out.replace("<!--ALT-HEAD-->", alt_head(rel))
        out = out.replace("<!--ALT-HEAD-->", "").replace("<!--ALT-SW-->", alt_switch(rel, "sw")).replace("<!--ALT-OC-->", alt_switch(rel, "oc"))
        p = DIST / routes[rel].lstrip("/")
        if routes[rel].endswith("/"):
            p = p / "index.html"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(out, "utf-8")
    (DIST / f"_routes_{LANG}.json").write_text(json.dumps({"routes": {r: routes[r] for r in routes if r != "/404.html"}, "public": public}, ensure_ascii=False), "utf-8")
    if I18N_MISSING:
        miss = ROOT / "output" / f"i18n-missing-{LANG}.txt"
        miss.parent.mkdir(exist_ok=True)
        miss.write_text("\n".join(sorted(I18N_MISSING)) + "\n", "utf-8")
        print(f"  ⚠️ {LANGS[LANG]['name']}: {len(I18N_MISSING)} câu chưa dịch (đang hiện tiếng Việt) – xem output/i18n-missing-{LANG}.txt")
    print(f"Đã tạo {len(public)} trang công khai {LANGS[LANG]['name']} vào {DIST}/{LANG}/")


def js_keys():
    """Các câu main.js cần dịch: T('…') và TF('…', …) trong assets/js/main.js."""
    src = (ROOT / "assets/js/main.js").read_text("utf-8")
    return {m.replace("\\'", "'") for m in re.findall(r"\bTF?\('((?:[^'\\]|\\.)*)'", src)}


def logo_width():
    try:
        from PIL import Image
        with Image.open(ROOT / "assets/img/brand/logo.png") as im:
            return im.width
    except Exception:
        return 247


LOGO_W = logo_width()


def main():
    if IS_VI:
        if DIST.exists():
            shutil.rmtree(DIST)
        shutil.copytree(ROOT / "assets", DIST / "assets")
        if (ROOT / "admin").exists():
            shutil.copytree(ROOT / "admin", DIST / "admin")
        # dựng các ngôn ngữ khác trước (mỗi ngôn ngữ 1 lượt chạy riêng của chính file này) để bản tiếng Việt biết trang nào đã có bản dịch
        alt_public = {}
        for lang in LANGS:
            if lang == DEFAULT_LANG:
                continue
            subprocess.run([sys.executable, str(Path(__file__).resolve()), "--lang", lang], check=True)
            rf = DIST / f"_routes_{lang}.json"
            info = json.loads(rf.read_text("utf-8"))
            rf.unlink()
            ALT_ROUTES[lang], alt_public[lang] = info["routes"], info["public"]
    routes = []
    routes.append(write("/", page_home()))
    routes.append(write("/gioi-thieu/", page_about()))
    if BROCHURE:
        routes.append(write(BR_PATH, page_brochure()))
    routes.append(write("/lien-he/", page_contact()))
    if (SITE.get("ebook") or {}).get("flipbook"):
        routes.append(write(EBOOK_PATH, page_ebook()))
    if CN_PATH:
        routes.append(write(CN_PATH, page_camnang()))
    if KH_PATH and IS_VI:
        routes.append(write(KH_PATH, page_course()))
    if TV_PATH and IS_VI:
        (write(TV_PATH, page_member()) if TV.get("draft") else routes.append(write(TV_PATH, page_member())))  # bản nháp: có trang nhưng không vào sitemap
    if gift_list():
        routes.append(write(GIFT_PATH, page_gifts()))
    if IS_VI:
        routes.append(write(PLEDGE_PATH, page_pledge()))
        routes.append(write(WALL_PATH, page_wall()))
        if REF_PATH:
            routes.append(write(REF_PATH, page_ref()))
        if CTVJ_PATH:
            routes.append(write(CTVJ_PATH, page_ctv_join()))
        if DLJ_PATH:
            routes.append(write(DLJ_PATH, page_dl_join()))
        if SURVEY_PATH:
            write(SURVEY_PATH, page_survey())  # 📝 khảo sát khách cũ: sale gửi link, không vào sitemap
        write(DLO_PATH, page_dl_order())  # 🛒 đại lý tự đặt hàng: link bí mật, không vào sitemap
        write(CTV_PATH, page_ctv())  # trang CTV tự xem hoa hồng: link bí mật, không vào sitemap
        if QUIZ.get("questions"):
            routes.append(write(QUIZ_PATH, page_quiz()))
            write(QUIZ_GROUP_PATH, page_quiz_group())  # màn hình chơi nhóm: không vào sitemap
    if SITE.get("zalo_group"):  # link cố định cho QR, sách, bài đăng: luôn chuyển tới nhóm Zalo đang cài ở /admin (nhóm đầy → đổi link ở /admin là xong)
        write(ZALO_GATE, page_zalo_gate())  # 17/10/2026: cổng để lại tên + số Zalo rồi mới vào nhóm (không vào sitemap)
    if IS_VI and (ocx := page_ocx()):
        write(OCX_PATH, ocx)  # landing quảng cáo Bộ Ở Cữ (không vào sitemap)
    if IS_VI and (qtet := page_qtet()):
        routes.append(write(QTET_PATH, qtet))  # Quà Tết 2027 (có trong sitemap: khách tìm "quà tết cho bố mẹ")
    if IS_VI and (qtdn := page_qtdn()):
        write(QTDN_PATH, qtdn)  # Quà Tết doanh nghiệp: gửi link trực tiếp, không vào sitemap
    if IS_VI and (DATA / "tet-cung-dang.json").exists():
        import build_tet_dang  # trang nhân viên copy bài quà Tết: link riêng, noindex, không vào sitemap
        write(build_tet_dang.PATH, build_tet_dang.page(VERSION))
    routes.append(write("/san-pham/", page_listing("/san-pham/", t("Toàn bộ sản phẩm"), PRODUCTS, "", [(t("Toàn bộ sản phẩm"), None)])))
    sale =[p for p in PRODUCTS if p["on_sale"]]
    if HAS_SALE and sale: routes.append(write("/khuyen-mai/", page_listing("/khuyen-mai/", t("Khuyến Mãi"), sale, t("Các sản phẩm đang có chương trình ưu đãi tại ") + BRAND + ".", [(t("Sản phẩm"), "/san-pham/"), (t("Khuyến Mãi"), None)])))
    for c in CATS:
        items = [p for p in PRODUCTS if p["category"] == c["slug"]]
        if items or IS_VI:
            routes.append(write(f"/danh-muc/{c['slug']}/", page_listing(f"/danh-muc/{c['slug']}/", c["name"], items, c.get("desc", ""), [(t("Sản phẩm"), "/san-pham/"), (c["name"], None)], c.get("about", ""))))
    for n in NEEDS:
        if n["url"].startswith("/nhu-cau/"):
            routes.append(write(n["url"], page_listing(n["url"], n["name"], n["items"], n.get("desc", ""), [(t("Sản phẩm"), "/san-pham/"), (n["name"], None)])))
    for p in PRODUCTS:
        routes.append(write(f"/san-pham/{p['slug']}/", page_product(p)))
    posts = sorted(POSTS["posts"], key=lambda x: x["date"], reverse=True)
    if posts or IS_VI:
        routes.append(write("/goc-song-lanh/", page_blog("/goc-song-lanh/", t("Góc Sống Lành"), posts, [(t("Góc Sống Lành"), None)])))
        for c in POSTS["categories"]:
            path = f"/goc-song-lanh/chuyen-muc/{c['slug']}/"
            cp = [p for p in posts if p["category"] == c["slug"]]
            if cp or IS_VI:
                routes.append(write(path, page_blog(path, c["name"], cp, [(t("Góc Sống Lành"), "/goc-song-lanh/"), (c["name"], None)])))
    for p in posts:
        routes.append(write(f"/goc-song-lanh/{p['slug']}/", page_post(p)))
    for pg in PAGES:
        routes.append(write(f"/{pg['slug']}/", page_simple(pg["slug"], pg["title"], pg["content"])))
    write("/gio-hang/", page_cart())
    write("/thanh-toan/", page_checkout())
    write("/dat-hang-thanh-cong/", page_thanks())
    write("/yeu-thich/", page_wish())
    write("/tim-kiem/", page_search())
    write("/404.html", page_404())

    # dữ liệu cho JavaScript (ngôn ngữ khác: assets/js/data-<mã>.js, có thêm tên tiếng Việt để đơn hàng về CRM vẫn đúng tên)
    shown = {p["slug"] for p in PRODUCTS}
    js_products = []
    for p in PRODUCTS_ALL:
        jp = {
            "slug": p["slug"], "name": p["name"], "short": p.get("short_name") or p["name"], "price": p.get("price"),
            "regular": p.get("regular_price"), "off": p.get("web_off") or 0, "fs": bool(p.get("free_ship")), "days": num(p.get("days")) or 0, "servings": p.get("servings"), "vdef": p.get("vdef", 0), "auto": p.get("auto", 0), "serving_unit": p.get("serving_unit") or "", "unit": p.get("unit", ""),
            "variants": [{k: v for k, v in x.items() if IS_VI is False or k != "name_vi"} for x in p.get("variants", [])],
            "img": pimg(p["images"][0], True), "url": lp(f"/san-pham/{p['slug']}/") if p["slug"] in shown else f"/san-pham/{p['slug']}/", "cat": CAT_BY[p["category"]]["name"],
            "text": strip_tags(p["name"] + " " + p["summary"] + " " + " ".join(p.get("highlights", []))),
            "featured": bool(p.get("featured")), "upsell": [x for x in (p.get("upsell") or []) if x], "combo": bool(p.get("combo")),
            "kw": [k for k in (p.get("keywords") or []) if k],  # từ khóa tìm kiếm nội bộ (không hiển thị)
            "ing": strip_tags(" ".join((x.get("text") or "") + " " + " ".join(x.get("items") or []) for x in p.get("sections", []) if (x.get("title") or "").lower().startswith(("thành phần", "ingredient"))))[:600],  # thành phần: tìm kiếm ưu tiên thấp
            "needs": [x for x in (p.get("needs") or []) if x], "parts": [x["p"]["slug"] for x in p.get("parts") or []],
            "chips": card_chips(p), "pitch": p.get("pitch") or "",
        }
        if p.get("pick_img"):
            jp["pick_img"] = pimg(p["pick_img"], True)  # ảnh rõ món cho ô chọn món của trang CTV, khi ảnh đầu là ảnh bối cảnh
        if not IS_VI:
            jp.update(name_vi=p["name_vi"], unit_vi=p.get("unit_vi") or "", hide=p["slug"] not in shown)
        js_products.append(jp)
    if IS_VI:  # bản tiếng Việt giữ đúng thứ tự cũ
        js_products = [x for x in js_products if x["slug"] in shown]
    cfg = {"brand": BRAND, "hotline": SITE["hotline"], "zalo": tel(SITE["zalo"]), "email": SITE["email"], "zalo_oa": SITE.get("zalo_oa", "") if IS_VI else "", "zalo_group": SITE.get("zalo_group", ""), "ref_path": REF_PATH if IS_VI else "", "gift": (WEB_OFFER.get("gift_title", "") + (" (trị giá " + WEB_OFFER["gift_value"] + ")" if WEB_OFFER.get("gift_value") else "")) if WEB_OFFER.get("gift_enabled") else "",
           "ga4_id": SITE.get("ga4_id", ""), "clarity_id": SITE.get("clarity_id", ""), "meta_pixel": SITE.get("meta_pixel", ""), "tiktok_pixel": SITE.get("tiktok_pixel", ""),
           "endpoint": (SITE.get("api_endpoint") or SITE.get("order_endpoint", "")), "bank": SITE["bank"] if SITE["bank"].get("enabled") else None,
           "shipping_fee": SITE.get("shipping_fee", 0), "free_ship_threshold": SITE.get("free_ship_threshold", 0),
           "aov_milestone": SITE.get("aov_milestone") or {}, "dd": dd_web(),
           "music": {"tracks": music_tracks(), "auto": (SITE.get("music") or {}).get("autoplay", True) is not False, "vol": max(5, min(100, num((SITE.get("music") or {}).get("volume")) or 8)) / 100} if music_tracks() else None,
           "needs": [{"slug": n["slug"], "name": n["name"], "icon": n.get("icon") or "", "url": lp(n["url"])} for n in NEEDS], "chat": chat_cfg()}
    js = "window.TDL_PRODUCTS=" + json.dumps(js_products, ensure_ascii=False) + ";\nwindow.TDL_CONFIG=" + json.dumps(cfg, ensure_ascii=False) + ";\n"
    if not IS_VI:
        cfg.update(lang=LANG, paths={r: lp(r) for r in ("/", "/san-pham/", "/gio-hang/", "/thanh-toan/", "/dat-hang-thanh-cong/", "/tim-kiem/")})
        keys = js_keys()
        i18n_js = {k: I18N[k] for k in sorted(keys) if I18N.get(k)}
        I18N_MISSING.update(k for k in keys if not I18N.get(k))
        js = ("window.TDL_PRODUCTS=" + json.dumps(js_products, ensure_ascii=False) + ";\nwindow.TDL_CONFIG=" + json.dumps(cfg, ensure_ascii=False) +
              ";\nwindow.TDL_I18N=" + json.dumps(i18n_js, ensure_ascii=False) + ";\n")
    (DIST / "assets/js" / DATA_JS).write_text(js, "utf-8")
    if not IS_VI:
        finish_lang(routes)
        return
    (DIST / "assets/data").mkdir(parents=True, exist_ok=True)
    shutil.copy(DATA / "vn-units.json", DIST / "assets/data/vn-units.json")

    # lastmod = ngày nội dung trang đó thật sự đổi (theo git). Trước đây ghi "hôm nay" cho mọi trang → Google bỏ qua tín hiệu này.
    def sm_url(loc, r, lang=None):
        d = route_date(r, lang)
        return f"<url><loc>{DOMAIN}{loc}</loc>" + (f"<lastmod>{d}</lastmod>" if d else "") + "</url>"
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [sm_url(r, r) for r in routes]
    for lang, pub in alt_public.items():
        sm += [sm_url(ALT_ROUTES[lang][r], r, lang) for r in pub]
    sm.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(sm), "utf-8")
    private = ["/gio-hang/", "/thanh-toan/", "/dat-hang-thanh-cong/", CTV_PATH]
    private += [ALT_ROUTES[lang][r] for lang in ALT_ROUTES for r in private if r in ALT_ROUTES[lang]]
    (DIST / "robots.txt").write_text("User-agent: *\nAllow: /\n" + "".join(f"Disallow: {r}\n" for r in private) + f"Disallow: /admin/\nDisallow: /chat-kb.txt\nDisallow: /so-tay.json\n\nSitemap: {DOMAIN}/sitemap.xml\n", "utf-8")
    (DIST / "llms.txt").write_text(llms_txt(), "utf-8")
    (DIST / "chat-kb.txt").write_text(chat_kb(), "utf-8")  # kiến thức cho trợ lý chat (api/src/chat.js)
    # 📗 Sổ tay (15/11/2026 chuyển sang CRM, bản chính trong D1 – api/src/sotay.js): vars = số điền ô {hotline}, {shipping_fee}… từ Cài đặt website; seed = bản cũ data/so-tay.json để máy chủ chép sang lần đầu; items giữ cho máy chủ bản cũ
    _vars = {k: sotay_fill("{" + k + "}") for k in ("hotline", "company", "email", "address", "domain", "brand", "tax_code", "tax_date", "opening_hours", "slogan", "shipping_fee", "free_ship_threshold")}
    # 25/11/2026 (rà soát bảo mật): file này ai cũng tải được → chỉ còn số điền ô (thông tin công khai). Nội dung Sổ tay (câu trả lời đã duyệt, điều không được nói…) đã nằm trong D1 (kv so_tay, 25 mục) từ 15/11, không xuất ra web nữa.
    (DIST / "so-tay.json").write_text(json.dumps({"remind_days": SOTAY.get("remind_days") or 90, "vars": _vars}, ensure_ascii=False), "utf-8")
    (DIST / "bot-proofs.json").write_text(json.dumps(bot_proofs(), ensure_ascii=False), "utf-8")  # ảnh giấy tờ cho trợ lý Fanpage (api/src/fb.js)
    (DIST / "ngay-doi.json").write_text(json.dumps(dd_api(), ensure_ascii=False), "utf-8")  # 🎉 Ngày Đôi: máy chủ đọc để miễn ship + thêm quà vào đơn (api/src/ngaydoi.js)
    (DIST / "dl-gia.json").write_text(json.dumps(dl_prices(), ensure_ascii=False), "utf-8")  # 🛒 giá lẻ cho đại lý tự đặt hàng (api/src/daily.js dlPrices)
    (DIST / "web-gia.json").write_text(json.dumps(web_prices(), ensure_ascii=False), "utf-8")  # 💰 giá web để máy chủ tính lại tiền đơn (api/src/webgia.js)
    (DIST / "anh-zalo.json").write_text(json.dumps(zalo_imgs(), ensure_ascii=False), "utf-8")  # kho ảnh thật cho bài đăng nhóm Zalo (api/src/zbot.js)
    if SITE.get("indexnow_key"):  # file xác minh IndexNow (Bing, Yandex…): workflow deploy.yml báo các trang mới sửa sau mỗi lần đăng
        (DIST / f'{SITE["indexnow_key"]}.txt').write_text(SITE["indexnow_key"], "utf-8")
    (DIST / "CNAME").write_text(DOMAIN.replace("https://", "").replace("http://", "") + "\n", "utf-8")
    (DIST / ".nojekyll").write_text("", "utf-8")
    # 📍 mã QR / link ngắn /q/<mã>/: máy chủ api đếm lượt quét rồi chuyển tới trang đích kèm UTM (link quản lý ở CRM → 📍 Link & QR, api/src/links.js)
    (DIST / "_redirects").write_text("/cam-ket-song-lanh/*  /toi-chon-song-lanh/  301\n/cam-ket-song-lanh  /toi-chon-song-lanh/  301\n/q/*  https://api.thucduonglanh.vn/q/:splat  302\n/admin/qr  https://crm.thucduonglanh.vn/#link-qr  302\n/admin/qr/  https://crm.thucduonglanh.vn/#link-qr  302\n", "utf-8")
    (DIST / "_headers").write_text(
        "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n"
        "/assets/css/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        # giá + cách tính tiền (data*.js, main.js): chỉ giữ 5 phút. 24/12/2026: lúc vừa đăng web, bộ đệm lưu file CŨ dưới ?v= MỚI → giữ 1 năm, giỏ tính giá cũ
        + "".join(f"/assets/js/{f}\n  Cache-Control: public, max-age=300, must-revalidate\n" for f in ("data.js", "data-en.js", "main.js"))
        + "".join(f"/assets/js/{f}\n  Cache-Control: public, max-age=31536000, immutable\n" for f in ("qrcode.js", "quiz-nhom.js")) +
        "/assets/img/*\n  Cache-Control: public, max-age=604800\n"
        "/qua-tet/cung-dang/*\n  X-Robots-Tag: noindex, nofollow\n/assets/img/tet-cung-dang/*\n  X-Robots-Tag: noindex\n"
        "/assets/fonts/*\n  Cache-Control: public, max-age=2592000\n"  # font tự lưu (25/11/2026, thay Google Fonts)
        "/assets/video/*\n  Cache-Control: public, max-age=604800\n", "utf-8")
    print(f"Đã tạo {len(routes)} trang công khai + 6 trang chức năng vào {DIST}")
    build_crm()
    if IS_VI:
        from build_congsu import build_congsu  # trang tuyển dụng congsu.thucduonglanh.vn → dist-congsu/
        build_congsu()


def route_date(r, lang=None):
    """Ngày sửa gần nhất (git) của file nội dung làm ra trang r (đường dẫn tiếng Việt). Trang tổng hợp: ngày mới nhất của các file con."""
    def files(folder, stem):
        base = [CONTENT / folder / f"{stem}{ext}" for ext in (".json", ".md")]
        return [f for b in base for f in (b, b.with_name(f"{b.stem}.{lang}{b.suffix}") if lang else b) if f.exists()]
    segs = [x for x in r.split("/") if x]
    if not segs:
        return src_date(*[k for k in GIT_DATES if k.startswith(("content/", "data/home", "data/site"))])  # trang chủ: lần sửa nội dung mới nhất
    if segs[0] == "san-pham" and len(segs) == 2:
        return src_date(*(files("products", segs[1]) + files("combos", segs[1])))
    if segs[0] == "goc-song-lanh" and len(segs) == 2:
        return src_date(*files("posts", segs[1]))
    if len(segs) == 1 and (CONTENT / "pages" / f"{segs[0]}.md").exists():
        return src_date(*files("pages", segs[0]))
    if segs[0] in ("san-pham", "danh-muc", "nhu-cau"):
        return src_date(*[k for k in GIT_DATES if k.startswith(("content/products/", "content/combos/", "data/categories", "data/needs"))])
    if segs[0] == "goc-song-lanh":
        return src_date(*[k for k in GIT_DATES if k.startswith(("content/posts/", "data/post-categories"))])
    return None


def llms_txt():
    """/llms.txt: bản tóm tắt dạng chữ cho ChatGPT, Claude, Gemini, Perplexity… (thương hiệu, sản phẩm, giá, chính sách, bài viết).
    Tự sinh từ dữ liệu web nên luôn khớp với trang. Chuẩn đề xuất tại llmstxt.org."""
    def price_of(p):
        ps = [v["price"] for v in p.get("variants", []) if v.get("price") is not None] or ([p["price"]] if p.get("price") is not None else [])
        return ("giá từ " if len(ps) > 1 else "giá ") + money(min(ps)) if ps else "liên hệ báo giá"
    def line(p):
        x = f'- [{p["name"]}]({DOMAIN}/san-pham/{p["slug"]}/): {strip_tags(md_inline(p["summary"])).strip()} ('
        vs = [v for v in p.get("variants", []) if v.get("price") is not None]
        x += "; ".join(f'{v["name"]}: {money(v["price"])}' for v in vs) if len(vs) > 1 else price_of(p)
        x += f', {p["unit"]}' if p.get("unit") and not p.get("combo") and len(vs) <= 1 else ""
        x += f'; nhà sản xuất: {p["manufacturer"]}' if p.get("manufacturer") else ""
        return x + ")"
    th, fee = SITE.get("free_ship_threshold") or 0, SITE.get("shipping_fee") or 0
    out = [f"# {BRAND} (VitaGreen Nutrition)", "",
           f"> {BRAND} là thương hiệu dinh dưỡng từ hạt, trà thảo mộc và thực phẩm thuần chay của Công ty TNHH Tập đoàn VitaGreen Nutrition (MST {SITE.get('tax_code', '')}), "
           f"trụ sở {SITE['address']}. Website chính thức: {DOMAIN.split('//')[-1]}. Bán online, giao hàng toàn quốc.", "",
           f"Khẩu hiệu: {SITE.get('slogan', '')}. Triết lý: Sống xanh – sống lành – sống có giá trị.",
           "Các sản phẩm là thực phẩm hoặc thực phẩm bổ sung, không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh. Công dụng chỉ theo hồ sơ công bố ghi trên từng trang sản phẩm.", "",
           "## Liên hệ & mua hàng", "",
           f"- Hotline / Zalo: {SITE['hotline']} ({SITE.get('opening_hours', '')})", f"- Email: {SITE['email']}",
           f"- Đặt hàng: trên từng trang sản phẩm (Mua ngay / Thêm vào giỏ hàng), thanh toán khi nhận hàng (COD) hoặc chuyển khoản QR.",
           f"- Phí giao hàng {money(fee)}, miễn phí cho đơn từ {money(th)}. Được kiểm tra hàng trước khi thanh toán; đổi trả 7 ngày nếu lỗi do nhà sản xuất." if th and fee else "",
           f"- [Giới thiệu thương hiệu]({DOMAIN}/gioi-thieu/) · [Liên hệ]({DOMAIN}/lien-he/)", "",
           "## Sản phẩm", ""]
    out += [line(p) for p in PRODUCTS if not p.get("combo")]
    combos = [p for p in PRODUCTS if p.get("combo")]
    if combos:
        out += ["", "## Gói giải pháp (combo)", ""] + [line(p) for p in combos]
    out += ["", "## Danh mục", ""] + [f'- [{c["name"]}]({DOMAIN}/danh-muc/{c["slug"]}/): {c.get("desc", "")}' for c in CATS]
    posts = sorted(POSTS["posts"], key=lambda x: x["date"], reverse=True)
    if posts:
        out += ["", "## Bài viết (Góc Sống Lành)", ""] + [f'- [{x["title"]}]({DOMAIN}/goc-song-lanh/{x["slug"]}/): {x["excerpt"]}' for x in posts]
    out += ["", "## Chính sách", ""] + [f'- [{pg["title"]}]({DOMAIN}/{pg["slug"]}/)' for pg in PAGES]
    out += ["", "## English", "", f"- [English version]({DOMAIN}/en/)", ""]
    return "\n".join(x for x in out if x is not None)


_cbf = DATA / "chatbot.json"  # 💬 trợ lý chat An Lành (26/10/2026): sửa ở /admin → Cài đặt → Trợ lý chat
CHAT = json.loads(_cbf.read_text("utf-8")) if _cbf.exists() else {}
_stf = DATA / "so-tay.json"  # 📗 Sổ tay doanh nghiệp: từ 15/11/2026 sửa trong CRM (D1); file này chỉ còn là bản gốc để chép sang lần đầu
SOTAY = json.loads(_stf.read_text("utf-8")) if _stf.exists() else {"items": []}


def sotay_fill(s):
    """Ô {…} trong Sổ tay lấy từ Cài đặt website → đổi số ở 1 chỗ là cả Sổ tay đổi theo (không ghi số tay 2 nơi)."""
    s = fill(str(s or ""))
    for k in ("tax_code", "tax_date", "opening_hours", "slogan"):
        s = s.replace("{" + k + "}", str(SITE.get(k) or ""))
    for k in ("shipping_fee", "free_ship_threshold"):
        s = s.replace("{" + k + "}", money(SITE.get(k) or 0))
    return s


def sotay_items():
    """Mục Sổ tay đang dùng (bỏ mục Tắt), đã điền số từ Cài đặt website."""
    return [{"group": x.get("group") or "Khác", "title": sotay_fill(x.get("title")), "body": sotay_fill(x.get("body")), "status": x.get("status") or "Chờ anh xác nhận",
             "by": x.get("by") or "", "date": str(x.get("date") or "")[:10]} for x in SOTAY.get("items") or [] if x.get("title") and x.get("status") != "Tắt"]


def sotay_kb():
    """Phần Sổ tay trong /chat-kb.txt: mọi trợ lý (chat web, Zalo, Fanpage, viết bài, chấm bài) đọc qua kb() của api/src/chat.js."""
    its = sotay_items()
    if not its:
        return []
    out = ["# SỔ TAY DOANH NGHIỆP (nguồn chính thức: câu chuyện, chính sách, bản sắc, câu trả lời đã duyệt, điều không được nói)", "",
           "Sổ tay là nguồn chính: thông tin công ty, chính sách, cách nói khác chỗ khác thì theo Sổ tay. Câu trả lời mẫu dùng đúng ý, được nói lại cho tự nhiên.", ""]
    for g in dict.fromkeys(x["group"] for x in its):
        out += [f"## {g}", ""]
        for x in its:
            if x["group"] == g:
                out += [f"### {x['title']}", x["body"].strip(), ""]
    return out


def chat_cfg():
    """Cài đặt trợ lý chat gửi xuống main.js (TDL_CONFIG.chat). Chỉ bản tiếng Việt, cần máy chủ api (endpoint …/api)."""
    ep = SITE.get("api_endpoint") or ""
    if not (IS_VI and CHAT.get("enabled") and ep.endswith("/api")):
        return None
    wv = SITE.get("welcome_voucher") or {}
    eb = SITE.get("ebook") or {}
    return {"name": CHAT.get("name") or "An Lành", "role": CHAT.get("role") or "", "greet": CHAT.get("greeting") or "",
            "quick": [q for q in (CHAT.get("quick") or []) if q][:6], "after": max(1, int(num(CHAT.get("gift_after")) or 2)),
            "gtitle": CHAT.get("gift_title") or "🎁 Quà tặng", "gtext": CHAT.get("gift_text") or "",
            "cn": CN.get("reader", "") if CN_PATH else "", "eb": eb.get("flipbook", ""), "kh": KH_PATH if IS_VI else "",  # 28/11/2026: quà mặc định = khoá học
            "wvc": wv.get("code", "") if wv.get("enabled") else "", "wvp": num((re.search(r"(\d+)\s*%", wv.get("label") or "") or [0, 0])[1]) or 0,
            "fs": SITE.get("free_ship_threshold") or 0, "hours": SITE.get("opening_hours", ""),
            "privacy": "/chinh-sach-bao-mat/"}


def zalo_imgs():
    """/anh-zalo.json: ảnh thật trong các bài viết (ảnh bìa + ảnh trong bài, kèm chú thích) để trợ lý nhóm Zalo chọn ảnh minh hoạ cho bài đăng.
    Ảnh sản phẩm không đưa vào đây: bài nói về sản phẩm đã tự lấy ảnh sản phẩm."""
    out, seen = [], set()
    def add(src, alt, title):
        if not src or src in seen or "/img/products/" in src or "/brand/" in src or not alt:
            return
        seen.add(src)
        # ảnh gốc: đường dẫn không đổi giữa các lần build (ảnh tối ưu ở assets/img/auto đổi mã mỗi lần build → bài hẹn đăng hôm sau mất ảnh); thumb chỉ để CRM xem nhanh
        it = {"url": DOMAIN + src, "thumb": DOMAIN + img_url(src, 400), "alt": html.unescape(alt).strip(), "bai": title}
        try:  # 🎵 TikTok bài ảnh chỉ nhận JPG / WebP tối đa 1080 × 1920 (api/src/ttp.js chỉ chọn ảnh có tt)
            from PIL import Image
            with Image.open(ROOT / src.lstrip("/")) as im:
                w, h = im.size
            if src.lower().endswith((".jpg", ".jpeg", ".webp")) and max(w, h) <= 1920 and min(w, h) <= 1080:
                it["tt"] = 1
        except Exception:
            pass
        out.append(it)
    for p in POSTS["posts"]:
        add(p["image"], p["title"], p["title"])
        for m in re.finditer(r'<img[^>]*?src="([^"]+)"[^>]*?alt="([^"]*)"|<img[^>]*?alt="([^"]*)"[^>]*?src="([^"]+)"', p["content"]):
            add(m.group(1) or m.group(4), m.group(2) or m.group(3), p["title"])
    return out


def dd_item(slug, label):
    """Quà Ngày Đôi: tên tiếng Việt + quy cách đầu tiên của sản phẩm (để kho gói đúng)."""
    p = next((x for x in PRODUCTS if x["slug"] == slug), None)
    if not p:
        if slug:
            print(f"⚠️ Ngày Đôi: không có sản phẩm {slug} → bỏ quà này")
        return None
    vs = p.get("base_variants") or p.get("variants") or []
    v = vs[0] if vs else None
    return {"name": p.get("name_vi") or p["name"], "variant": ((v.get("name_vi") or v.get("name")) if v else (p.get("unit_vi") or p.get("unit") or "")),
            "label": label or ("1 " + (p.get("name_vi") or p["name"]))}


def dd_api():
    """🎉 Ngày Đôi Sống Lành (site.json → double_day): /ngay-doi.json cho máy chủ api (ngaydoi.js)."""
    c = SITE.get("double_day") or {}
    if not c.get("enabled"):
        return {"enabled": False}
    return {"enabled": True, "name": c.get("name") or "Ngày Đôi Sống Lành", "free_ship": c.get("free_ship", True) is not False,
            "free_ship_min": int(num(c.get("free_ship_min")) or 0), "gift_min": int(num(c.get("gift_min")) or 0), "gift": dd_item(c.get("gift_slug") or "", c.get("gift_label") or ""),
            "gift2_min": int(num(c.get("gift2_min")) or 0), "gift2": dd_item(c.get("gift2_slug") or "", c.get("gift2_label") or ""),
            "first_n": int(num(c.get("first_n")) or 0), "first_min": int(num(c.get("first_min")) or 0), "first": dd_item(c.get("first_slug") or "", c.get("first_label") or ""),
            "gift_skip": [x for x in re.split(r"[,\s]+", c.get("gift_skip") or "") if any(p["slug"] == x for p in PRODUCTS)],
            "gift_skip_names": [p.get("short_vi") or p.get("short") or p.get("name_vi") or p["name"] for x in re.split(r"[,\s]+", c.get("gift_skip") or "") for p in PRODUCTS if p["slug"] == x]}  # tiền SP lãi mỏng không tính vào mức quà


def dd_web():
    """TDL_CONFIG.dd cho main.js: dải thông báo + đếm ngược, miễn ship trong giỏ, dòng quà ở thanh toán."""
    a = dd_api()
    if not a.get("enabled"):
        return None
    c = SITE.get("double_day") or {}
    return {"name": a["name"], "free_ship": a["free_ship"], "free_ship_min": a["free_ship_min"], "gift_min": a["gift_min"] if a["gift"] else 0, "gift": (a["gift"] or {}).get("label", ""), "gift2_min": a["gift2_min"] if a["gift2"] else 0, "gift2": (a["gift2"] or {}).get("label", ""),
            "first_n": a["first_n"] if a["first"] else 0, "first_min": a["first_min"], "first": (a["first"] or {}).get("label", ""), "teaser": c.get("teaser", True) is not False, "gift_skip": a["gift_skip"], "gift_skip_names": a["gift_skip_names"]}


def bot_proofs():
    """/bot-proofs.json: ảnh giấy tờ từng sản phẩm (bản tự công bố, phiếu kiểm nghiệm, GMP…) để trợ lý Fanpage gửi thẳng vào Messenger khi khách hỏi hồ sơ (api/src/fb.js, thẻ [[giayto:mã]]).
    Messenger không nhận chắc ảnh WebP → chép sang JPG ở /fb-img/ (đường dẫn cố định theo tên file gốc)."""
    from PIL import Image
    out, d = {}, DIST / "fb-img"
    for p in PRODUCTS:
        items = []
        for x in p.get("proofs") or []:
            src = str(x.get("file") or "")
            if not x.get("title") or not re.search(r"\.(webp|jpe?g|png)$", src, re.I) or not (ROOT / src.lstrip("/")).exists():
                continue
            name = Path(src).stem + ".jpg"
            if not (d / name).exists():
                d.mkdir(parents=True, exist_ok=True)
                with Image.open(ROOT / src.lstrip("/")) as im:
                    im = im.convert("RGB"); im.thumbnail((1600, 1600)); im.save(d / name, "JPEG", quality=85, optimize=True)
            items.append({"t": x["title"] + (f' – {x["org"]}' if x.get("org") else ""), "url": f"{DOMAIN}/fb-img/{name}"})
        if items:
            out[p["slug"]] = items[:6]
    return out


def chat_kb():
    """/chat-kb.txt: kiến thức cho trợ lý chat (api/src/chat.js tải về, lưu đệm 10 phút). Tự sinh từ dữ liệu web nên sửa web là bot biết ngay:
    bản tóm tắt llms.txt + chi tiết từng sản phẩm (thành phần, cách dùng, hỏi đáp, giấy tờ) + chính sách + quà tặng + kiến thức thêm ở /admin."""
    def txt(s):
        return re.sub(r"\n{3,}", "\n\n", strip_tags(md(str(s or ""))).strip())
    def money_of(p):
        vs = [v for v in p.get("variants", []) if v.get("price") is not None]
        if vs:
            return "; ".join(f'{v["name"]}: {money(v["price"])}' + (f' (giá gốc {money(v["regular_price"])})' if v.get("regular_price") and v["regular_price"] > v["price"] else "") for v in vs)
        return money(p["price"]) if p.get("price") is not None else "liên hệ"
    out = [llms_txt(), "", f"# KIẾN THỨC CHI TIẾT CHO TRỢ LÝ {(CHAT.get('name') or 'An Lành').upper()}", "",
           f"Tên trợ lý: {CHAT.get('name') or 'An Lành'} – {CHAT.get('role') or ''}. Giờ làm việc của chuyên viên: {SITE.get('opening_hours', '')}. Hotline / Zalo: {SITE['hotline']} (Zalo: {zalo_link()}).", ""]
    for p in PRODUCTS:
        out += [f"## Sản phẩm: {p['name']}", f"- Mã gợi ý thẻ sản phẩm: [[sp:{p['slug']}]]", f"- Link: {DOMAIN}/san-pham/{p['slug']}/", f"- Giá trên web: {money_of(p)}"]
        if p.get("images"):
            out.append(f"- Ảnh: {DOMAIN}{p['images'][0] if not p['images'][0].startswith('http') else ''}")  # trợ lý nhóm Zalo (api/src/zbot.js) lấy ảnh này đăng kèm bài: ảnh gốc vì đường dẫn không đổi giữa các lần build
        if p.get("free_ship"):
            out.append("- Miễn phí giao hàng")
        for k, lb in (("unit", "Quy cách"), ("summary", "Tóm tắt"), ("pitch", "Điểm chính"), ("manufacturer", "Nhà sản xuất"), ("tagline", "Thông điệp"), ("subline", "Mô tả")):
            if p.get(k):
                out.append(f"- {lb}: {txt(p[k])}")
        if p.get("days"):
            out.append(f"- Dùng trong: {p['days']} ngày")
        for x in p.get("items") or []:  # gói / combo
            out.append(f"- Trong gói: {x.get('qty', 1)} × {x.get('title') or x.get('product')} {x.get('variant') or ''} – {x.get('benefit') or ''}: {txt(x.get('detail') or x.get('note'))}")
        if p.get("highlights"):
            out += ["- Nổi bật:"] + [f"  - {txt(h)}" for h in p["highlights"] if h]
        if p.get("badges"):
            out += ["- Cam kết / chứng nhận:"] + [f"  - {txt(h)}" for h in p["badges"] if h]
        for s in p.get("sections") or []:
            body = "\n".join(x for x in [txt(s.get("text")), *[f"  - {txt(i)}" for i in s.get("items") or [] if i],
                                         *[f"  - {' | '.join(txt(c) for c in (r if isinstance(r, list) else r.values()))}" for r in s.get("rows") or [] if r]] if x)
            if body:
                out.append(f"### {s.get('title') or ''}\n{body}")
        pf = [x for x in (p.get("proofs") or []) if x.get("title")]
        if pf:
            out += ["### Hồ sơ, giấy tờ"] + [f"- {x['title']}" + "".join(f", {x[k]}" for k in ("org", "number", "date", "scope") if x.get(k)) for x in pf]
        qa = product_faqs(p)
        if qa:
            out += ["### Hỏi đáp"] + [f"Hỏi: {q}\nĐáp: {txt(a)}" for q, a in qa]
        if p.get("disclaimer"):
            out.append(f"- Lưu ý bắt buộc: {txt(p['disclaimer'])}")
        out.append("")
    gl = gift_list()
    if gl:
        out += ["## Quà tặng miễn phí trên web"] + [f"- {g['title']} ({g['sub']}): " + ("" if g["href"].startswith("http") else DOMAIN) + gift_href(g, "chat") for g in gl]
    wv = SITE.get("welcome_voucher") or {}
    if wv.get("enabled") and wv.get("code"):
        out.append(f"- Khách để lại tên và số Zalo để nhận quà thì được thêm mã {wv['code']} ({wv.get('label', '')} tổng tiền hàng khi đặt trên web): không cần đơn tối thiểu, không giới hạn số tiền giảm, mỗi số điện thoại dùng 1 lần; mã tự lưu và tự trừ lúc đặt hàng, không cần nhập. Miễn phí ship vẫn tính theo tiền hàng trước khi giảm (đơn từ {money(SITE.get('free_ship_threshold') or 0)}).")
    if WEB_OFFER.get("gift_enabled") and WEB_OFFER.get("gift_title"):
        out.append(f"- Quà khi vào nhóm Zalo / mua trên web: {WEB_OFFER['gift_title']}" + (f" (học thử bài 1 miễn phí tại {DOMAIN}{KH_PATH}, để tên + số Zalo là mở cả {len(KH['lessons'])} bài)" if KH_PATH else ""))
    out.append("")
    for pg in PAGES:
        if pg["slug"] in ("chinh-sach-giao-hang", "chinh-sach-doi-tra", "chinh-sach-thanh-toan", "chinh-sach-kiem-hang", "huong-dan-mua-hang"):
            out += [f"## {pg['title']} ({DOMAIN}/{pg['slug']}/)", strip_tags(fill(pg["content"])).strip()[:2500], ""]
    if QTDN.get("giao"):  # quà Tết công ty có chính sách giao riêng, khác mức freeship chung của web
        g = QTDN["giao"]
        out += [f"## {QTDN['name']}: set quà Tết cho công ty tặng nhân viên, đối tác ({DOMAIN}{QTDN_PATH})",
                f"- Đơn từ {QTDN['min']} set (một số set từ {QTDN['min_small']} set), nhận đơn đến hết {QTDN['until']}, có hóa đơn VAT. Giá từng set và giá theo số lượng: mời khách xem ở trang trên.",
                f"- Giao hàng CHỈ cho đơn quà Tết công ty (không dùng mức miễn phí vận chuyển chung của web): {g['mien_phi']} {g['con_lai']}",
                f"- Xem mẫu: {g['mau']} Không tự hẹn ngày giờ, xin tên, số điện thoại để chuyên viên gọi lại.", ""]
    if CHAT.get("knowledge"):
        out += ["# KIẾN THỨC THÊM (soạn ở /admin)", "", str(CHAT["knowledge"]).strip(), ""]
    # 📗 Sổ tay không nối ở đây nữa (15/11/2026): máy chủ tự nối bản trong CRM vào cuối kiến thức (api/src/chat.js kb() + sotay.js stKb)
    import html as _html
    return re.sub(r"[ \t]+\n", "\n", re.sub(r"\n{3,}", "\n\n", _html.unescape("\n".join(out))))


def crm_gifts():
    """Quà tặng cho nhân sự gửi khách trong CRM: link đọc thẳng (khách đã có trong CRM, không bắt điền form lại)."""
    out = []
    if CN_PATH:
        r = CN["reader"]
        out.append({"key": "camnang", "title": "Cẩm nang Sống khỏe chủ động", "link": r + ("&" if "?" in r else "?") + "ma=crm", "landing": DOMAIN + CN_PATH,
                    "image": DOMAIN + (CN.get("image") or f"{CN_IMG}/cover-art.webp"), "desc": "32 trang có sách nói: mâm cơm cân bằng, gạo lứt, giữ sức sau tuổi 45, nhật ký 7 ngày. Hợp với mọi khách."})
    eb = SITE.get("ebook") or {}
    if eb.get("flipbook"):
        out.append({"key": "ebook", "title": "Ebook Dinh Dưỡng cho Cơ Xương Khớp", "link": eb["flipbook"], "landing": DOMAIN + eb.get("url", "/ebook/"),
                    "image": DOMAIN + (eb.get("image") or ""), "desc": "Nên ăn gì, tránh gì cho 6 vấn đề cơ xương khớp, 20+ món dễ nấu, video thực đơn 7 ngày. Hợp khách lớn tuổi, đau mỏi, gout."})
    return out


def build_crm():
    """CRM cho nhân sự tại crm.thucduonglanh.vn (thư mục dist-crm/) + bản CRM của công ty bên kia đặt sẵn trong thư mục con cùng tên miền."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import brand as brandlib  # 🏢 mỗi công ty 1 tệp brands/<key>.json (CRM_BRAND=vietan python3 build.py → dist-crm-vietan/), mặc định tdl không đổi gì
    if not (ROOT / "crm").exists():
        return
    B = brandlib.load()
    out = ROOT / ("dist-crm" if B["key"] == "tdl" else "dist-crm-" + B["key"])
    build_crm_one(brandlib, B, out)
    if not B.get("xc"):
        return
    # ⇄ Chuyển CRM ngay trong ứng dụng (25/12/2026, anh Sơn): iPhone không mở được ứng dụng web khác, link khác tên miền thì bật khung trình duyệt
    # → đặt nguyên bản CRM bên kia ở /viet-an/ (trên thucduonglanh.vn) và /thuc-duong-lanh/ (trên vietanbio.vn). Nó vẫn gọi máy chủ của công ty nó, dữ liệu trên máy tách riêng (XB trong crm/app.js).
    P = brandlib.load(B["xc"])
    d = P["xc_dir"]
    sub = out / d
    build_crm_one(brandlib, P, sub, nested=True)
    crm_rebase(sub, d)
    first = B["key"] == "tdl"  # thanh 2 ô luôn xếp Thực Dưỡng Lành trước, ở cả 2 bên
    for f, xc in ((out / "crm-data.js", {"path": d, "name": P["name"], "first": first}), (sub / "crm-data.js", {"path": "", "name": B["name"], "first": not first})):
        f.write_text(f.read_text("utf-8") + "window.CRM_XC=" + json.dumps(xc, ensure_ascii=False) + ";\n", "utf-8")
    # Trang được gọi thêm đúng máy chủ + ảnh của công ty bên kia, không mở gì khác (vẫn không cho đặt trang này vào khung của trang khác)
    dom, h = P.get("domain") or "thucduonglanh.vn", (out / "_headers").read_text("utf-8")
    for a, b in (("connect-src 'self'", f"connect-src 'self' https://api.{dom}"), ("img-src 'self' data:", f"img-src 'self' data: https://{dom} https://api.{dom}")):
        if h.count(a) != 1:
            raise SystemExit("❌ _headers của CRM đổi dạng, không thêm được máy chủ bên kia: " + a)
        h = h.replace(a, b)
    h += f"/{d}/\n  Cache-Control: no-cache\n/{d}/index.html\n  Cache-Control: no-cache\n/{d}/crm-data.js\n  Cache-Control: no-cache\n" \
         f"/{d}/qrcode.js\n  Cache-Control: public, max-age=86400\n/{d}/app.js\n  Cache-Control: public, max-age=31536000, immutable\n/{d}/app.css\n  Cache-Control: public, max-age=31536000, immutable\n"
    (out / "_headers").write_text(h, "utf-8")
    print(f"⇄ Đã đặt CRM {P['name']} vào {sub}")


def crm_rebase(d, base):
    """Đổi link gốc (/app.js, /huong-dan/…, href="/") trong bản CRM đặt ở thư mục con thành /<base>/…; chỉ đổi đường dẫn tới tệp / thư mục có thật trong bản đó."""
    names = sorted((p.name for p in d.iterdir()), key=len, reverse=True)
    pat = re.compile(r"""(?<=["'(=])/(?=(?:%s)(?:["'?#/)]|$))""" % "|".join(re.escape(n) for n in names), re.M)
    home = re.compile(r"""(href=\\?["'])/(?=["'#?])""")
    for f in d.rglob("*"):
        if f.is_file() and f.suffix in {".html", ".js", ".css", ".json"}:
            s = f.read_text("utf-8")
            t = pat.sub(f"/{base}/", s)
            if "huong-dan" in f.parts:  # trang hướng dẫn: link "/" = mở CRM. app.js thì "/" là CRM gốc của ứng dụng (nút về bên kia), giữ nguyên
                t = home.sub(rf"\g<1>/{base}/", t)
            if t != s:
                f.write_text(t, "utf-8")
    left = [f"{f.relative_to(d)}: {m.group(0)}" for f in d.rglob("*") if f.is_file() and f.suffix in {".html", ".js", ".css"}
            for m in re.finditer(r"""["'(]/(?:%s)\b""" % "|".join(re.escape(n) for n in names), f.read_text("utf-8"))]
    if left:
        raise SystemExit("❌ CRM đặt trong thư mục con còn link về gốc: " + "; ".join(left[:5]))
    ver = hashlib.md5((d / "app.js").read_bytes() + (d / "app.css").read_bytes()).hexdigest()[:8]
    ix = d / "index.html"
    ix.write_text(re.sub(r"\?v=[0-9a-f]{8}", "?v=" + ver, ix.read_text("utf-8")), "utf-8")


def build_crm_one(brandlib, B, out, nested=False):
    """1 bản CRM của công ty B ra thư mục out. nested = bản đặt trong thư mục con của CRM công ty kia (không có manifest, _headers, robots riêng)."""
    src = ROOT / "crm"
    # Trùng tên hàm trong app.js → hàm sau đè hàm trước, cả tab hỏng (10/10/2026: webSrc làm tab Đơn hàng không mở được)
    names = re.findall(r"^  function ([A-Za-z0-9_$]+)\(", (src / "app.js").read_text("utf-8"), re.M)
    dup = sorted({n for n in names if names.count(n) > 1})
    if dup:
        raise SystemExit("❌ crm/app.js có hàm trùng tên: " + ", ".join(dup) + " – đổi tên hàm mới rồi build lại.")
    if out.exists():
        shutil.rmtree(out)
    out.mkdir()
    import hashlib
    # Nén CSS
    css_raw = (src / "app.css").read_text("utf-8")
    css_min = re.sub(r'/\*[\s\S]*?\*/', '', css_raw)
    css_min = re.sub(r'\s+', ' ', css_min)
    css_min = re.sub(r'\s*([\{\};,>~])\s*', r'\1', css_min)  # không gộp quanh + và : – calc(a + b) bắt buộc có dấu cách, bỏ đi là trình duyệt bỏ cả dòng (lề trang CRM = 0)
    css_min = re.sub(r';}', '}', css_min).strip()
    (out / "app.css").write_text(css_min, "utf-8")

    # Nén JS
    js_raw = (src / "app.js").read_text("utf-8")
    try:
        import rjsmin
        js_min = rjsmin.jsmin(js_raw)
    except Exception:
        js_min = js_raw
    (out / "app.js").write_text(js_min, "utf-8")
    qsrc = ROOT / "assets/js/qrcode.js"  # 25/11/2026: dùng chung file của website (trước đây crm/qrcode.js là bản sao y hệt)
    if qsrc.exists():  # thư viện vẽ mã QR (qrcode-generator, MIT) cho tab 📍 Link & QR, chỉ tải khi mở tab
        q = qsrc.read_text("utf-8")
        try:
            import rjsmin
            q = rjsmin.jsmin(q, keep_bang_comments=True)
        except Exception:
            pass
        (out / "qrcode.js").write_text("/* qrcode-generator 1.4.4 · (c) Kazuhiko Arase · MIT */\n" + q, "utf-8")

    ver = hashlib.md5((js_min + css_min).encode("utf-8")).hexdigest()[:8]
    (out / "index.html").write_text((src / "index.html").read_text("utf-8").replace("__V__", ver), "utf-8")
    brand = ROOT / "assets/img/brand"
    for f in ("logo.webp", "icon-32.png", "icon-180.png", "icon-512.png"):
        shutil.copy(brand / f, out / f)
    shutil.copy(DATA / "vn-units.json", out / "vn-units.json")
    shutil.copy(DATA / "vn-units-old.json", out / "vn-units-old.json")  # địa chỉ cũ 63 tỉnh + xã mới tương ứng (scripts/vn-units-old.py)
    shutil.copy(DATA / "jt-mau.xlsx", out / "jt-mau.xlsx")  # 📤 mẫu J&T "Nhập đơn hàng loạt" (scripts/jt-mau.py), nút File J&T ở tab Đơn hàng
    def combo_parts(p):  # 📦 Kho (06/11/2026): combo gồm những sản phẩm nào → máy chủ tự trừ kho từng sản phẩm (api/src/kho.js khoResolve)
        out = []
        for it in p.get("items") or []:
            q = _BY_SLUG.get(it.get("product"))
            if q and not q.get("combo"):
                out.append([q["name"] + (" (" + it["variant"] + ")" if it.get("variant") else ""), max(1, num(it.get("qty")) or 1)])
        return out
    products = [dict({"name": p["name"], "slug": p["slug"], "price": p.get("base_price"), "unit": p.get("unit", ""),
                 "variants": [{"name": v["name"], "price": v["price"]} for v in p.get("base_variants", [])]}, **({"parts": combo_parts(p)} if p.get("combo") and combo_parts(p) else {})) for p in PRODUCTS]
    cfg = {"endpoint": (SITE.get("api_endpoint") or SITE.get("order_endpoint", "")), "shipping_fee": SITE.get("shipping_fee", 0),
           "free_ship_threshold": SITE.get("free_ship_threshold", 0), "products": products,
           "zalo_group": SITE.get("zalo_group", ""), "gifts": crm_gifts(),
           "web_gift": (WEB_OFFER.get("gift_title", "") + (" (trị giá " + WEB_OFFER["gift_value"] + ")" if WEB_OFFER.get("gift_value") else "")) if WEB_OFFER.get("gift_enabled") else ""}
    cfg.update(B.get("cfg") or {})
    (out / "crm-data.js").write_text("window.CRM_CONFIG=" + json.dumps(cfg, ensure_ascii=False) + ";\n" +
                                     ("window.CRM_BRAND=" + json.dumps({"key": B["key"], "name": B["name"], "off": B["off"]}, ensure_ascii=False) + ";\n" if B["key"] != "tdl" else ""), "utf-8")
    if not nested:
        crm_shell_files(out)
    build_guide(out / "huong-dan")
    if nested:  # không cài riêng được từ thư mục con: biểu tượng ngoài màn hình luôn là ứng dụng của tên miền
        ix = out / "index.html"
        ix.write_text(ix.read_text("utf-8").replace('<link rel="manifest" href="/manifest.webmanifest">\n', ""), "utf-8")
    if B["key"] != "tdl":  # bản công ty khác: thay chữ thương hiệu, màu, logo trên toàn bộ bản build (mã nguồn giữ nguyên)
        brandlib.apply_tree(out, B)
        if B.get("css"):
            (out / "app.css").write_text((out / "app.css").read_text("utf-8") + B["css"], "utf-8")
        if B.get("theme"):
            for f in [out / "index.html"] + list(out.glob("*.webmanifest")):
                f.write_text(f.read_text("utf-8").replace("#1f5f3a", B["theme"]).replace("#24805B", B["theme"]), "utf-8")
        bd = ROOT / "brands" / B["key"]
        miss = [f for f in ("logo.webp", "icon-32.png", "icon-180.png", "icon-512.png") if not (bd / f).exists()]
        for f in ("logo.webp", "icon-32.png", "icon-180.png", "icon-512.png"):
            if f not in miss:
                shutil.copy(bd / f, out / f)
        if miss:
            print("⚠️  " + B["name"] + ": chưa có " + ", ".join(miss) + " trong brands/" + B["key"] + "/ → tạm dùng logo Thực Dưỡng Lành")
    print(f"Đã tạo CRM vào {out}")


def crm_shell_files(out):
    """Tệp chỉ có ở gốc tên miền: manifest (tên + biểu tượng ngoài màn hình), robots.txt, _headers."""
    (out / "manifest.webmanifest").write_text(json.dumps({
        "name": "CRM Thực Dưỡng Lành", "short_name": "CRM TDL", "start_url": "/", "display": "standalone",
        "background_color": "#f5f4ef", "theme_color": "#24805B",
        "icons": [{"src": "/icon-180.png", "sizes": "180x180", "type": "image/png"}, {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"}]}, ensure_ascii=False), "utf-8")
    # quantri. / mkt. / kho. / ketoan.thucduonglanh.vn dùng chung CRM (10/11/2026); app.js đổi sang manifest theo tên miền để biểu tượng ngoài màn hình mang tên vai trò
    for key, nm, sn in (("quantri", "Quản trị Thực Dưỡng Lành", "Quản trị TDL"), ("mkt", "Marketing Thực Dưỡng Lành", "Marketing TDL"),
                        ("kho", "Kho Thực Dưỡng Lành", "Kho TDL"), ("ketoan", "Kế toán Thực Dưỡng Lành", "Kế toán TDL"),
                        ("kinhdoanh", "Kinh doanh Thực Dưỡng Lành", "Kinh doanh TDL"), ("hr", "Nhân sự Thực Dưỡng Lành", "Nhân sự TDL")):
        (out / f"manifest-{key}.webmanifest").write_text(json.dumps({
            "name": nm, "short_name": sn, "start_url": "/", "display": "standalone",
            "background_color": "#f5f4ef", "theme_color": "#24805B",
            "icons": [{"src": "/icon-180.png", "sizes": "180x180", "type": "image/png"}, {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"}]}, ensure_ascii=False), "utf-8")
    (out / "robots.txt").write_text("User-agent: *\nDisallow: /\n", "utf-8")
    (out / "_headers").write_text(
        "/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n"
        "  Content-Security-Policy: default-src 'self'; connect-src 'self' https://api.thucduonglanh.vn https://api-demo.thucduonglanh.vn https://script.google.com https://script.googleusercontent.com; img-src 'self' data: https://thucduonglanh.vn https://api.thucduonglanh.vn https://*.fbcdn.net https://i.ytimg.com; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\n"
        "/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n/crm-data.js\n  Cache-Control: no-cache\n"
        "/qrcode.js\n  Cache-Control: public, max-age=86400\n"
        "/app.js\n  Cache-Control: public, max-age=31536000, immutable\n/app.css\n  Cache-Control: public, max-age=31536000, immutable\n", "utf-8")


def _slug_vi(value, separator="-"):
    """Tiêu đề tiếng Việt -> id không dấu, dùng làm neo #... trong trang hướng dẫn."""
    import unicodedata
    s = unicodedata.normalize("NFD", value.replace("Đ", "D").replace("đ", "d"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", separator, s).strip(separator)


SEARCH_HERO = """<div class="g-hero">
<label class="g-hero-label" for="g-hero-q">🔍 Bạn cần làm gì? Gõ vài chữ để tìm</label>
<div class="g-hero-box"><input id="g-hero-q" type="search" data-find-input placeholder="Ví dụ: lên đơn, hoàn hàng, nối Telegram…" autocomplete="off" enterkeyhint="search"></div>
<p class="g-hero-hint">Gõ không dấu cũng được. Hay tìm:</p>
<div class="g-chips" data-chips></div>
</div>"""


# 📚 Nhóm hướng dẫn (anh Sơn 14/11/2026: menu cũ 20 mục 1 hàng quá dài): thanh menu chỉ hiện nhóm, trang con nằm ở dòng dưới.
# Mỗi trang guide/*.md ghi `group:` (khoá dưới đây) và `short:` (1 dòng ngắn cho ô ở trang Bắt đầu). Trang không ghi group → "Mọi người".
GUIDE_GROUPS = [
    ("bat-dau", "🏠", "Bắt đầu", "Đọc trước"),
    ("chung", "👋", "Mọi người", "Ai cũng đọc: văn hoá, thông báo, việc tuần, dùng AI"),
    ("ban-hang", "📞", "Bán hàng", "Sale, chăm sóc khách"),
    ("quan-ly", "🧭", "Quản lý", "Quản lý nhóm bán hàng"),
    ("kho-ke-toan", "📦", "Kho & Kế toán", "Người lo kho, kế toán"),
    ("marketing", "📣", "Marketing & Web", "Marketing, sàn, fanpage, Zalo, sửa website"),
]


def _guide_grp(meta):
    g = str(meta.get("group") or "chung")
    return g if g in {k for k, *_ in GUIDE_GROUPS} else "chung"


def _guide_roles_attr(meta):
    """Trang hướng dẫn chỉ dành cho vai trò nào: front matter `roles: [sale, ql, …]` -> data-roles (guide.js ẩn tab / mục / kết quả tìm với người không thuộc vai trò; bỏ trống = mọi người).
    Mã: sale = Sale & CSKH, ql = Quản lý, qt = Quản trị (thấy hết), mkt = Marketing, kho = quyền Kho hoặc phụ trách kho, kt = Kế toán, web = được sửa website, zb = trợ lý Zalo."""
    r = meta.get("roles")
    if not r:
        return ""
    r = [r] if isinstance(r, str) else r
    return ' data-roles="' + html.escape(" ".join(str(x) for x in r)) + '"'


def build_guide(out):
    """Hướng dẫn nội bộ cho nhân sự: guide/*.md (sửa được ở trang quản trị) -> crm.thucduonglanh.vn/huong-dan/."""
    src = ROOT / "guide"
    if not src.exists():
        return
    from PIL import Image
    out.mkdir(parents=True)
    if (src / "img").exists():
        shutil.copytree(src / "img", out / "img")
    shutil.copy(src / "guide.css", out / "guide.css")
    shutil.copy(src / "guide.js", out / "guide.js")
    ver = hashlib.md5((src / "guide.css").read_bytes() + (src / "guide.js").read_bytes()).hexdigest()[:8]
    pages, index, ai_doc = [], [], []
    # 🖼 hướng dẫn từng bước bằng hình (guide/steps.py + steps.yml): trong .md gọi bằng 1 dòng riêng [[steps:ten-viec]]
    sys.path.insert(0, str(src))
    import steps as _steps
    steps_data = yaml.safe_load((src / "steps.yml").read_text("utf-8")) if (src / "steps.yml").exists() else {}

    def expand_steps(h, text_only):
        def rep(m):
            if m.group(1) not in steps_data:
                print(f"⚠️  guide: không có [[steps:{m.group(1)}]] trong guide/steps.yml")
                return ""
            return _steps.render(m.group(1), steps_data[m.group(1)], text_only)
        return re.sub(r"<p>\[\[steps:([a-z0-9-]+)\]\]</p>", rep, h)
    # từ khoá thêm cho từng mục (cách nhân sự hay gõ khi gặp vấn đề): guide/tu-khoa.yml  "trang#mục": "từ, từ, …"
    kw = {}
    if (src / "tu-khoa.yml").exists():
        kw = {str(k): ", ".join(v) if isinstance(v, list) else str(v or "") for k, v in (yaml.safe_load((src / "tu-khoa.yml").read_text("utf-8")) or {}).items()}

    def plain(h):  # HTML -> chữ thường để tìm kiếm
        h = re.sub(r"<figcaption>.*?</figcaption>", " ", h, flags=re.S)
        h = re.sub(r"</(p|li|tr|h\d|blockquote|figure|div)>|<br\s*/?>|</t[dh]>", " · ", h)
        return re.sub(r"(\s*·\s*)+", " · ", re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", h)))).strip(" ·")

    def ai_text(h, slug):  # HTML -> chữ có xuống dòng cho trợ lý AI đọc; mỗi mục / câu hỏi đáp kèm mã [[trang#mục]] để AI trả link
        h = re.sub(r"<table>.*?</table>", lambda m: re.sub(r">\s+<", "><", m.group(0)), h, flags=re.S)
        h = re.sub(r"<figure>.*?<figcaption>(.*?)</figcaption></figure>", r"\n[Ảnh: \1]\n", h, flags=re.S)
        h = re.sub(r'<h([23]) id="([^"]+)">(.*?)</h\1>', lambda m: "\n\n" + "#" * (int(m.group(1)) + 1) + " " + plain(m.group(3)) + f" [[{slug}#{m.group(2)}]]\n", h, flags=re.S)
        h = re.sub(r'<p id="(h-[^"]+)" class="g-q"><strong>(.*?)</strong>', lambda m: f"\n\n**{plain(m.group(2))}** [[{slug}#{m.group(1)}]]", h, flags=re.S)
        h = re.sub(r'<a href="/huong-dan/([a-z0-9-]*)/?(?:#([^"]*))?"[^>]*>(.*?)</a>', lambda m: f"{m.group(3)} [[{m.group(1) or 'index'}#{m.group(2) or ''}]]", h, flags=re.S)
        h = re.sub(r"</?(strong|b)>", "**", h)
        h = re.sub(r"<li>", "\n- ", h)
        h = re.sub(r"<tr>", "\n", h)
        h = re.sub(r"</t[dh]>(?!</tr>)", " | ", h)
        h = re.sub(r"</p>|<br\s*/?>|</blockquote>|</ul>|</ol>", "\n", h)
        h = html.unescape(re.sub(r"<[^>]+>", "", h))
        h = "\n".join(l.strip() for l in h.split("\n"))
        return re.sub(r"\n{3,}", "\n\n", h).strip()
    for f in src.glob("*.md"):
        meta, body = read_front(f)
        slug = "" if f.stem == "index" else f.stem
        pages.append({"slug": slug, "meta": meta, "body": body, "order": meta.get("order", 50)})
    pages.sort(key=lambda p: p["order"])

    def figure(m):
        alt, url = html.unescape(m.group(1)), m.group(2)
        size = ""
        p = src / "img" / url.rsplit("/", 1)[-1]
        if url.startswith("/huong-dan/img/") and p.exists():
            with Image.open(p) as im:
                size = f' width="{im.width}" height="{im.height}"'
        return (f'<figure><img src="{html.escape(url)}" alt="{html.escape(alt)}"{size} loading="lazy">'
                f'<figcaption>{html.escape(alt)}</figcaption></figure>')

    for pg in pages:
        conv = _md.Markdown(extensions=["extra", "sane_lists", "toc"], extension_configs={"toc": {"slugify": _slug_vi, "toc_depth": "2"}})
        # trang quản trị có thể lưu danh sách con thụt 2–3 dấu cách; Markdown cần 4
        body = conv.convert(re.sub(r"^ {2,3}(?=(?:[-*+]|\d+\.) )", "    ", pg["body"], flags=re.M))
        body = re.sub(r'<p><img alt="([^"]*)" src="([^"]+)"\s*/?></p>', figure, body)
        body = body.replace("<table>", '<div class="tbl"><table>').replace("</table>", "</table></div>")
        body = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', body)
        toc = "".join(f'<li><a href="#{t["id"]}">{t["name"]}</a></li>' for t in conv.toc_tokens)
        meta, here = pg["meta"], pg["slug"]
        # đoạn mở đầu bằng chữ đậm ("**Không nhận được mã?** …", "**Khi hàng về:** …") = 1 câu hỏi đáp: gắn id để tìm kiếm nhảy thẳng tới
        used = set(re.findall(r' id="([^"]+)"', body))

        def qid(m):
            q = plain(m.group(1)).strip()
            if len(q.strip(" ?:.")) < 6 or len(q) > 90:
                return m.group(0)
            base = "h-" + _slug_vi(q)[:56].strip("-")
            i, aid = 2, base
            while aid in used:
                aid, i = f"{base}-{i}", i + 1
            used.add(aid)
            return f'<p id="{aid}" class="g-q"><strong>{m.group(1)}</strong>'
        body = re.sub(r"<p><strong>(.*?)</strong>", qid, body)
        body_page, body = expand_steps(body, False), expand_steps(body, True)  # trang: có hình; tìm kiếm / trợ lý AI: chỉ chữ các bước
        body = body.replace("<p>[[nhom]]</p>", "")  # ô nhóm ở trang Bắt đầu chỉ là đường link, không đưa vào tìm kiếm
        if not meta.get("hidden"):
            ai_doc.append(f"## Trang \"{meta.get('nav', '')}\": {meta.get('title', '')} [[{here or 'index'}#]]\n"
                          + (str(meta.get("description", "")) + "\n" if meta.get("description") else "") + ai_text(body, here or "index"))
        if not meta.get("hidden"):  # mục lục tìm kiếm: mỗi tiêu đề ## / ### và mỗi câu hỏi đáp chữ đậm là 1 kết quả
            url = f'/huong-dan/{here + "/" if here else ""}'
            nav = meta.get("nav", meta.get("title", ""))
            parts = re.split(r'<h([23]) id="([^"]+)">(.*?)</h\1>', body, flags=re.S)
            intro = plain(parts[0])
            index.append({"p": nav, "u": url, "a": "", "h": meta.get("title", ""), "l": 1,
                          "k": kw.pop((here or "index") + "#", ""),
                          "x": (str(meta.get("description", "")) + " · " + intro).strip(" ·")})
            parent = ""
            for i in range(1, len(parts), 4):
                lv, aid, head, sec = parts[i], parts[i + 1], plain(parts[i + 2]), parts[i + 3]
                if lv == "2":
                    parent = head
                index.append({"p": nav, "u": url, "a": aid, "h": head, "l": int(lv),
                              "s": parent if lv == "3" else "", "k": kw.pop((here or "index") + "#" + aid, ""), "x": plain(sec)})
                qs = list(re.finditer(r'<p id="(h-[^"]+)" class="g-q"><strong>(.*?)</strong>', sec))
                for j, m in enumerate(qs):
                    blk = sec[m.end():qs[j + 1].start() if j + 1 < len(qs) else len(sec)]
                    index.append({"p": nav, "u": url, "a": m.group(1), "h": plain(m.group(2)).rstrip(":"), "l": 4,
                                  "s": head, "k": "", "x": plain(blk)[:600]})
        vis = [p for p in pages if not p["meta"].get("hidden")]
        here_g = _guide_grp(meta)

        def href(p):
            return f'/huong-dan/{p["slug"] + "/" if p["slug"] else ""}'
        tabs = ""
        for gk, gi, gl, _ in GUIDE_GROUPS:
            gp = [p for p in vis if _guide_grp(p["meta"]) == gk]
            if not gp:
                continue
            on = gk == here_g
            tabs += (f'<a href="{href(gp[0])}" data-grp="{gk}"{" class=on aria-current=page" if on else ""}>'
                     f'<span aria-hidden="true">{gi}</span> {html.escape(gl)}</a>')
        sub = ""
        gp = [p for p in vis if _guide_grp(p["meta"]) == here_g]
        if len(gp) > 1 and here:
            gl = next(x[2] for x in GUIDE_GROUPS if x[0] == here_g)
            sub = (f'<nav class="g-sub g-in" aria-label="Các trang trong phần {html.escape(gl)}"><span class="g-sub-l">Trong phần {html.escape(gl)}:</span>'
                   + "".join(f'<a href="{href(p)}" data-pg="{p["slug"]}"{" class=on aria-current=page" if p["slug"] == here else ""}>'
                             f'{html.escape(p["meta"].get("nav", p["meta"].get("title", "")))}</a>' for p in gp) + '</nav>')
        roles_json = html.escape(json.dumps({p["slug"]: ([p["meta"]["roles"]] if isinstance(p["meta"].get("roles"), str) else p["meta"].get("roles") or []) for p in pages}, ensure_ascii=False))
        grp_json = html.escape(json.dumps({p["slug"]: _guide_grp(p["meta"]) for p in vis}, ensure_ascii=False))
        if not here:  # trang Bắt đầu: [[nhom]] → mỗi nhóm 1 ô, trong ô là các trang (bấm vào là mở)
            cards = ""
            for gk, gi, gl, who in GUIDE_GROUPS:
                gp = [p for p in vis if _guide_grp(p["meta"]) == gk]
                if gk == "bat-dau" or not gp:
                    continue
                cards += (f'<section class="g-card" data-grp="{gk}"><h3><span aria-hidden="true">{gi}</span> {html.escape(gl)}</h3><p class="g-card-who">{html.escape(who)}</p><ul>'
                          + "".join(f'<li data-pg="{p["slug"]}"><a href="{href(p)}"><b>{html.escape(p["meta"].get("nav", ""))}</b>'
                                    f'<span>{html.escape(str(p["meta"].get("short") or ""))}</span></a></li>' for p in gp) + '</ul></section>')
            body_page = body_page.replace("<p>[[nhom]]</p>", f'<div class="g-cards">{cards}</div>')
        upd = meta.get("updated")
        upd = upd.strftime("%d/%m/%Y") if hasattr(upd, "strftime") else (str(upd) if upd else "")
        title = html.escape(meta.get("title", "Hướng dẫn"))
        page = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#24805B">
<title>{title} – Thực Dưỡng Lành</title>
<link rel="icon" href="/icon-32.png" sizes="32x32">
<link rel="stylesheet" href="/huong-dan/guide.css?v={ver}">
</head>
<body{' class="g-home"' if not here else ""}{_guide_roles_attr(meta)} data-api="{html.escape(SITE.get('api_endpoint') or '')}" data-pg="{here}" data-roles-map="{roles_json}" data-grp-map="{grp_json}">
<header class="g-top"><div class="g-in">
<a class="g-brand" href="/huong-dan/"><img src="/icon-180.png" alt="" width="32" height="32"><span>Hướng dẫn nội bộ</span></a>
<button type="button" class="g-find" data-find aria-label="Tìm trong hướng dẫn"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M16.5 16.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span>Tìm</span><kbd>/</kbd></button>
<a class="g-crm" href="/">Mở CRM →</a>
</div>
<nav class="g-tabs g-in" aria-label="Các phần hướng dẫn">{tabs}</nav>
</header>
{sub}
<div class="g-wrap g-in">
<aside class="g-toc"><details open><summary>Trong trang này</summary><ol>{toc}</ol></details></aside>
<main>
<h1>{title}</h1>
{f'<p class="g-lead">{html.escape(meta["description"])}</p>' if meta.get("description") else ""}
{SEARCH_HERO if not here else ""}
{body_page}
<footer class="g-foot">{f"Cập nhật {upd} · " if upd else ""}Tài liệu nội bộ Thực Dưỡng Lành, không chia sẻ ra ngoài.</footer>
</main>
</div>
<script src="/huong-dan/guide.js?v={ver}" defer></script>
</body>
</html>
"""
        d = out / here if here else out
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(page, "utf-8")
    for k in kw:
        print(f"⚠️  guide/tu-khoa.yml: không thấy mục {k} (tiêu đề đã đổi?)")
    (out / "ai.txt").write_text("\n\n".join(ai_doc), "utf-8")  # trợ lý An Lành (api/src/guideask.js) đọc file này
    (out / "search.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), "utf-8")


if __name__ == "__main__":
    main()
