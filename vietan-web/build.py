#!/usr/bin/env python3
"""Website vietanbio.vn (Việt An – men vi sinh, enzyme cho chăn nuôi, thủy sản, trồng trọt). 19/12/2026.

Site tĩnh, không thư viện ngoài: python3 vietan-web/build.py → vietan-web/dist/.
Quy cách, bậc chiết khấu đọc từ brands/vietan.json (CRM Việt An). Giá bán, quy cách, bậc chiết khấu dùng chung với CRM, chỉ sửa ở một chỗ (anh Sơn chốt 26/12/2026). Giá niêm yết gạch ngang (28/12/2026): list_price trong data/products.json, chỉ để hiển thị trên web. Sản phẩm không bật show_price trong data/products.json thì ghi "Liên hệ báo giá".
Thông tin thêm từng sản phẩm: data/products.json. Nhóm khách: data/segments.json. Hotline, Zalo, công ty: data/site.json.
Form báo giá gửi về api.vietanbio.vn (type 'contact') → khách tiềm năng trong CRM Việt An.
Học từ 10 web mẫu (Pivot Bio, Indigo Ag, Novonesis, dsm-firmenich, Purina, ARBICO, INVE, Vemedim, Dobio, Fugreen).
"""
import html, json, shutil
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "dist"
LE_HOI = HERE.parent / "assets" / "js" / "le-hoi.js"
J = lambda p: json.loads(p.read_text("utf-8"))
SITE = J(HERE / "data" / "site.json")
INFO = J(HERE / "data" / "products.json")
SEGS = J(HERE / "data" / "segments.json")["list"]
BRAND = J(ROOT / "brands" / "vietan.json")
CFG = BRAND.get("cfg", {})
TIERS = (CFG.get("qty_discount") or {}).get("tiers", [])  # cùng bảng với form lên đơn CRM
DOMAIN = "https://" + SITE["domain"]
e = lambda s: html.escape(str(s or ""), quote=True)
vnd = lambda n: "{:,.0f}".format(n).replace(",", ".") + "đ"
SEGN = {s["key"]: s["name"] for s in SEGS}
GROUPS = {g["key"]: g["name"] for g in INFO["groups"]}

PRODUCTS = []
for p in CFG.get("products", []):
    x = dict(p); x.update(INFO["items"].get(p["slug"], {}))
    x.setdefault("seg", []); x.setdefault("group", "other")
    PRODUCTS.append(x)
PRODUCTS.sort(key=lambda p: (p.get("top", 99), list(GROUPS).index(p["group"]) if p["group"] in GROUPS else 9))

ICON = {
    "pig": '<svg viewBox="0 0 32 32" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 17c0-5 4.5-8 10-8s10 3 10 8-4.5 7-10 7c-1.5 0-3-.2-4.3-.6L10 26H8l.5-4C7 20.6 6 19 6 17z"/><path d="M26 15h2v4h-2"/><circle cx="20" cy="15" r="1"/><path d="M11 10l-1-4 4 3"/></svg>',
    "shrimp": '<svg viewBox="0 0 32 32" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9c8-3 18 1 18 9 0 5-4 8-9 8-3 0-5-1-6-3"/><path d="M11 23l-4 3 1-5"/><path d="M14 12c0 4 2 7 6 8M18 10c0 3 1 6 4 7"/><path d="M8 9L4 6M8 9L3 10"/></svg>',
    "leaf": '<svg viewBox="0 0 32 32" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 25C7 13 14 6 26 6c0 12-7 19-19 19z"/><path d="M7 25L19 13"/><path d="M5 27h22"/></svg>',
    "factory": '<svg viewBox="0 0 32 32" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 27V14l7 4v-4l7 4v-4l7 4V6h3v21z"/><path d="M9 22h2M15 22h2M21 22h2"/></svg>',
}


def price_from(p):
    """Giá bán trên web = giá CRM (brands/vietan.json price). Không bật show_price thì 0 = 'Liên hệ báo giá'."""
    return p.get("price") or 0 if SITE.get("show_prices") and p.get("show_price") else 0


