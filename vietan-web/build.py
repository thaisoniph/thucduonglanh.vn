#!/usr/bin/env python3
"""Website vietanbio.vn (Việt An – men vi sinh, enzyme cho chăn nuôi, thủy sản, trồng trọt). 19/12/2026.

Site tĩnh, không thư viện ngoài: python3 vietan-web/build.py → vietan-web/dist/.
Giá bán lẻ, quy cách đọc từ brands/vietan.json (CRM Việt An), chỉ sửa ở một chỗ (anh Sơn chốt 26/12/2026). Web chỉ công khai giá lẻ (29/12/2026, anh Sơn): không đưa mức chiết khấu theo số lượng lên web, khách mua nhiều bấm "Nhận báo giá theo số lượng"; trang /doanh-nghiep/ không hiện giá nào. Giá niêm yết gạch ngang (28/12/2026): list_price trong data/products.json, chỉ để hiển thị trên web. Sản phẩm không bật show_price trong data/products.json thì ghi "Liên hệ báo giá".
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
KT = J(HERE / "data" / "kien-thuc.json")["articles"]
BRAND = J(ROOT / "brands" / "vietan.json")
CFG = BRAND.get("cfg", {})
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
    """Giá bán trên web = giá CRM (brands/vietan.json price), trừ khi data/products.json có web_price. Không bật show_price thì 0 = 'Liên hệ báo giá'."""
    return p.get("web_price") or p.get("price") or 0 if SITE.get("show_prices") and p.get("show_price") else 0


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
    items = [("/gioi-thieu/", "Giới thiệu")] + [(f"/{s['key']}/", s["name"]) for s in SEGS[:3]] + [("/san-pham/", "Sản phẩm"), ("/kien-thuc/", "Kiến thức"), ("/kiem-nghiem/", "Kiểm nghiệm"), ("/doanh-nghiep/", "Đại lý"), ("/lien-he/", "Liên hệ")]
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
<ul class="ticks"><li>Không cần mua nhiều: chia lẻ từ 1 kg</li><li>Mua số lượng nhiều: có báo giá riêng</li><li>Phiếu kiểm nghiệm (COA) theo từng lô hàng</li></ul>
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
<div><h4>Giải pháp</h4><ul>{''.join(f'<li><a href="/{s["key"]}/">{e(s["name"])}</a></li>' for s in SEGS)}<li><a href="/moi-truong/">Môi trường</a></li><li><a href="/san-pham/">Tất cả sản phẩm</a></li></ul></div>
<div><h4>Việt An</h4><ul><li><a href="/gioi-thieu/">Giới thiệu</a></li><li><a href="/kien-thuc/">Kiến thức</a></li><li><a href="/kiem-nghiem/">Kiểm nghiệm</a></li><li><a href="/lien-he/">Liên hệ</a></li>{soc}<li><a href="/chinh-sach-bao-mat/">Chính sách bảo mật</a></li></ul></div></div>
<div class="disc">Sản phẩm là nguyên liệu vi sinh và enzyme, không phải thuốc thú y, không thay thuốc khi vật nuôi, cây trồng đang bệnh. Liều trên web là liều tham khảo của nhà sản xuất; hiệu quả phụ thuộc điều kiện nuôi trồng. © {date.today().year} Việt An.</div></div></footer>
{('<a class="zfab" href="https://zalo.me/' + e(SITE["zalo"]) + '" aria-label="Nhắn Zalo Việt An">Zalo</a>') if SITE.get("zalo") else ""}<div class="mbar">{mbar}</div>
<script>window.VA={json.dumps({"api": SITE["api"], "zalo": SITE.get("zalo", "")})}</script><script src="/assets/main.js?v={VER}" defer></script><script src="/assets/le-hoi.js?v={VER}" data-z="15" data-off="^/chinh-sach" defer></script></body></html>"""


def card(p, hide_price=False):
    price = "" if hide_price else f'<div>{list_line(p, "Niêm yết")}<div class="price">{vnd(price_from(p))}<small>/{e(p.get("unit", "kg"))}</small></div></div>' if price_from(p) else '<div class="price" style="font-size:15px">Liên hệ báo giá</div>'
    spec = f'<span class="spec">{e(p["spec"])}</span>' if p.get("spec") else ""
    return f"""<article class="card" data-seg="{' '.join(p['seg'])}"><span class="tag">{e(GROUPS.get(p['group'], ''))}</span><h3><a href="/san-pham/{p['slug']}/">{e(p['name'])}</a></h3>{spec}<p>{e(p.get('short', ''))}</p>
<div class="row2">{price}<a class="btn o" style="padding:9px 14px;font-size:14px" href="/san-pham/{p['slug']}/">Xem chi tiết</a></div></article>"""


def product_grid(filter_seg=None, show_chips=True, hide_price=False):
    ps = [p for p in PRODUCTS if not filter_seg or filter_seg in p["seg"]]
    chips = ('<div class="chips"><button class="chip on" data-f="all">Tất cả</button>' + "".join(f'<button class="chip" data-f="{s["key"]}">{e(s["name"])}</button>' for s in SEGS[:3]) + "</div>") if show_chips else ""
    return chips + '<div class="grid">' + "".join(card(p, hide_price) for p in ps) + "</div>"


QUOTE_BTN = '<a class="btn" href="#bao-gia" data-kind="Báo giá theo số lượng">Nhận báo giá theo số lượng</a>'


