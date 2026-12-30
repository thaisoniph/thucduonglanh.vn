// Dữ liệu web: bản mặc định trong data/*.json + brands/vietan.json (giá, quy cách), phủ thêm phần nhân sự sửa ở /admin (D1 "vietan-web").
// D1 chỉ lưu đúng những ô đã sửa, nên ô chưa ai đụng vẫn theo tệp trong repo. Ô nào đã sửa ở /admin thì bản trong D1 thắng, sửa tệp không có tác dụng.
import SITE from '../data/site.json' with { type: 'json' };
import INFO from '../data/products.json' with { type: 'json' };
import SEGS from '../data/segments.json' with { type: 'json' };
import FAQ from '../data/faq.json' with { type: 'json' };
import COA from '../data/coa.json' with { type: 'json' };
import ABOUT from '../data/about.json' with { type: 'json' };
import KT from '../data/kien-thuc.json' with { type: 'json' };
import BRAND from '../../brands/vietan.json' with { type: 'json' };
import { clean } from './blocks.js';

const GROUP_KEYS = INFO.groups.map(g => g.key), pick = o => { const r = Object.assign({}, o); delete r._note; return r; };
const BASE = BRAND.cfg.products.map(p => { const i = INFO.items[p.slug] || {}; return Object.assign({ seg: [], group: 'other', short: '', uses: [], dose: [], spec: '', pack: '' }, { name: p.name, slug: p.slug, unit: p.unit || 'kg', variants: p.variants }, i, { price: i.web_price || p.price || 0 }); })
  .sort((a, b) => (a.top || 99) - (b.top || 99) || GROUP_KEYS.indexOf(a.group) - GROUP_KEYS.indexOf(b.group));

/* ---------- các ô sửa được. Kiểu: text · area · tel · zalo · email · url · money · bool · lines · pairs · table · rows · blocks · segs. more = nằm trong "Xem thêm", gia = chỉ Quản lý trở lên */
const F = {
  site: [
    ['hotline', 'Số điện thoại', 'tel', { req: 1, help: 'Hiện ở nút Gọi, chân trang và trang Liên hệ' }], ['zalo', 'Số Zalo', 'zalo', { help: 'Để trống thì web ẩn nút Zalo' }], ['email', 'Email', 'email', { req: 1 }], ['address', 'Địa chỉ', 'text', { req: 1 }],
    ['facebook', 'Link Facebook', 'url', { help: 'Để trống thì web ẩn' }], ['tiktok', 'Link TikTok', 'url', { help: 'Để trống thì web ẩn' }],
    ['hero_title', 'Câu lớn ở trang chủ', 'text', { req: 1, max: 80 }], ['hero_sub', 'Câu giới thiệu dưới câu lớn', 'area', { req: 1, max: 260 }], ['tagline', 'Câu ở chân trang', 'text', { req: 1, max: 120, more: 1 }]],
  faq: [['list', 'Câu hỏi thường gặp', 'pairs', { a: 'Câu hỏi', b: 'Trả lời', add: 'Thêm câu hỏi' }]],
  coa: [['lot', 'Số lô', 'text', { req: 1, max: 30, help: 'Ví dụ 05/2026' }], ['exp', 'Hạn dùng', 'text', { req: 1, max: 30, help: 'Ví dụ 05/2028' }],
    ['rows', 'Kết quả từng sản phẩm', 'rows', { cols: [['name', 'Sản phẩm'], ['min', 'Mức cam kết'], ['res', 'Kết quả đo, ghi ở trang Kiểm nghiệm'], ['short', 'Ghi ngắn, ở trang chủ và trang sản phẩm']], prod: 1, add: 'Thêm sản phẩm' }]],
  about: [['title', 'Tiêu đề câu chuyện', 'text', { req: 1, max: 120 }], ['story', 'Câu chuyện thương hiệu', 'blocks', { req: 1 }], ['today', 'Việt An hôm nay', 'lines', { help: 'Mỗi dòng là một đoạn', more: 1 }], ['steps', 'Cột mốc', 'pairs', { a: 'Thời gian', b: 'Việc đã làm', add: 'Thêm cột mốc', more: 1 }]],
  seg: [['title', 'Tiêu đề trang', 'text', { req: 1, max: 100 }], ['lead', 'Câu giới thiệu', 'area', { req: 1, max: 300 }], ['needs', 'Khách đang cần gì', 'pairs', { a: 'Nhu cầu', b: 'Việt An có gì', add: 'Thêm nhu cầu' }],
    ['dose', 'Bảng liều tham khảo', 'table', { more: 1, add: 'Thêm dòng', help: 'Chỉ ghi liều theo tài liệu nhà sản xuất' }], ['tips', 'Lưu ý khi dùng', 'lines', { more: 1, help: 'Mỗi dòng là một lưu ý' }]],
  p: [['price', 'Giá bán', 'money', { gia: 1, req: 1 }], ['list_price', 'Giá niêm yết', 'money', { gia: 1, help: 'Cao hơn giá bán thì web gạch ngang. Để trống thì không hiện' }], ['show_price', 'Hiện giá trên web', 'bool', { gia: 1, help: 'Tắt thì web ghi "Liên hệ báo giá"' }],
    ['short', 'Mô tả ngắn', 'area', { req: 1, max: 240 }], ['uses', 'Dùng để làm gì', 'lines', { help: 'Mỗi dòng là một ý' }], ['dose', 'Liều tham khảo', 'lines', { help: 'Mỗi dòng là một ý. Chỉ ghi liều theo tài liệu nhà sản xuất' }],
    ['spec', 'Mật độ, hàm lượng', 'text', { max: 60, more: 1 }], ['pack', 'Quy cách đóng gói', 'text', { max: 160, more: 1 }], ['seg', 'Hiện ở trang nhóm khách', 'segs', { more: 1 }], ['hidden', 'Ẩn sản phẩm khỏi web', 'bool', { more: 1, help: 'CRM vẫn bán bình thường' }]]
};
const SEG = SEGS.list, NAME = { site: ['Liên hệ và trang chủ', '/'], faq: ['Câu hỏi thường gặp', '/'], coa: ['Phiếu kiểm nghiệm', '/kiem-nghiem/'], about: ['Trang Giới thiệu', '/gioi-thieu/'] };