def list_line(p, label):
    """Giá niêm yết gạch ngang, chỉ hiện khi list_price cao hơn giá bán đang hiện. Có chữ đi kèm để người dùng máy đọc màn hình cũng hiểu."""
    lp, pf = p.get("list_price") or 0, price_from(p)
    return f'<div class="was">{label} <s>{vnd(lp)}</s></div>' if pf and lp > pf else ""


def head(title, desc, path, extra=""):
    url = DOMAIN + path
    return f"""<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{DOMAIN}/assets/icon-512.png"><meta property="og:locale" content="vi_VN">
<meta name="theme-color" content="#2e7488"><link rel="icon" href="/assets/icon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="stylesheet" href="/assets/style.css?v={VER}">{extra}</head><body>"""


def header(on=""):
    items = [(f"/{s['key']}/", s["name"]) for s in SEGS] + [("/san-pham/", "Sản phẩm")]
    nav = "".join(f'<a href="{h}"{" class=on" if h == on else ""}>{e(n)}</a>' for h, n in items)
    return f"""<header class="hd"><div class="wrap"><a class="logo" href="/" aria-label="Việt An – trang chủ"><img src="/assets/logo.webp" alt="Việt An" width="102" height="40"></a>
<button class="menu-btn" aria-expanded="false" aria-controls="nav">Menu</button><nav class="nav" id="nav">{nav}</nav><a class="btn" href="#bao-gia">Nhận báo giá</a></div></header><main>"""


def contact_links(cls="btn o"):
    out = []
    if SITE.get("zalo"): out.append(f'<a class="{cls}" href="https://zalo.me/{e(SITE["zalo"])}">Nhắn Zalo</a>')
    if SITE.get("hotline"): out.append(f'<a class="{cls}" href="tel:{e(SITE["hotline"].replace(" ", ""))}">Gọi {e(SITE["hotline"])}</a>')
    return "".join(out)


def form_block(kind="Nhận báo giá", title="Nhận báo giá và tư vấn liều dùng", sub="Để lại số điện thoại, kỹ thuật Việt An gọi lại tính liều theo trại, ao của anh chị và gửi báo giá kèm phiếu kiểm nghiệm.", who=""):
    opts = "".join(f'<option{" selected" if s["name"] == who else ""}>{e(s["name"])}</option>' for s in SEGS)
    dl = "".join(f'<option value="{e(p["name"])}">' for p in PRODUCTS)
    return f"""<section class="sec cta" id="bao-gia"><div class="wrap two"><div><h2>{e(title)}</h2><p class="lead">{e(sub)}</p>
<ul class="ticks"><li>Không cần mua nhiều: chia lẻ từ 1 kg</li><li>Giá sỉ theo tổng số kg mỗi đơn, giảm tới {TIERS[-1][1] if TIERS else 0}%</li><li>Phiếu kiểm nghiệm (COA) theo từng lô hàng</li></ul>
<div class="btns">{contact_links("btn w")}</div></div>
<form class="form va-form" data-kind="{e(kind)}" novalidate><div class="f"><label for="f-name">Tên anh chị</label><input id="f-name" name="name" autocomplete="name" required></div>
<div class="f"><label for="f-phone">Số điện thoại / Zalo</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required></div>
<div class="f"><label for="f-who">Anh chị là</label><select id="f-who" name="who">{opts}</select></div>
<div class="f"><label for="f-product">Sản phẩm quan tâm (không bắt buộc)</label><input id="f-product" name="product" list="dl-prod" placeholder="Ví dụ: Bacillus subtilis"><datalist id="dl-prod">{dl}</datalist></div>
<div class="f"><label for="f-qty">Số lượng dự kiến (không bắt buộc)</label><input id="f-qty" name="qty" placeholder="Ví dụ: 10 kg / tháng"></div>
<div class="f"><label for="f-msg">Ao, trại của anh chị (không bắt buộc)</label><textarea id="f-msg" name="message" rows="2" placeholder="Ví dụ: 2 ao tôm thẻ 3.000 m², hoặc 500 heo thịt"></textarea></div>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn" type="submit" style="width:100%">Gửi yêu cầu</button><div class="err" role="alert"></div>
<p class="note">Thông tin chỉ dùng để Việt An gọi lại tư vấn, báo giá. Xem <a href="/chinh-sach-bao-mat/">chính sách bảo mật</a>.</p>
<div class="ok">Việt An đã nhận yêu cầu. Kỹ thuật sẽ gọi lại cho anh chị trong giờ làm việc.</div></form></div></section>"""