def quote_block():
    """Mời khách mua nhiều gửi yêu cầu. Không ghi mức giảm hay ngưỡng số kg nào ở đây (29/12/2026)."""
    return f"""<section class="sec alt" id="mua-nhieu"><div class="wrap quote"><div><h2>Mua số lượng nhiều? Việt An báo giá riêng</h2><p class="lead">Trang trại, đại lý, nhà máy cho biết sản phẩm và số kg cần dùng. Việt An gửi báo giá theo đúng nhu cầu, kèm phiếu kiểm nghiệm lô.</p></div><div>{QUOTE_BTN}</div></div></section>"""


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
    ("Mua ít có được không?", "Được. Việt An chia lẻ từ 1 kg cho hộ nuôi nhỏ."),
    ("Mua số lượng nhiều có giá riêng không?", "Có. Anh chị bấm Nhận báo giá theo số lượng, ghi sản phẩm và số kg cần dùng. Nhân viên Việt An gọi lại và gửi báo giá riêng."),
    ("Có giấy kiểm nghiệm không?", "Có. Mỗi lô có phiếu kiểm nghiệm (COA) của nhà sản xuất ghi mật độ vi sinh, kim loại nặng, Salmonella. Việt An gửi bản đầy đủ khi báo giá hoặc giao hàng."),
    ("Liều trên web có dùng ngay được không?", "Đó là liều tham khảo của nhà sản xuất. Ao, trại mỗi nơi một khác, nên kỹ thuật Việt An sẽ tính lại liều theo diện tích, độ sâu nước hoặc lượng thức ăn của anh chị trước khi dùng."),
]


def faq_block():
    qa = "".join(f'<details class="qa"><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in FAQ)
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}
    return f'<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Câu hỏi thường gặp</h2>{qa}</div></section><script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'


ORG = {"@context": "https://schema.org", "@type": "Organization", "@id": DOMAIN + "/#org", "name": SITE["brand"], "legalName": SITE["company"], "url": DOMAIN, "logo": DOMAIN + "/assets/icon-512.png", "email": SITE.get("email"), "telephone": "+84" + SITE["hotline"].replace(" ", "").lstrip("0")}
ADV = {"name": "GS.TS. NGƯT. Nguyễn Văn Thanh", "path": "/gioi-thieu/#co-van"}
ZALO_BTN = lambda cls="btn o": f'<a class="{cls}" href="https://zalo.me/{e(SITE["zalo"])}">Nhận tư vấn qua Zalo</a>' if SITE.get("zalo") else f'<a class="{cls}" href="#bao-gia">Nhận tư vấn</a>'


def cycle_svg():
    nodes = [("Đất", 100, 28), ("Cây", 172, 100), ("Vật nuôi", 100, 172), ("Phụ phẩm", 28, 100)]
    arrows = "".join(f'<path d="{d}" fill="none" stroke="#2e7488" stroke-width="2" marker-end="url(#ah)"/>' for d in ["M122 40 A72 72 0 0 1 160 78", "M160 122 A72 72 0 0 1 122 160", "M78 160 A72 72 0 0 1 40 122", "M40 78 A72 72 0 0 1 78 40"])
    labels = "".join(f'<circle cx="{x}" cy="{y}" r="29" fill="#e8f3f6" stroke="#2e7488"/><text x="{x}" y="{y + 4}" text-anchor="middle" font-size="10" font-weight="600" fill="#1d4f5e">{n}</text>' for n, x, y in nodes)
    return f'<svg class="cyc" viewBox="-10 -10 220 220" role="img" aria-label="Vòng tuần hoàn: đất nuôi cây, cây nuôi vật nuôi, phụ phẩm trở về nuôi đất"><defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#2e7488"/></marker></defs>{arrows}{labels}</svg>'


def cycle_block():
    return f"""<section class="sec alt"><div class="wrap two"><div><h2>Tuần hoàn xanh. Thuận theo tự nhiên.</h2><p class="lead">Đất nuôi cây, cây nuôi vật nuôi, phụ phẩm trở về nuôi đất. Trong vòng quay ấy, vi sinh có lợi phân giải chất hữu cơ và trả dinh dưỡng về cho đất.</p><p>Việt An chọn đi cùng nhịp của tự nhiên: tận dụng phụ phẩm tại chỗ, giữ đất và nước sạch hơn qua từng vụ.</p></div><div style="max-width:300px;margin:auto">{cycle_svg()}</div></div></section>"""


def why_block():
    items = [("Hàng nhập khẩu, rõ gốc", "Mỗi sản phẩm kèm phiếu thông số và liều dùng để đối chiếu."), ("Kho quản lý theo lô", "Theo dõi hạn dùng và điều kiện bảo quản."),
             ("Cố vấn chuyên môn", f'Có giáo sư ngành thú y đồng hành: <a href="{ADV["path"]}">{e(ADV["name"])}</a>.'), ("Tính liều theo thực tế", "Theo số con, diện tích ao, vườn và lượng cám."),
             ("Hỗ trợ sau bán", "Giải đáp cách dùng, điều chỉnh liều khi chuồng, ao, vườn thay đổi.")]
    cells = "".join(f'<div class="need"><b>{e(a)}</b><span>{b}</span></div>' for a, b in items)
    return f'<section class="sec"><div class="wrap"><h2>Vì sao chọn Việt An</h2><div class="needs" style="margin-top:16px">{cells}</div></div></section>'