/** Mô tả 1 mục sửa được: { k, name, path, fields, base }. null = không có mục này. */
export function docInfo(k) {
  if (Object.hasOwn(NAME, k)) return { k, name: NAME[k][0], path: NAME[k][1], fields: F[k], base: { site: SITE, faq: FAQ, coa: COA, about: ABOUT }[k] };
  const [t, s] = String(k).split(':');
  if (t === 'seg') { const b = SEG.find(x => x.key === s); return b ? { k, name: 'Trang ' + b.name, path: `/${s}/`, fields: b.dose ? F.seg : F.seg.filter(f => !/^(dose|tips)$/.test(f[0])), base: b, head: b.dose_head } : null; }
  if (t === 'p') { const b = BASE.find(x => x.slug === s); return b ? { k, name: b.name, path: `/san-pham/${s}/`, fields: F.p, base: b } : null; }
  return null;
}
export const docKeys = () => ['site', 'faq', 'coa', 'about', ...SEG.map(s => 'seg:' + s.key), ...BASE.map(p => 'p:' + p.slug)];
export const segList = () => SEG.slice(0, 3).concat(SEG.slice(3)).map(s => [s.key, s.name]);
export function valueOf(info, over) { const o = {}; info.fields.forEach(([f, , type]) => { const v = over && f in over ? over[f] : info.base[f]; o[f] = type === 'bool' ? !!v : type === 'money' ? v || 0 : v !== undefined ? v : /^(lines|pairs|table|rows|blocks|segs)$/.test(type) ? [] : ''; }); return o; }