def footer():
    info = [x for x in [SITE.get("company"), ("Mã số doanh nghiệp: " + SITE["tax_id"]) if SITE.get("tax_id") else "", SITE.get("address"), ("Điện thoại: " + SITE["hotline"]) if SITE.get("hotline") else "", SITE.get("email")] if x]
    soc = "".join(f'<li><a href="{e(u)}" rel="noopener">{n}</a></li>' for n, u in [("Facebook", SITE.get("facebook")), ("TikTok", SITE.get("tiktok"))] if u)
    mbar = contact_links("btn o") + '<a class="btn" href="#bao-gia">Báo giá</a>'
    return f"""</main><footer class="ft"><div class="wrap"><div class="cols"><div><img src="/assets/logo.webp" alt="Việt An" width="102" height="40" style="background:#fff;border-radius:8px;padding:4px 8px;margin-bottom:12px"><p>{e(SITE['tagline'])}.</p>{''.join(f'<div>{e(x)}</div>' for x in info)}</div>
<div><h4>Giải pháp</h4><ul>{''.join(f'<li><a href="/{s["key"]}/">{e(s["name"])}</a></li>' for s in SEGS)}<li><a href="/san-pham/">Tất cả sản phẩm</a></li></ul></div>
<div><h4>Theo dõi Việt An</h4><ul>{soc}<li><a href="/chinh-sach-bao-mat/">Chính sách bảo mật</a></li></ul><p class="sm" style="margin-top:14px">Sắp tới: dòng sản phẩm cho thú cưng (Pet Lành).</p></div></div>
<div class="disc">Sản phẩm là nguyên liệu vi sinh và enzyme, không phải thuốc thú y, không thay thuốc khi vật nuôi, cây trồng đang bệnh. Liều trên web là liều tham khảo của nhà sản xuất; hiệu quả phụ thuộc điều kiện nuôi trồng. © {date.today().year} Việt An.</div></div></footer>
<div class="mbar">{mbar}</div>
<script>window.VA={json.dumps({"api": SITE["api"], "tiers": TIERS, "zalo": SITE.get("zalo", "")})}</script><script src="/assets/main.js?v={VER}" defer></script><script src="/assets/le-hoi.js?v={VER}" data-z="15" data-off="^/chinh-sach" defer></script></body></html>"""


def card(p):
    price = f'<div>{list_line(p, "Niêm yết")}<div class="price">{vnd(price_from(p))}<small>/{e(p.get("unit", "kg"))}</small></div></div>' if price_from(p) else '<div class="price" style="font-size:15px">Liên hệ báo giá</div>'
    spec = f'<span class="spec">{e(p["spec"])}</span>' if p.get("spec") else ""
    return f"""<article class="card" data-seg="{' '.join(p['seg'])}"><span class="tag">{e(GROUPS.get(p['group'], ''))}</span><h3><a href="/san-pham/{p['slug']}/">{e(p['name'])}</a></h3>{spec}<p>{e(p.get('short', ''))}</p>
<div class="row2">{price}<a class="btn o" style="padding:9px 14px;font-size:14px" href="/san-pham/{p['slug']}/">Xem chi tiết</a></div></article>"""