def page_home():
    segs = "".join(f'<a class="seg" href="/{s["key"]}/"><div class="ic">{ICON[s["icon"]]}</div><h3>{e(s["name"])}</h3><p>{e(s["who"])}</p><span class="go">Xem giải pháp →</span></a>' for s in SEGS)
    top = [p for p in PRODUCTS if p.get("top")][:3]
    org = ORG
    s = head("Việt An – men vi sinh, enzyme cho chăn nuôi, thủy sản, trồng trọt", SITE["hero_sub"], "/", f'<script type="application/ld+json">{json.dumps(org, ensure_ascii=False)}</script>') + header()
    s += f"""<section class="hero"><div class="wrap"><div><span class="eyebrow">Nguyên liệu vi sinh nhập khẩu</span><h1>{e(SITE['hero_title'])}</h1><p class="lead">{e(SITE['hero_sub'])}</p>
<div class="btns"><a class="btn" href="/san-pham/">Xem {len(PRODUCTS)} sản phẩm</a>{ZALO_BTN()}</div></div>
<div class="proof"><div><b>≥ 1×10¹¹</b><span>CFU/g, mật độ các chủng Bacillus</span></div><div><b>COA</b><span>phiếu kiểm nghiệm theo từng lô</span></div><div><b>Từ 1 kg</b><span>chia lẻ cho hộ nuôi nhỏ</span></div><div><b>Báo giá riêng</b><span>khi mua số lượng nhiều</span></div></div></div></section>
{cycle_block()}
<section class="sec"><div class="wrap"><h2>Anh chị nuôi trồng gì?</h2><p class="lead">Chọn đúng lối để xem sản phẩm, liều dùng và cách pha phù hợp.</p><div class="segs">{segs}<a class="seg" href="/moi-truong/"><div class="ic">{ICON["leaf"]}</div><h3>Môi trường</h3><p>Ủ phân, ủ phụ phẩm, giảm mùi chuồng trại</p><span class="go">Xem giải pháp →</span></a></div></div></section>
<section class="sec alt"><div class="wrap"><h2>Sản phẩm được hỏi nhiều nhất</h2><p class="lead">Ba chủng vi sinh dùng rộng nhất cho cả chăn nuôi, thủy sản và trồng trọt.</p><div class="grid" style="margin-top:20px">{''.join(card(p) for p in top)}</div><div class="btns"><a class="btn o" href="/san-pham/">Xem tất cả sản phẩm</a></div></div></section>
{why_block()}{kt_home_block()}{coa_block()}{quote_block()}
<section class="sec"><div class="wrap"><h2>Đặt hàng thế nào?</h2><div class="steps" style="margin-top:20px"><div class="step"><h3>Gửi nhu cầu</h3><p class="mut">Để lại số điện thoại kèm ao, trại hoặc sản phẩm cần mua. Mất chưa tới 1 phút.</p></div><div class="step"><h3>Kỹ thuật gọi lại</h3><p class="mut">Tính liều theo diện tích ao, số con hoặc lượng thức ăn; báo giá theo đúng số kg.</p></div><div class="step"><h3>Giao hàng kèm COA</h3><p class="mut">Hàng giao tận nơi, kèm phiếu kiểm nghiệm lô và hướng dẫn dùng.</p></div></div></div></section>
{faq_block()}{form_block()}"""
    write("/", s + footer())


def page_products():
    s = head("Sản phẩm men vi sinh, enzyme – Việt An", "Bảng giá men vi sinh Bacillus, Saccharomyces, enzyme, beta-glucan cho chăn nuôi, thủy sản, trồng trọt. Chia lẻ từ 1 kg, mua nhiều có báo giá riêng.", "/san-pham/") + header("/san-pham/")
    s += f'<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › Sản phẩm</p><h1>Sản phẩm men vi sinh và enzyme</h1><p class="lead">{len(PRODUCTS)} sản phẩm. Lọc theo việc anh chị đang làm.</p></div></section>'
    s += f'<section class="sec" style="padding-top:20px"><div class="wrap">{product_grid()}</div></section>{quote_block()}{form_block()}'
    write("/san-pham/", s + footer())