/* ---------- kiểm và dọn dữ liệu gửi lên */
const line = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const area = (s, n) => String(s ?? '').replace(/\r/g, '').replace(/\n{2,}/g, '\n').trim().slice(0, n);
const T = {
  text: (v, o) => line(v, o.max || 200), area: (v, o) => area(v, o.max || 2000), bool: v => !!v,
  tel: (v, o, bad) => { const s = line(v, 30), n = s.replace(/\D/g, ''); if (s && !/^(0\d{9,10}|84\d{9,10}|1[89]00\d{4,6})$/.test(n)) bad('Số điện thoại chưa đúng'); return s; },
  zalo: (v, o, bad) => { const n = String(v ?? '').replace(/\D/g, '').replace(/^84/, '0'); if (n && !/^0\d{9}$/.test(n)) bad('Số Zalo phải có 10 số, bắt đầu bằng 0'); return n; },
  email: (v, o, bad) => { const s = line(v, 120); if (s && !/^[^@\s"<>]+@[^@\s"<>]+\.[a-z]{2,}$/i.test(s)) bad('Email chưa đúng'); return s; },
  url: (v, o, bad) => { const s = String(v ?? '').trim(); if (s && !/^https:\/\/[^\s"<>]+$/i.test(s)) bad('Link phải bắt đầu bằng https://'); return s.slice(0, 300); },
  money: (v, o, bad) => { if (v === '' || v == null) return o.req ? (bad('Chưa ghi giá'), 0) : 0; const n = Number(String(v).replace(/[^\d]/g, '')); if (n && (n < 1000 || n > 5e7)) bad('Giá phải từ 1.000đ đến 50.000.000đ'); if (o.req && !n) bad('Chưa ghi giá'); return n; },
  lines: v => (Array.isArray(v) ? v : String(v ?? '').split('\n')).map(x => line(x, 800)).filter(Boolean).slice(0, 40),
  pairs: (v, o, bad) => (Array.isArray(v) ? v : []).slice(0, 60).map(r => [line(r && r[0], 200), line(r && r[1], 1500)]).filter(r => { if (!r[0] !== !r[1]) bad((r[0] ? 'Thiếu ' + o.b : 'Thiếu ' + o.a) + ' ở mục "' + (r[0] || r[1]).slice(0, 40) + '"'); return r[0] && r[1]; }),
  table: (v, o, bad, info) => { const n = info.head.length; return (Array.isArray(v) ? v : []).slice(0, 60).map(r => Array.from({ length: n }, (_, i) => line(r && r[i], 300))).filter(r => r.some(Boolean)); },
  rows: (v, o, bad) => (Array.isArray(v) ? v : []).slice(0, 40).map(r => { const x = { slug: BASE.some(p => p.slug === (r && r.slug)) ? r.slug : '' }; o.cols.forEach(([c]) => { x[c] = line(r && r[c], 160); }); return x; }).filter(x => { if (!x.name && (x.res || x.short || x.min)) bad('Có dòng thiếu tên sản phẩm'); return x.name; }),
  blocks: v => clean(v), segs: (v, o, bad, info) => { const L = SEG.map(s => s.key).filter(k => Array.isArray(v) && v.includes(k)), b = info.base.seg; return L.length === b.length && b.every(k => L.includes(k)) ? b : L; } // không đổi nhóm thì giữ thứ tự cũ (nhóm đầu là nhóm chính)
};
/** Trả { v, err: {ô: lỗi} }; v chỉ có các ô của mục này. */
export function check(info, val) {
  const v = {}, err = {};
  info.fields.forEach(([f, label, type, o = {}]) => {
    const bad = m => { if (!err[f]) err[f] = m; }; v[f] = T[type]((val || {})[f], o, bad, info);
    if (o.req && !err[f] && (v[f] === '' || (Array.isArray(v[f]) && !v[f].length))) bad('Chưa ghi ' + label.toLowerCase());
  });
  if (info.k.startsWith('p:') && !v.seg.length) err.seg = 'Chọn ít nhất 1 nhóm khách';
  return { v, err };
}
/** Chỉ giữ ô khác bản mặc định. */
export function diff(info, v) { const o = {}; info.fields.forEach(([f, , type]) => { const b = info.base[f], same = type === 'bool' ? !!b === v[f] : JSON.stringify(b === undefined ? (type === 'money' ? 0 : '') : b) === JSON.stringify(v[f]); if (!same) o[f] = v[f]; }); return o; }

/** Ghép bản mặc định với phần đã sửa → dữ liệu cho render.js. */
export function data(over = {}) {
  const O = k => over[k] || {};
  return { site: Object.assign(pick(SITE), O('site')), groups: Object.fromEntries(INFO.groups.map(g => [g.key, g.name])), faq: O('faq').list || FAQ.list, coa: Object.assign(pick(COA), O('coa')), about: Object.assign(pick(ABOUT), O('about')),
    segs: SEG.map(s => Object.assign({}, s, O('seg:' + s.key))), products: BASE.map(p => Object.assign({}, p, O('p:' + p.slug))) };
}

/* ---------- bài trong repo (data/kien-thuc.json): lần đầu được chép vào D1, từ đó sửa ở /admin. Thêm bài mới vào tệp thì web tự chép thêm; sửa bài cũ trong tệp không có tác dụng. */
const X = x => [{ x: String(x) }];
export const SEED = KT.articles.map((a, i) => ({ slug: a.slug, title: a.title, sum: a.desc, lead: a.lead || '', note: a.note || '', credit: a.credit || '', cover: '', cat: a.cat || 'chung', prods: [], day: a.day || '2026-12-30', st: 'dang', id: -i,
  body: clean([...(a.blocks || []).flatMap(b => [b.h && { t: 'h2', s: X(b.h) }, b.p && { t: 'p', s: X(b.p) }, b.ul && { t: 'ul', i: b.ul.map(X) }, b.ol && { t: 'ol', i: b.ol.map(X) }].filter(Boolean)), ...(a.faq || []).flatMap(([q, r]) => [{ t: 'h3', s: X(q) }, { t: 'p', s: X(r) }])]) }));

/* ---------- D1 */
const SQL = [
  'CREATE TABLE IF NOT EXISTS doc (k TEXT PRIMARY KEY, v TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 1, by_name TEXT DEFAULT \'\', at INTEGER)',
  "CREATE TABLE IF NOT EXISTS post (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, st TEXT NOT NULL DEFAULT 'nhap', title TEXT NOT NULL, sum TEXT DEFAULT '', lead TEXT DEFAULT '', note TEXT DEFAULT '', credit TEXT DEFAULT '', cover TEXT DEFAULT '', cat TEXT DEFAULT 'chung', prods TEXT DEFAULT '[]', body TEXT DEFAULT '[]', day TEXT, ver INTEGER NOT NULL DEFAULT 1, by_name TEXT DEFAULT '', at INTEGER, pub_at INTEGER)",
  'CREATE TABLE IF NOT EXISTS anh (id TEXT PRIMARY KEY, mime TEXT, w INTEGER, h INTEGER, n INTEGER, by_name TEXT, at INTEGER, b BLOB)',
  'CREATE TABLE IF NOT EXISTS lich (id INTEGER PRIMARY KEY AUTOINCREMENT, k TEXT NOT NULL, v TEXT, note TEXT, by_name TEXT, at INTEGER)',
  'CREATE INDEX IF NOT EXISTS lich_k ON lich (k, id)', 'CREATE INDEX IF NOT EXISTS post_st ON post (st, day)'
];
let ready = null;
export async function schema(db) {
  if (ready === db) return; await db.batch(SQL.map(s => db.prepare(s)));
  const cot = new Set((await db.prepare('PRAGMA table_info(post)').all()).results.map(r => r.name)), thieu = ['lead', 'note', 'credit'].filter(c => !cot.has(c)); if (thieu.length) await db.batch(thieu.map(c => db.prepare('ALTER TABLE post ADD COLUMN ' + c + " TEXT DEFAULT ''"))); // bảng tạo từ bản cũ: thêm cột mới
  const co = new Set((await db.prepare('SELECT slug FROM post').all()).results.map(r => r.slug)), moi = SEED.filter(p => !co.has(p.slug)).reverse(), now = Date.now(); // chép ngược để bài đầu tệp đứng đầu danh sách
  if (moi.length) await db.batch([...moi.map(p => db.prepare("INSERT OR IGNORE INTO post (slug, st, title, sum, lead, note, credit, cat, body, day, by_name, at, pub_at) VALUES (?, 'dang', ?, ?, ?, ?, ?, ?, ?, ?, 'Việt An', ?, ?)").bind(p.slug, p.title, p.sum, p.lead, p.note, p.credit, p.cat, JSON.stringify(p.body), p.day, now, now)), bump(db)]);
  ready = db;
}
const J = (s, d) => { try { return JSON.parse(s); } catch (x) { return d; } };
export const postRow = r => r && Object.assign({}, r, { prods: J(r.prods, []), body: r.body === undefined ? undefined : J(r.body, []) });
/** Tất cả những gì cần để dựng web: phần đã sửa, số lần sửa (rev), danh sách bài đang đăng (không kèm nội dung). */
export async function load(db) {
  await schema(db);
  const [d, p] = await db.batch([db.prepare('SELECT k, v, ver, by_name, at FROM doc'), db.prepare("SELECT id, slug, title, sum, cover, cat, prods, day, at FROM post WHERE st = 'dang' ORDER BY day DESC, id DESC LIMIT 500")]);
  const over = {}, meta = {}; let rev = 0;
  d.results.forEach(r => { if (r.k === '_rev') rev = r.ver; else { over[r.k] = J(r.v, {}); meta[r.k] = { ver: r.ver, by: r.by_name, at: r.at }; } });
  return { over, meta, rev, posts: p.results.map(postRow) };
}
export const bump = db => db.prepare("INSERT INTO doc (k, v, ver) VALUES ('_rev', '', 1) ON CONFLICT(k) DO UPDATE SET ver = ver + 1");
export const logSt = (db, k, v, note, by, at) => db.prepare('INSERT INTO lich (k, v, note, by_name, at) VALUES (?, ?, ?, ?, ?)').bind(k, JSON.stringify(v), note, by, at);
export const trimSt = (db, k) => db.prepare('DELETE FROM lich WHERE k = ?1 AND id NOT IN (SELECT id FROM lich WHERE k = ?1 ORDER BY id DESC LIMIT 40)').bind(k);
export const revOf = async db => ((await db.prepare("SELECT ver FROM doc WHERE k = '_rev'").first()) || { ver: 0 }).ver;