def product_grid(filter_seg=None, show_chips=True):
    ps = [p for p in PRODUCTS if not filter_seg or filter_seg in p["seg"]]
    chips = ('<div class="chips"><button class="chip on" data-f="all">Tất cả</button>' + "".join(f'<button class="chip" data-f="{s["key"]}">{e(s["name"])}</button>' for s in SEGS[:3]) + "</div>") if show_chips else ""
    return chips + '<div class="grid">' + "".join(card(p) for p in ps) + "</div>"


def tiers_block():
    if not TIERS: return ""
    mx = max(t[1] for t in TIERS) or 1
    bars = '<div class="tier"><div class="bar" style="height:4%"></div><b>0%</b><span>1–' + str(TIERS[0][0] - 1) + " kg</span></div>"
    bars += "".join(f'<div class="tier"><div class="bar" style="height:{max(6, t[1] / mx * 100):.0f}%"></div><b>{t[1]}%</b><span>từ {t[0]} kg</span></div>' for t in TIERS)
    opts = "".join(f'<option value="{price_from(p)}">{e(p["name"])} — {vnd(price_from(p))}/{e(p.get("unit", "kg"))}</option>' for p in PRODUCTS if p.get("unit", "kg") == "kg" and price_from(p))
    calc = f'<div class="calc"><label for="c-p">Tính nhanh giá đơn hàng</label><div class="in"><select id="c-p">{opts}</select><input id="c-kg" type="number" inputmode="decimal" min="1" placeholder="Số kg" value="25"></div><div class="out"></div></div>' if SITE.get("show_prices") else ""
    return f"""<section class="sec alt" id="chiet-khau"><div class="wrap two"><div><h2>Mua càng nhiều, giá càng tốt</h2><p class="lead">Giảm giá tính theo <b>tổng số kg trong 1 đơn</b>, cộng gộp mọi sản phẩm. Hộ nuôi nhỏ mua lẻ 1 kg; trang trại, đại lý, nhà máy được giá sỉ ngay trên web.</p>
<div class="tiers" role="img" aria-label="Bậc giảm giá theo số kg">{bars}</div><p class="mut sm">Nguồn: bảng chiết khấu đang áp dụng của Việt An.</p></div><div>{calc}</div></div></section>"""


COA = [(p["name"].split(" (")[0], p["coa"].split(": ", 1)[1].split(" (")[0]) for p in PRODUCTS if p.get("coa")]


def coa_block():
    if not COA: return ""
    cells = "".join(f'<div><b>{e(v)}</b><span>{e(n)}</span></div>' for n, v in COA)
    return f"""<section class="sec"><div class="wrap"><h2>Số liệu kiểm nghiệm thật, không phải lời quảng cáo</h2><p class="lead">Phiếu kiểm nghiệm (COA) của nhà sản xuất, lô 05/2026, hạn dùng 05/2028. Kim loại nặng và Salmonella đạt. Anh chị cần bản đầy đủ, Việt An gửi kèm báo giá.</p>
<div class="coa">{cells}</div></div></section>"""


def write(path, s):
    f = OUT / path.strip("/") / "index.html" if not path.endswith(".html") else OUT / path.strip("/")
    f.parent.mkdir(parents=True, exist_ok=True); f.write_text(s, "utf-8")


FAQ = [
    ("Men vi sinh của Việt An có phải thuốc thú y không?", "Không. Đây là nguyên liệu vi sinh và enzyme dùng trộn thức ăn, xử lý nước ao, ủ phân và pha tưới. Khi vật nuôi hoặc cây đang bệnh, anh chị vẫn cần thuốc đặc trị theo hướng dẫn của bác sĩ thú y, kỹ sư nông nghiệp."),
    ("Mua ít có được không?", "Được. Việt An chia lẻ từ 1 kg cho hộ nuôi nhỏ." + (f" Đơn từ {TIERS[0][0]} kg trở lên được giảm giá." if TIERS else "")),
    ("Giảm giá theo số lượng tính thế nào?", "Tính theo tổng số kg trong 1 đơn, cộng gộp tất cả sản phẩm. " + ", ".join(f"từ {t[0]} kg giảm {t[1]}%" for t in TIERS).capitalize() + (f". Ví dụ 10 kg Bacillus và {TIERS[0][0] - 10} kg Saccharomyces là {TIERS[0][0]} kg, được giảm {TIERS[0][1]}%." if TIERS else "")),
    ("Có giấy kiểm nghiệm không?", "Có. Mỗi lô có phiếu kiểm nghiệm (COA) của nhà sản xuất ghi mật độ vi sinh, kim loại nặng, Salmonella. Việt An gửi bản đầy đủ khi báo giá hoặc giao hàng."),
    ("Liều trên web có dùng ngay được không?", "Đó là liều tham khảo của nhà sản xuất. Ao, trại mỗi nơi một khác, nên kỹ thuật Việt An sẽ tính lại liều theo diện tích, độ sâu nước hoặc lượng thức ăn của anh chị trước khi dùng."),
]