def page_product(p):
    pf = price_from(p)
    desc = f"{p['name']}: {p.get('short', '')} " + (f"Giá {vnd(pf)}/{p.get('unit', 'kg')}, mua nhiều có báo giá riêng." if pf else "")
    ld = {"@context": "https://schema.org", "@type": "Product", "name": p["name"], "description": p.get("short", ""), "brand": {"@type": "Brand", "name": SITE["brand"]}, "url": DOMAIN + f"/san-pham/{p['slug']}/"}
    if pf: ld["offers"] = {"@type": "Offer", "priceCurrency": "VND", "price": pf, "availability": "https://schema.org/InStock"}
    s = head(f"{p['name']} – Việt An", desc, f"/san-pham/{p['slug']}/", f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>') + header("/san-pham/")
    segl = " · ".join(f'<a href="/{k}/">{e(SEGN[k])}</a>' for k in p["seg"] if k in SEGN)
    uses = "".join(f"<li>{e(u)}</li>" for u in p.get("uses", [])) or f"<li>{e(p.get('short', ''))}</li>"
    dose = "".join(f"<li>{e(d)}</li>" for d in p.get("dose", []))
    dose_box = f'<div class="box"><h2>Liều tham khảo</h2><ul>{dose}</ul><p class="mut sm" style="margin:10px 0 0">Liều của nhà sản xuất (11/2026). Kỹ thuật Việt An tính lại theo ao, trại của anh chị trước khi dùng.</p></div>' if dose else '<div class="box"><h2>Liều dùng</h2><p class="mut" style="margin:0">Kỹ thuật Việt An gửi hướng dẫn và liều dùng kèm báo giá, theo đúng việc anh chị cần.</p></div>'
    spec = "".join(f"<tr><th>{k}</th><td>{e(v)}</td></tr>" for k, v in [("Nhóm", GROUPS.get(p["group"], "")), ("Mật độ / hàm lượng", p.get("spec")), ("Kiểm nghiệm", p.get("coa")), ("Quy cách", p.get("pack"))] if v)
    vars_ = "".join(f'<li><span>{e(v["name"])}</span></li>' for v in p.get("variants", []))
    buy = f"""<div class="buy">{list_line(p, "Giá niêm yết")}<div class="mut sm">Giá bán lẻ</div><div class="price">{vnd(pf)}<small>/{e(p.get('unit', 'kg'))}</small></div><ul class="vars">{vars_}</ul>""" if pf else f'<div class="buy"><div class="price" style="font-size:20px">Liên hệ báo giá</div><ul class="vars">{vars_}</ul>'
    if pf: buy += '<p class="mut sm" style="margin:12px 0">Cần số lượng nhiều? Việt An báo giá riêng theo số kg anh chị cần.</p>'
    buy += f'<a class="btn" style="width:100%" href="#bao-gia" data-pick="{e(p["name"])}" data-kind="Báo giá theo số lượng">Nhận báo giá theo số lượng</a><div class="btns" style="margin-top:10px">{contact_links()}</div></div>'
    s += f"""<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › <a href="/san-pham/">Sản phẩm</a> › {e(p['name'])}</p><h1>{e(p['name'])}</h1><p class="lead">{e(p.get('short', ''))}</p><p class="sm">Dùng cho: {segl}</p></div></section>
<section class="sec" style="padding-top:28px"><div class="wrap two"><div><div class="box"><h2>Dùng để làm gì</h2><ul>{uses}</ul></div>{dose_box}<div class="tw"><table class="t">{spec}</table></div></div><aside class="side">{buy}</aside></div></section>{form_block(who=SEGN.get(p['seg'][0], '') if p['seg'] else '')}"""
    write(f"/san-pham/{p['slug']}/", s + footer())


def page_seg(sg):
    key = sg["key"]
    s = head(f"{sg['title']} – Việt An", sg["lead"], f"/{key}/") + header(f"/{key}/")
    ask = f'<a class="btn" href="#bao-gia">Nhận báo giá{" theo số lượng" if key == "doanh-nghiep" else ""}</a>'
    needs = "".join(f'<div class="need"><b>{e(a)}</b><span>{e(b)}</span></div>' for a, b in sg["needs"])
    s += f'<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › {e(sg["name"])}</p><h1>{e(sg["title"])}</h1><p class="lead">{e(sg["lead"])}</p><div class="btns">{ask}{contact_links()}</div></div></section>'
    s += f'<section class="sec"><div class="wrap"><h2>Anh chị đang cần gì?</h2><div class="needs" style="margin-top:16px">{needs}</div></div></section>'
    if sg.get("dose"):
        th = "".join(f"<th>{e(h)}</th>" for h in sg["dose_head"])
        rows = "".join("<tr>" + "".join(f"<td>{e(c)}</td>" for c in r) + "</tr>" for r in sg["dose"])
        tips = "".join(f"<li>{e(t)}</li>" for t in sg.get("tips", []))
        s += f'<section class="sec alt"><div class="wrap"><h2>{e(sg["dose_title"])}</h2><div class="tw" style="margin-top:16px"><table class="t"><tr>{th}</tr>{rows}</table></div><div class="tips"><b>Lưu ý khi dùng</b><ul>{tips}</ul></div><p class="mut sm">Liều tham khảo của nhà sản xuất (11/2026). Kỹ thuật Việt An tính lại theo trại, ao của anh chị.</p></div></section>'
    if key == "doanh-nghiep":
        s += coa_block()
        s += '<section class="sec"><div class="wrap"><h2>Việt An làm gì cho doanh nghiệp</h2><div class="steps" style="margin-top:20px"><div class="step"><h3>Gửi mẫu và COA</h3><p class="mut">Gửi mẫu và phiếu kiểm nghiệm lô để phòng kỹ thuật của anh chị kiểm tra trước khi đặt.</p></div><div class="step"><h3>Báo giá riêng</h3><p class="mut">Báo giá theo sản phẩm và sản lượng của anh chị, đặt được nhiều chủng trong 1 đơn.</p></div><div class="step"><h3>Giao theo thùng, bao</h3><p class="mut">Đóng thùng 20 kg, bao 25 kg; đặt định kỳ theo kế hoạch sản xuất.</p></div></div></div></section>'
        s += f'<section class="sec alt"><div class="wrap"><h2>Sản phẩm cho nhà máy và đại lý</h2>{product_grid(hide_price=True)}</div></section>'
        s += form_block("Báo giá doanh nghiệp / đại lý", "Báo giá cho doanh nghiệp, đại lý", "Cho Việt An biết sản phẩm và sản lượng dự kiến mỗi tháng. Bộ phận kinh doanh gửi báo giá riêng, kèm COA và mẫu thử.", sg["name"])
    else:
        s += f'<section class="sec"><div class="wrap"><h2>Sản phẩm cho {e(sg["name"].lower())}</h2>{product_grid(key, False)}</div></section>'
        s += form_block(who=sg["name"])
    write(f"/{key}/", s + footer())


CREDIT = {"bien-soan": "Việt An biên soạn. Cố vấn chuyên môn: " + ADV["name"] + ".",
          "gop-y": "Việt An biên soạn, có sự góp ý chuyên môn của " + ADV["name"] + "."}


def kt_home_block():
    cards = "".join(f'<article class="card"><span class="tag">Kiến thức</span><h3><a href="/kien-thuc/{a["slug"]}/">{e(a["title"])}</a></h3><p>{e(a["desc"])}</p><div class="row2"><span></span><a class="btn o" style="padding:9px 14px;font-size:14px" href="/kien-thuc/{a["slug"]}/">Đọc bài</a></div></article>' for a in KT[:3])
    return f'<section class="sec alt"><div class="wrap"><h2>Kiến thức chăn nuôi từ cố vấn chuyên môn</h2><p class="lead">Bài viết dễ hiểu cho người nuôi, do Việt An biên soạn cùng sự đồng hành của <a href="{ADV["path"]}">{e(ADV["name"])}</a>, giảng viên cao cấp ngành thú y.</p><div class="grid" style="margin-top:20px">{cards}</div><div class="btns"><a class="btn o" href="/kien-thuc/">Xem tất cả bài viết</a></div></div></section>'


def page_kt_index():
    cards = "".join(f'<article class="card"><span class="tag">Kiến thức</span><h3><a href="/kien-thuc/{a["slug"]}/">{e(a["title"])}</a></h3><p>{e(a["desc"])}</p><div class="row2"><span></span><a class="btn o" style="padding:9px 14px;font-size:14px" href="/kien-thuc/{a["slug"]}/">Đọc bài</a></div></article>' for a in KT)
    s = head("Kiến thức chăn nuôi từ cố vấn chuyên môn – Việt An", "Bài viết về bệnh lợn, an toàn sinh học và cách dùng men vi sinh đúng, do Việt An biên soạn cùng GS.TS. NGƯT. Nguyễn Văn Thanh.", "/kien-thuc/") + header("/kien-thuc/")
    s += ph("Kiến thức chăn nuôi", "Bài viết ngắn, dễ hiểu cho người nuôi, do Việt An biên soạn cùng cố vấn chuyên môn GS.TS. NGƯT. Nguyễn Văn Thanh.", "Kiến thức")
    s += f'<section class="sec" style="padding-top:20px"><div class="wrap"><div class="grid">{cards}</div><p class="mut sm" style="margin-top:20px">Cố vấn chuyên môn: <a href="{ADV["path"]}">{e(ADV["name"])}</a>, giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam.</p></div></section>{form_block()}'
    write("/kien-thuc/", s + footer())


def page_kt(a, i):
    url = f"/kien-thuc/{a['slug']}/"
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": a["title"], "description": a["desc"], "inLanguage": "vi", "url": DOMAIN + url,
          "datePublished": "2026-12-30", "dateModified": date.today().isoformat(), "mainEntityOfPage": DOMAIN + url,
          "author": {"@type": "Organization", "@id": DOMAIN + "/#org", "name": SITE["brand"]}, "publisher": {"@id": DOMAIN + "/#org"},
          "contributor": {"@type": "Person", "@id": DOMAIN + ADV["path"], "name": "Nguyễn Văn Thanh"}, "image": DOMAIN + "/assets/co-van-thanh-chan-dung.webp"}
    extra = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'
    if a.get("faq"):
        fq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": r}} for q, r in a["faq"]]}
        extra += f'<script type="application/ld+json">{json.dumps(fq, ensure_ascii=False)}</script>'
    body = ""
    for b in a.get("blocks", []):
        if b.get("h"): body += f"<h2>{e(b['h'])}</h2>"
        if b.get("p"): body += f"<p>{e(b['p'])}</p>"
        if b.get("ul"): body += "<ul>" + "".join(f"<li>{e(x)}</li>" for x in b["ul"]) + "</ul>"
        if b.get("ol"): body += "<ol>" + "".join(f"<li>{e(x)}</li>" for x in b["ol"]) + "</ol>"
    if a.get("faq"):
        body += "".join(f'<details class="qa" open><summary>{n}. {e(q)}</summary><p>{e(r)}</p></details>' for n, (q, r) in enumerate(a["faq"], 1))
    others = [x for x in KT if x["slug"] != a["slug"]][:3]
    more = "".join(f'<li><a href="/kien-thuc/{x["slug"]}/">{e(x["title"])}</a></li>' for x in others)
    s = head(f"{a['title']} – Việt An", a["desc"], url, extra) + header("/kien-thuc/")
    s += f"""<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › <a href="/kien-thuc/">Kiến thức</a> › {e(a['title'])}</p><h1>{e(a['title'])}</h1><p class="lead">{e(a['lead'])}</p></div></section>
<section class="sec" style="padding-top:20px"><div class="wrap kt"><article>{body}<p class="mut sm" style="margin-top:20px"><i>{e(a['note'])}</i></p></article>
<aside class="side"><div class="box adv-mini"><img src="/assets/co-van-thanh-chan-dung.webp" alt="{e(ADV['name'])}" width="640" height="830" loading="lazy"><p><b>{e(ADV['name'])}</b><br><span class="mut sm">Cố vấn chuyên môn của Việt An. Giảng viên cao cấp ngành thú y, Học viện Nông nghiệp Việt Nam.</span></p><p class="mut sm">{e(CREDIT[a['credit']])}</p><a class="btn o" style="padding:9px 14px;font-size:14px" href="{ADV['path']}">Xem hồ sơ của thầy</a></div>
<div class="box"><b>Bài khác</b><ul>{more}</ul></div></aside></div></section>{form_block()}"""
    write(url, s + footer())


def ph(title, lead, crumb):
    return f'<section class="ph"><div class="wrap"><p class="crumb"><a href="/">Trang chủ</a> › {e(crumb)}</p><h1>{e(title)}</h1><p class="lead">{e(lead)}</p></div></section>'


def story_img(name, alt, cap, w=1200, h=900):
    return f'<figure style="margin:24px 0"><img src="/assets/{name}.webp" alt="{e(alt)}" width="{w}" height="{h}" loading="lazy" style="border-radius:14px;width:100%"><figcaption class="mut sm" style="margin-top:8px">{e(cap)}</figcaption></figure>'


def story_block():
    # Dữ kiện: anh Sơn kể 29/12/2026; chuyến Quảng Trị 07/2026 đối chiếu bài "Hành trình trà DILVANG" bên thucduonglanh.vn
    return f"""<section class="sec" id="cau-chuyen"><div class="wrap" style="max-width:820px"><p class="mut" style="margin:0 0 6px">Câu chuyện thương hiệu</p>
<h2>Muốn có sản phẩm lành, <span class="nw">phải bắt đầu từ gốc</span></h2>
<p class="lead">Việt An bắt đầu từ một câu hỏi mà hai người sáng lập, anh Hiếu và anh Sơn, cứ trăn trở mãi: <i>“Mình muốn đưa đến mọi người những sản phẩm lành và tốt từ thiên nhiên. Vậy cái lành ấy bắt đầu từ đâu?”</i></p>
<p>Nhãn mác, bao bì hay nhà xưởng đều quan trọng. Nhưng nguyên liệu mới là gốc. Gốc chưa lành thì các khâu phía sau khó mà bù lại được.</p>
<h3 style="margin-top:32px">Chuyến đi Quảng Trị</h3>
<p>Khi làm trà hòa tan DILVANG từ đinh lăng và chè vằng cùng <a href="https://thucduonglanh.vn/" target="_blank" rel="noopener">Thực Dưỡng Lành</a>, chúng tôi không muốn chỉ đọc hồ sơ trên giấy. Tháng 7/2026, chúng tôi vào tận Quảng Trị, ngồi làm việc với nhà máy Gold Herbal, khoác áo bảo hộ đi xem từng khu sản xuất.</p>
{story_img("dilvang-tdl-lam-viec-nha-may", "Buổi làm việc tại nhà máy Gold Herbal, Quảng Trị", "Ngồi làm việc cùng nhà máy Gold Herbal ở Quảng Trị, tháng 7/2026.")}
<p>Rồi chúng tôi đi xem vùng nguyên liệu nhà máy đang lấy về để sản xuất: những đồi chè vằng giữa nắng gió, những vườn đinh lăng trên đất đỏ.</p>
{story_img("dilvang-doi-che-vang", "Đồi chè vằng ở Quảng Trị dưới trời nắng", "Đồi chè vằng Quảng Trị, nơi gói trà bắt đầu.")}
<p>Đi đến tận nơi mới thấy rõ: một gói trà ngon đã được quyết định từ rất lâu trước khi lá về đến nhà máy. Nó nằm ở cái cây, ở mảnh đất nuôi cây, và ở cách người trồng chăm đất mỗi ngày.</p>
<h3 style="margin-top:32px">Nhân duyên với thầy Thanh</h3>
<p>Câu hỏi về cái gốc đưa chúng tôi đến với {e(ADV["name"])}, người đã hơn 30 năm giảng dạy, nghiên cứu về thú y và gắn bó với chăn nuôi thực tế. Trong đội ngũ cũng có người làm chuyên môn về nông nghiệp. Người hiểu vật nuôi, người hiểu cây trồng, và chúng tôi, những người đi tìm nguyên liệu lành, gặp nhau ở cùng một mong muốn.</p>
<p>Có người đồng hành về chuyên môn, chúng tôi quyết định đi thêm một bước về phía gốc: mở mảng men vi sinh cho cây trồng và vật nuôi. <a href="#co-van">Gặp thầy Thanh ở phần dưới</a>.</p>
<h3 style="margin-top:32px">Vì sao là men vi sinh?</h3>
<p>Vì đó là những “người thợ” nhỏ bé nhất của nhà nông. Trong đất, vi sinh có lợi phân giải chất hữu cơ, trả dinh dưỡng về cho cây. Trong chăn nuôi, chúng hỗ trợ vật nuôi tiêu hóa thức ăn. Phụ phẩm được ủ và trở về nuôi đất, rồi một vòng mới lại bắt đầu.</p>
<p>Đất khỏe thì cây khỏe. Cây trồng, vật nuôi được chăm lành thì bữa ăn của mỗi gia đình cũng lành hơn từ gốc.</p>
<p class="lead" style="border-left:4px solid var(--g);padding-left:16px;margin:28px 0"><b>Từ một gói trà, chúng tôi lần về mảnh đất.</b> Và từ mảnh đất ấy, Việt An muốn cùng bà con đi tiếp, hướng đến một nền nông nghiệp xanh.</p>
<p>Con đường ấy dài, và chúng tôi chỉ mới bắt đầu. Nên Việt An chọn làm chắc từng việc nhỏ: nói rõ hàm lượng, ghi rõ số lô, hướng dẫn dùng đúng cách, và luôn tự hỏi câu hỏi ban đầu: <i>cái này đã lành từ gốc chưa?</i></p></div></section>"""