def faq_block():
    qa = "".join(f'<details class="qa"><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in FAQ)
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}
    return f'<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Câu hỏi thường gặp</h2>{qa}</div></section><script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'


def page_home():
    segs = "".join(f'<a class="seg" href="/{s["key"]}/"><div class="ic">{ICON[s["icon"]]}</div><h3>{e(s["name"])}</h3><p>{e(s["who"])}</p><span class="go">Xem giải pháp →</span></a>' for s in SEGS)
    top = [p for p in PRODUCTS if p.get("top")][:3]
    max_pct = TIERS[-1][1] if TIERS else 0
    org = {"@context": "https://schema.org", "@type": "Organization", "name": SITE["brand"], "url": DOMAIN, "logo": DOMAIN + "/assets/icon-512.png"}
    s = head("Việt An – men vi sinh, enzyme cho chăn nuôi, thủy sản, trồng trọt", SITE["hero_sub"], "/", f'<script type="application/ld+json">{json.dumps(org, ensure_ascii=False)}</script>') + header()
    s += f"""<section class="hero"><div class="wrap"><div><span class="eyebrow">Vi sinh có lợi cho nông nghiệp Việt</span><h1>{e(SITE['hero_title'])}</h1><p class="lead">{e(SITE['hero_sub'])}</p>
<div class="btns"><a class="btn" href="#bao-gia">Nhận báo giá</a><a class="btn o" href="/san-pham/">Xem {len(PRODUCTS)} sản phẩm</a></div></div>
<div class="proof"><div><b>≥ 1×10¹¹</b><span>CFU/g, mật độ các chủng Bacillus</span></div><div><b>COA</b><span>phiếu kiểm nghiệm theo từng lô</span></div><div><b>Từ 1 kg</b><span>chia lẻ cho hộ nuôi nhỏ</span></div><div><b>Tới {max_pct}%</b><span>giảm giá theo tổng số kg</span></div></div></div></section>
<section class="sec"><div class="wrap"><h2>Anh chị nuôi trồng gì?</h2><p class="lead">Chọn đúng lối để xem sản phẩm, liều dùng và cách pha phù hợp.</p><div class="segs">{segs}</div></div></section>
<section class="sec alt"><div class="wrap"><h2>Sản phẩm được hỏi nhiều nhất</h2><p class="lead">Ba chủng vi sinh dùng rộng nhất cho cả chăn nuôi, thủy sản và trồng trọt.</p><div class="grid" style="margin-top:20px">{''.join(card(p) for p in top)}</div><div class="btns"><a class="btn o" href="/san-pham/">Xem tất cả sản phẩm</a></div></div></section>
{coa_block()}{tiers_block()}
<section class="sec"><div class="wrap"><h2>Đặt hàng thế nào?</h2><div class="steps" style="margin-top:20px"><div class="step"><h3>Gửi nhu cầu</h3><p class="mut">Để lại số điện thoại kèm ao, trại hoặc sản phẩm cần mua. Mất chưa tới 1 phút.</p></div><div class="step"><h3>Kỹ thuật gọi lại</h3><p class="mut">Tính liều theo diện tích ao, số con hoặc lượng thức ăn; báo giá theo đúng số kg.</p></div><div class="step"><h3>Giao hàng kèm COA</h3><p class="mut">Hàng giao tận nơi, kèm phiếu kiểm nghiệm lô và hướng dẫn dùng.</p></div></div></div></section>
<section class="sec alt"><div class="wrap two"><div><h2>Kết quả dùng thử: sẽ đăng thật, theo từng tỉnh</h2><p class="lead">Việt An đang cùng các trại, ao dùng thử. Kết quả sẽ được đăng công khai theo từng tỉnh, kèm ảnh trước và sau, kể cả chỗ chưa tốt, để anh chị tự đánh giá.</p></div>
<div class="note-box"><b>Muốn dùng thử trên trại, ao của mình?</b><br>Đăng ký ở form bên dưới, ghi "dùng thử" trong lời nhắn. Kỹ thuật Việt An liên hệ để chọn sản phẩm và liều phù hợp.</div></div></section>
{faq_block()}{form_block()}"""
    write("/", s + footer())