ADV_SECTION = """<section class="sec" id="co-van"><div class="wrap"><h2>Cố vấn chuyên môn</h2><div class="adv2"><img src="/assets/co-van-thanh-chan-dung.webp" alt="Chân dung {NAME}" width="640" height="830" loading="lazy"><div><h3>{NAME}</h3><p class="mut" style="margin:0 0 10px">Cố vấn chuyên môn cấp cao của Việt An</p>
<p>Giáo sư, Tiến sĩ, Nhà giáo ưu tú. Giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam. Tốt nghiệp ngành Thú y năm 1977, gần 50 năm giảng dạy và nghiên cứu, làm cầu nối giữa nghiên cứu khoa học và sản xuất chăn nuôi thực tế.</p>
<ul class="ticks"><li>Tiến sĩ chuyên ngành Sinh sản và bệnh sinh sản gia súc (2000).</li><li>Nhiều năm là Trưởng bộ môn Ngoại sản kiêm Giám đốc Trung tâm nghiên cứu chó nghiệp vụ, Học viện Nông nghiệp Việt Nam.</li><li>Được đào tạo nâng cao về sinh sản gia súc và thụ tinh nhân tạo tại Thụy Điển (1986), về chăn nuôi thú y tại Ai Cập (1997).</li></ul>
<p>Thầy đồng hành cùng Việt An trong chia sẻ kiến thức, khảo sát trang trại và góp ý chuyên môn.</p><p class="mut sm">Vai trò cố vấn chuyên môn, không phải lời bảo chứng cho một sản phẩm cụ thể.</p><div class="btns"><a class="btn o" href="/kien-thuc/">Đọc bài viết có sự góp ý của thầy</a></div></div></div>
<h3 style="margin-top:28px">Đề tài nghiên cứu tiêu biểu</h3><ul class="ticks"><li>Chủ nhiệm đề tài độc lập cấp nhà nước: nghiên cứu sản xuất chế phẩm có nguồn gốc thảo dược phòng và trị bệnh viêm tử cung cho bò.</li><li>Tham gia đề tài cấp nhà nước: chế tạo kít chẩn đoán hội chứng PRRS ở lợn; tạo giống gốc để sản xuất vắc-xin phòng PRRS; nghiên cứu vắc-xin phòng bệnh sài sốt chó; khảo sát nhiễm cúm A/H7N9 trên gia cầm.</li><li>Tham gia đề tài cấp Bộ: hội chứng MMA trên lợn nái ngoại; định lượng hormone sinh sản bằng ELISA ở bò sữa; công nghệ vòng tẩm progesterone nâng cao khả năng sinh sản bò sữa.</li></ul>
<figure style="margin:24px 0 0"><img src="/assets/co-van-thanh.webp" alt="{NAME} cùng đại diện Việt An tại văn phòng công ty" width="1000" height="446" loading="lazy" style="width:100%;max-width:640px;height:auto;border-radius:14px"><figcaption class="mut sm">Thầy cùng đại diện Việt An tại văn phòng công ty.</figcaption></figure></div></section>
"""