def page_products():
    s = head("Sản phẩm men vi sinh, enzyme – Việt An", "Bảng giá men vi sinh Bacillus, Saccharomyces, enzyme, beta-glucan cho chăn nuôi, thủy sản, trồng trọt. Chia lẻ từ 1 kg, giảm giá theo số kg.", "/san-pham/") + header("/san-pham/")
    s += f'<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › Sản phẩm</p><h1>Sản phẩm men vi sinh và enzyme</h1><p class="lead">{len(PRODUCTS)} sản phẩm. Lọc theo việc anh chị đang làm.</p></div></section>'
    s += f'<section class="sec" style="padding-top:20px"><div class="wrap">{product_grid()}</div></section>{tiers_block()}{form_block()}'
    write("/san-pham/", s + footer())


def page_product(p):
    pf = price_from(p)
    desc = f"{p['name']}: {p.get('short', '')} " + (f"Giá {vnd(pf)}/{p.get('unit', 'kg')}, giảm theo số kg." if pf else "")
    ld = {"@context": "https://schema.org", "@type": "Product", "name": p["name"], "description": p.get("short", ""), "brand": {"@type": "Brand", "name": SITE["brand"]}, "url": DOMAIN + f"/san-pham/{p['slug']}/"}
    if pf: ld["offers"] = {"@type": "Offer", "priceCurrency": "VND", "price": pf, "availability": "https://schema.org/InStock"}
    s = head(f"{p['name']} – Việt An", desc, f"/san-pham/{p['slug']}/", f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>') + header("/san-pham/")
    segl = " · ".join(f'<a href="/{k}/">{e(SEGN[k])}</a>' for k in p["seg"] if k in SEGN)
    uses = "".join(f"<li>{e(u)}</li>" for u in p.get("uses", [])) or f"<li>{e(p.get('short', ''))}</li>"
    dose = "".join(f"<li>{e(d)}</li>" for d in p.get("dose", []))
    dose_box = f'<div class="box"><h2>Liều tham khảo</h2><ul>{dose}</ul><p class="mut sm" style="margin:10px 0 0">Liều của nhà sản xuất (11/2026). Kỹ thuật Việt An tính lại theo ao, trại của anh chị trước khi dùng.</p></div>' if dose else '<div class="box"><h2>Liều dùng</h2><p class="mut" style="margin:0">Kỹ thuật Việt An gửi hướng dẫn và liều dùng kèm báo giá, theo đúng việc anh chị cần.</p></div>'
    spec = "".join(f"<tr><th>{k}</th><td>{e(v)}</td></tr>" for k, v in [("Nhóm", GROUPS.get(p["group"], "")), ("Mật độ / hàm lượng", p.get("spec")), ("Kiểm nghiệm", p.get("coa")), ("Quy cách", p.get("pack"))] if v)
    vars_ = "".join(f'<li><span>{e(v["name"])}</span></li>' for v in p.get("variants", []))
    buy = f"""<div class="buy">{list_line(p, "Giá niêm yết")}<div class="mut sm">Giá bán lẻ</div><div class="price">{vnd(pf)}<small>/{e(p.get('unit', 'kg'))}</small></div><ul class="vars">{vars_}</ul>
<div class="calc" data-price="{pf}" style="box-shadow:none;padding:14px;margin:10px 0"><label for="kg-{p['slug']}">Anh chị cần bao nhiêu {e(p.get('unit', 'kg'))}?</label><div class="in"><input id="kg-{p['slug']}" type="number" inputmode="decimal" min="1" value="10"></div><div class="out sm"></div></div>""" if pf else f'<div class="buy"><div class="price" style="font-size:20px">Liên hệ báo giá</div><ul class="vars">{vars_}</ul>'
    buy += f'<a class="btn" style="width:100%" href="#bao-gia" data-pick="{e(p["name"])}">Nhận báo giá</a><div class="btns" style="margin-top:10px">{contact_links()}</div></div>'
    s += f"""<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › <a href="/san-pham/">Sản phẩm</a> › {e(p['name'])}</p><h1>{e(p['name'])}</h1><p class="lead">{e(p.get('short', ''))}</p><p class="sm">Dùng cho: {segl}</p></div></section>
<section class="sec" style="padding-top:28px"><div class="wrap two"><div><div class="box"><h2>Dùng để làm gì</h2><ul>{uses}</ul></div>{dose_box}<div class="tw"><table class="t">{spec}</table></div></div><aside class="side">{buy}</aside></div></section>{form_block(who=SEGN.get(p['seg'][0], '') if p['seg'] else '')}"""
    write(f"/san-pham/{p['slug']}/", s + footer())


def page_seg(sg):
    key = sg["key"]
    s = head(f"{sg['title']} – Việt An", sg["lead"], f"/{key}/") + header(f"/{key}/")
    needs = "".join(f'<div class="need"><b>{e(a)}</b><span>{e(b)}</span></div>' for a, b in sg["needs"])
    s += f'<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › {e(sg["name"])}</p><h1>{e(sg["title"])}</h1><p class="lead">{e(sg["lead"])}</p><div class="btns"><a class="btn" href="#bao-gia">Nhận báo giá</a>{contact_links()}</div></div></section>'
    s += f'<section class="sec"><div class="wrap"><h2>Anh chị đang cần gì?</h2><div class="needs" style="margin-top:16px">{needs}</div></div></section>'
    if sg.get("dose"):
        th = "".join(f"<th>{e(h)}</th>" for h in sg["dose_head"])
        rows = "".join("<tr>" + "".join(f"<td>{e(c)}</td>" for c in r) + "</tr>" for r in sg["dose"])
        tips = "".join(f"<li>{e(t)}</li>" for t in sg.get("tips", []))
        s += f'<section class="sec alt"><div class="wrap"><h2>{e(sg["dose_title"])}</h2><div class="tw" style="margin-top:16px"><table class="t"><tr>{th}</tr>{rows}</table></div><div class="tips"><b>Lưu ý khi dùng</b><ul>{tips}</ul></div><p class="mut sm">Liều tham khảo của nhà sản xuất (11/2026). Kỹ thuật Việt An tính lại theo trại, ao của anh chị.</p></div></section>'
    if key == "doanh-nghiep":
        s += tiers_block()
        s += '<section class="sec"><div class="wrap"><h2>Việt An làm gì cho doanh nghiệp</h2><div class="steps" style="margin-top:20px"><div class="step"><h3>Gửi mẫu và COA</h3><p class="mut">Gửi mẫu và phiếu kiểm nghiệm lô để phòng kỹ thuật của anh chị kiểm tra trước khi đặt.</p></div><div class="step"><h3>Giá theo bậc kg</h3><p class="mut">Báo giá theo tổng khối lượng, có thể cộng gộp nhiều chủng trong 1 đơn.</p></div><div class="step"><h3>Giao theo thùng, bao</h3><p class="mut">Đóng thùng 20 kg, bao 25 kg; đặt định kỳ theo kế hoạch sản xuất.</p></div></div></div></section>'
        s += f'<section class="sec alt"><div class="wrap"><h2>Sản phẩm cho nhà máy và đại lý</h2>{product_grid()}</div></section>'
        s += form_block("Báo giá doanh nghiệp / đại lý", "Báo giá sỉ cho doanh nghiệp, đại lý", "Cho Việt An biết sản phẩm và sản lượng dự kiến mỗi tháng. Bộ phận kinh doanh gửi báo giá theo bậc, kèm COA và mẫu thử.", sg["name"])
    else:
        s += f'<section class="sec"><div class="wrap"><h2>Sản phẩm cho {e(sg["name"].lower())}</h2>{product_grid(key, False)}</div></section>'
        s += form_block(who=sg["name"])
    write(f"/{key}/", s + footer())


def page_privacy():
    s = head("Chính sách bảo mật – Việt An", "Việt An dùng thông tin anh chị gửi qua web như thế nào.", "/chinh-sach-bao-mat/") + header()
    s += """<section class="sec"><div class="wrap" style="max-width:760px"><h1>Chính sách bảo mật</h1>
<p>Khi anh chị gửi form trên vietanbio.vn, Việt An nhận: tên, số điện thoại, nhóm khách, sản phẩm quan tâm, số lượng và lời nhắn anh chị tự viết.</p>
<p><b>Dùng để làm gì:</b> chỉ để nhân viên Việt An gọi lại tư vấn, báo giá và chăm sóc đơn hàng. Việt An không bán hay chia sẻ thông tin này cho bên khác.</p>
<p><b>Lưu ở đâu:</b> trong hệ thống quản lý khách hàng nội bộ của Việt An, chỉ nhân viên phụ trách được xem.</p>
<p><b>Cookie:</b> web không dùng cookie quảng cáo hay theo dõi.</p>
<p><b>Xoá thông tin:</b> anh chị muốn xoá hoặc sửa thông tin, hãy nhắn qua form trên web hoặc số điện thoại của Việt An, kèm số điện thoại đã gửi.</p></div></section>"""
    write("/chinh-sach-bao-mat/", s + footer())


def page_404():
    s = head("Không tìm thấy trang – Việt An", "Trang không tồn tại.", "/404.html") + header()
    s += '<section class="sec"><div class="wrap"><h1>Không tìm thấy trang này</h1><p class="lead">Có thể đường dẫn đã đổi. Anh chị về trang chủ hoặc xem sản phẩm nhé.</p><div class="btns"><a class="btn" href="/">Trang chủ</a><a class="btn o" href="/san-pham/">Sản phẩm</a></div></div></section>'
    write("404.html", s + footer())


def main():
    global VER
    import hashlib
    VER = hashlib.md5(((HERE / "assets" / "style.css").read_bytes() + (HERE / "assets" / "main.js").read_bytes() + LE_HOI.read_bytes())).hexdigest()[:8]
    if OUT.exists(): shutil.rmtree(OUT)
    shutil.copytree(HERE / "assets", OUT / "assets")
    shutil.copy(LE_HOI, OUT / "assets" / "le-hoi.js")  # 🎄 hiệu ứng ngày lễ, dùng chung file với thucduonglanh.vn
    page_home(); page_products(); page_privacy(); page_404()
    for p in PRODUCTS: page_product(p)
    for sg in SEGS: page_seg(sg)
    paths = ["/", "/san-pham/"] + [f"/{s['key']}/" for s in SEGS] + [f"/san-pham/{p['slug']}/" for p in PRODUCTS] + ["/chinh-sach-bao-mat/"]
    today = date.today().isoformat()
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{DOMAIN}{u}</loc><lastmod>{today}</lastmod></url>" for u in paths) + "</urlset>", "utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {DOMAIN}/sitemap.xml\n", "utf-8")
    print(f"✅ vietanbio.vn: {len(paths) + 1} trang → {OUT}")


VER = "0"
if __name__ == "__main__":
    main()