def page_about():
    person = {"@context": "https://schema.org", "@type": "Person", "@id": DOMAIN + ADV["path"], "name": "Nguyễn Văn Thanh", "honorificPrefix": "GS.TS. NGƯT.", "jobTitle": "Cố vấn chuyên môn cấp cao",
              "worksFor": [{"@id": DOMAIN + "/#org"}, {"@type": "CollegeOrUniversity", "name": "Học viện Nông nghiệp Việt Nam"}],
              "knowsAbout": ["Bệnh lý gia súc", "Thú y lâm sàng", "Sinh sản và bệnh sinh sản gia súc", "PRRS", "Chăn nuôi"], "url": DOMAIN + ADV["path"],
              "image": DOMAIN + "/assets/co-van-thanh-chan-dung.webp", "description": "Giáo sư, Tiến sĩ, Nhà giáo ưu tú, giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam; cố vấn chuyên môn của Việt An.",
              "alumniOf": {"@type": "CollegeOrUniversity", "name": "Học viện Nông nghiệp Việt Nam"}}
    ld = f'<script type="application/ld+json">{json.dumps(ORG, ensure_ascii=False)}</script><script type="application/ld+json">{json.dumps(person, ensure_ascii=False)}</script>'
    s = head("Giới thiệu và câu chuyện thương hiệu Việt An", "Câu chuyện thương hiệu Việt An: từ vùng nguyên liệu trà ở Quảng Trị đến men vi sinh cho cây trồng, vật nuôi, hướng đến nền nông nghiệp xanh từ gốc.", "/gioi-thieu/", ld) + header("/gioi-thieu/")
    s += ph("Giới thiệu Việt An", "Vi sinh chuẩn mực, nông nghiệp bền vững.", "Giới thiệu")
    adv_section = ADV_SECTION.replace("{NAME}", e(ADV["name"]))
    s += f"""{story_block()}
<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Việt An hôm nay</h2><p>Việt An phân phối men vi sinh nhập khẩu chất lượng cao cho nhà máy, đại lý và người nuôi trồng tại Việt Nam. Các dòng Bacillus đơn chủng có mật độ từ 100 tỷ CFU mỗi gam (CFU là số con men sống đếm được).</p><p>Mỗi sản phẩm đều có thông tin hàm lượng, số lô và liều dùng để khách hàng kiểm tra trước khi mua.</p><p class="mut sm">{e(SITE["company"])} · Mã số doanh nghiệp {e(SITE["tax_id"])}</p></div></section>
{cycle_block().replace("sec alt", "sec", 1)}
<section class="sec alt"><div class="wrap"><div class="needs"><div class="need"><b>Tầm nhìn</b><span>Ngày càng nhiều chuồng trại, ao nuôi và mảnh vườn Việt Nam khép kín được vòng tuần hoàn của mình: phụ phẩm được dùng lại, đất và nước được giữ sạch, người làm nông sống tốt bằng nghề.</span></div><div class="need"><b>Sứ mệnh</b><span>Đưa men vi sinh rõ hàm lượng đến đúng nơi cần và hướng dẫn dùng đúng cách, để mỗi vụ nuôi trồng bớt lãng phí hơn vụ trước.</span></div></div>
<h2 style="margin-top:32px">Giá trị cốt lõi</h2><div class="needs" style="margin-top:16px"><div class="need"><b>Uy tín</b><span>Công bố nhà sản xuất, hàm lượng, số lô và hạn dùng.</span></div><div class="need"><b>Lành sạch</b><span>Ưu tiên giải pháp sinh học, tận dụng phụ phẩm tại chỗ.</span></div><div class="need"><b>Bền vững</b><span>Giúp khách hàng dùng đúng liều, bớt lãng phí, giữ môi trường nuôi trồng ổn định.</span></div></div></div></section>
{adv_section}<section class="sec alt"><div class="wrap" style="max-width:820px"><h2>Nguồn hàng và kho</h2><p>Việt An phân phối men vi sinh nhập khẩu, được chọn theo ba tiêu chí: rõ nhà sản xuất, rõ hàm lượng, rõ số lô. Hàng được lưu tại kho khô mát, theo dõi theo số lô và hạn dùng.</p>
<h2 style="margin-top:28px">Cột mốc</h2><p><b>04/2026:</b> đăng ký thành lập Công ty Cổ phần Việt An Livestock &amp; Pet.<br><b>07/2026:</b> thăm nhà máy và vùng nguyên liệu ở Quảng Trị.<br><b>12/2026:</b> triển khai mảng men vi sinh cho cây trồng, vật nuôi.</p>
<div class="btns"><a class="btn" href="/san-pham/">Xem sản phẩm</a>{ZALO_BTN()}</div></div></section>"""
    write("/gioi-thieu/", s + footer())


def page_coa():
    rows = [("Bacillus subtilis", "Từ 100 tỷ con/gam", "108 tỷ con/gam"), ("Bacillus licheniformis", "Từ 100 tỷ con/gam", "109 tỷ con/gam"), ("Nấm men sống", "Từ 20 tỷ con/gam", "21 tỷ con/gam"), ("Vách tế bào nấm men", "Beta-Glucan từ 20%, MOS từ 20%", "Beta-Glucan 23,9%, MOS 22,6%")]
    tr = "".join(f"<tr><td>{e(a)}</td><td>{e(b)}</td><td><b>{e(c)}</b></td></tr>" for a, b, c in rows)
    s = head("Kiểm nghiệm từng lô – Việt An", "Số đo thật trên phiếu kiểm nghiệm lô 05/2026 của men vi sinh Việt An: mật độ Bacillus, nấm men, Beta-Glucan.", "/kiem-nghiem/") + header("/kiem-nghiem/")
    s += ph("Kiểm nghiệm từng lô", "Mỗi lô hàng một phiếu kiểm nghiệm. Anh chị xem số lô in trên bao, rồi đối chiếu đúng số đó.", "Kiểm nghiệm")
    s += f"""<section class="sec" style="padding-top:20px"><div class="wrap"><h2>Kết quả lô 05/2026 (hạn dùng 05/2028)</h2><div class="tw" style="margin-top:16px"><table class="t"><tr><th>Sản phẩm</th><th>Mức cam kết</th><th>Kết quả đo</th></tr>{tr}</table></div>
<p class="mut sm">Kết quả chỉ thuộc lô 05/2026. Hàng của lô khác có phiếu riêng. Một nhúm bột 1 gam từ 100 tỷ con men đã đông gấp khoảng 12 lần số người trên trái đất.</p>
<p>Anh chị cần bản phiếu đầy đủ (COA là giấy ghi kết quả kiểm tra chất lượng của một lô hàng), Việt An gửi kèm báo giá hoặc khi giao hàng.</p></div></section>{form_block()}"""
    write("/kiem-nghiem/", s + footer())


def page_contact():
    ld = dict(ORG, **{"@type": "Organization", "address": {"@type": "PostalAddress", "streetAddress": "Số 56, ngõ 230 Hoàng Long, xã Thuận An", "addressLocality": "Hà Nội", "addressCountry": "VN"}})
    s = head("Liên hệ Việt An", "Liên hệ Công ty Cổ phần Việt An Livestock & Pet: điện thoại, Zalo, email, trụ sở.", "/lien-he/", f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>') + header("/lien-he/")
    s += ph("Liên hệ Việt An", "Gọi hoặc nhắn Zalo để kỹ thuật tính liều và báo giá theo trại, ao, vườn của anh chị.", "Liên hệ")
    q = "https://www.google.com/maps/search/?api=1&query=" + SITE["address"].replace(" ", "+")
    s += f"""<section class="sec" style="padding-top:20px"><div class="wrap" style="max-width:820px"><div class="box"><h2>{e(SITE["company"])}</h2><ul><li>Mã số doanh nghiệp: {e(SITE["tax_id"])}</li><li>Trụ sở: {e(SITE["address"])} · <a href="{e(q)}" rel="noopener">Xem bản đồ</a></li><li>Điện thoại / Zalo: <a href="tel:{e(SITE["hotline"].replace(" ", ""))}">{e(SITE["hotline"])}</a></li><li>Email: <a href="mailto:{e(SITE["email"])}">{e(SITE["email"])}</a></li></ul><div class="btns">{contact_links()}</div></div></div></section>{form_block()}"""
    write("/lien-he/", s + footer())


def page_env():
    prods = [p for p in PRODUCTS if p["slug"] in ("bacillus-licheniformis", "bacillus-subtilis")]
    s = head("Vi sinh ủ phân, ủ phụ phẩm, giảm mùi chuồng trại – Việt An", "Vi sinh có lợi hỗ trợ ủ phân chuồng, ủ phụ phẩm, góp phần giảm mùi và khép kín vòng tuần hoàn tại trang trại.", "/moi-truong/") + header("/moi-truong/")
    s += ph("Vi sinh ủ phân, ủ phụ phẩm, giảm mùi chuồng trại", "Phân chuồng, bã đậu, đầu cá, thân chuối đều có thể trở lại nuôi đất. Vi sinh có lợi hỗ trợ quá trình ủ, góp phần khép kín vòng tuần hoàn ngay tại trang trại.", "Môi trường")
    s += f"""<section class="sec"><div class="wrap"><h2>Anh chị đang cần gì?</h2><div class="needs" style="margin-top:16px"><div class="need"><b>Ủ phân bò, gà, heo</b><span>Hỗ trợ nhanh hoai mục, góp phần giảm mùi hôi.</span></div><div class="need"><b>Ủ đạm cá, dịch chuối, đậu tương</b><span>Tận dụng đồ bỏ đi làm nguồn dinh dưỡng hữu cơ.</span></div></div>
<p class="mut" style="margin-top:16px">Công thức ủ từng loại (bao nhiêu gam men, mấy ngày): kỹ thuật Việt An gửi kèm báo giá, tính theo lượng nguyên liệu của anh chị.</p></div></section>
<section class="sec alt"><div class="wrap"><h2>Sản phẩm thường dùng để ủ</h2><div class="grid" style="margin-top:16px">{''.join(card(p) for p in prods)}</div></div></section>{form_block()}"""
    write("/moi-truong/", s + footer())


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
    for n in ("dilvang-tdl-lam-viec-nha-may", "dilvang-doi-che-vang"):  # ảnh câu chuyện, dùng chung với thucduonglanh.vn
        shutil.copy(HERE.parent / "assets" / "uploads" / "cau-chuyen" / f"{n}.webp", OUT / "assets")
    page_home(); page_products(); page_privacy(); page_404(); page_about(); page_coa(); page_contact(); page_env(); page_kt_index()
    for i, a in enumerate(KT): page_kt(a, i)
    for p in PRODUCTS: page_product(p)
    for sg in SEGS: page_seg(sg)
    paths = ["/", "/san-pham/", "/gioi-thieu/", "/kiem-nghiem/", "/lien-he/", "/moi-truong/", "/kien-thuc/"] + [f"/kien-thuc/{a['slug']}/" for a in KT] + [f"/{s['key']}/" for s in SEGS] + [f"/san-pham/{p['slug']}/" for p in PRODUCTS] + ["/chinh-sach-bao-mat/"]
    today = date.today().isoformat()
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{DOMAIN}{u}</loc><lastmod>{today}</lastmod></url>" for u in paths) + "</urlset>", "utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {DOMAIN}/sitemap.xml\n", "utf-8")
    (OUT / "llms.txt").write_text(f"# Việt An (vietanbio.vn)\n> Phân phối men vi sinh nhập khẩu cho chăn nuôi, thủy sản, trồng trọt và xử lý phụ phẩm. {SITE['company']}, MST {SITE['tax_id']}.\n\n## Cố vấn chuyên môn\n- [{ADV['name']}]({DOMAIN}{ADV['path']}): giảng viên cao cấp Bộ môn Ngoại sản, Khoa Thú y, Học viện Nông nghiệp Việt Nam; cố vấn chuyên môn của Việt An.\n\n## Kiến thức\n" + "".join(f"- [{a['title']}]({DOMAIN}/kien-thuc/{a['slug']}/): {a['desc']}\n" for a in KT) + f"\n## Trang chính\n- [Giới thiệu]({DOMAIN}/gioi-thieu/)\n- [Sản phẩm]({DOMAIN}/san-pham/)\n- [Kiểm nghiệm]({DOMAIN}/kiem-nghiem/)\n- [Liên hệ]({DOMAIN}/lien-he/)\n", "utf-8")
    print(f"✅ vietanbio.vn: {len(paths) + 1} trang → {OUT}")


VER = "0"
if __name__ == "__main__":
    main()
