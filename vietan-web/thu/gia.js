// Thử giao diện /admin ngay trong trình duyệt: mọi lệnh gọi máy chủ được trả lời tại chỗ, không gửi đi đâu, tải lại trang là mất. Chỉ có ở bản xem thử.
import { SEED, docInfo, docKeys, valueOf, check, diff, data, segList } from '../src/store.js';
import { site } from '../src/render.js';
import { clean, lead } from '../src/blocks.js';
const Q = new URLSearchParams(location.search), over = {}, meta = {}, lich = []; let rev = 1, posts = SEED.map((p, i) => ({ ...p, id: i + 1, ver: 1, by_name: 'Việt An', at: Date.now() })), n = 10; const U = { name: 'Bạn thử', role: 'Quản lý', ql: Q.get('ql') !== '0', gia: Q.get('gia') !== '0' && Q.get('ql') !== '0', va: '' }, now = () => Date.now();
const P = id => posts.find(p => p.id === id), S = o => site(data(o || over), { ver: '1', rev, posts: posts.filter(p => p.st === 'dang') }), anh = {};
const A = {
  boot: () => ({ user: U, segs: segList(), posts: posts.map(p => ({ ...p })), demo: 1, products: data(over).products.map(p => ({ k: 'p:' + p.slug, slug: p.slug, name: p.name, price: p.price, crm: p.slug === 'beta-glucan-20' ? 140000 : undefined, show: !!p.show_price, hidden: !!p.hidden, unit: p.unit, short: p.short })), docs: docKeys().filter(k => !k.startsWith('p:')).map(k => ({ k, name: docInfo(k).name, path: docInfo(k).path, ...(meta[k] || {}) })) }),
  doc: d => { const i = docInfo(d.k), m = meta[d.k] || { ver: 0, by: '', at: 0 }; return { k: d.k, name: i.name, path: i.path, head: i.head, fields: i.fields, v: valueOf(i, over[d.k]), unit: i.base.unit, ...m }; },
  doc_luu: d => { const i = docInfo(d.k), cu = valueOf(i, over[d.k]), { v, err } = check(i, d.v); if (Object.keys(err).length) return { ok: false, error: 'Chưa lưu: ' + Object.values(err)[0] + '.', err }; if (/giảm \d+%/.test(JSON.stringify(v))) return { ok: false, error: 'Chưa lưu: có câu không đăng được.', soi: [{ cam: 1, m: 'Có mức giảm giá theo số lượng.', q: 'ví dụ' }] }; if (!d.dongbo && JSON.stringify(v) === JSON.stringify(cu)) return { khong: 1, v }; lich.unshift({ id: ++n, k: d.k, v: cu, note: i.fields.filter(([f]) => JSON.stringify(cu[f]) !== JSON.stringify(v[f])).map(f => f[1]).join(', '), by_name: U.name, at: now() }); over[d.k] = diff(i, v); meta[d.k] = { ver: ((meta[d.k] || {}).ver || 0) + 1, by: U.name, at: now() }; rev++; return { v, rev, ...meta[d.k], crm: d.dongbo || v.price !== cu.price ? 1 : undefined }; },
  xem: d => d.k ? { html: S({ ...over, [d.k]: { ...over[d.k], ...check(docInfo(d.k), d.v).v } }).page(docInfo(d.k).path) } : { html: S().post({ ...d.p, slug: 'xem', body: clean(d.p.body), at: now(), day: d.p.day || '2026-12-30' }) },
  post: d => ({ p: { ...P(d.id) } }), post_st: d => { const p = P(d.id); p.st = { go: 'nhap', xoa: 'xoa', lai: 'nhap' }[d.op]; p.ver++; rev++; return { p: { ...p }, rev }; },
  post_luu: d => { const x = d.p; if (!x.title) return { ok: false, error: 'Chưa lưu: chưa có tiêu đề.', err: { title: 'Chưa có tiêu đề' } }; let p = P(x.id); if (!p) posts.push(p = { id: ++n, ver: 0, slug: 'bai-thu-' + n }); Object.assign(p, x, { id: p.id, slug: p.slug, body: clean(x.body), st: d.st, ver: p.ver + 1, by_name: U.name, at: now(), day: x.day || '2026-12-30' }); p.sum = p.sum || lead(p.body); rev++; window.BAI = p; return { p: JSON.parse(JSON.stringify(p)), rev }; },
  lich: d => ({ list: lich.filter(l => l.k === d.k) }), lich_xem: d => ({ v: lich.find(l => l.id === d.id).v }), logout: () => ({}), login: () => ({}), verify: () => ({})
};
const that = window.fetch;
window.fetch = async (u, o = {}) => {
  const m = /^\/admin\/api\/(\w+)/.exec(u); await new Promise(r => setTimeout(r, 150));
  if (m && m[1] === 'anh') { const id = String(++n).padStart(16, '0'), src = '/anh/' + id + '.webp'; anh[src] = URL.createObjectURL(o.body); return Response.json({ ok: true, src, w: o.headers['X-W'], h: o.headers['X-H'] }); }
  if (m) { if (Q.get('matmang') === '1' && /luu/.test(m[1])) throw new Error('mạng'); return Response.json(Object.assign({ ok: true }, A[m[1]](JSON.parse(o.body)))); }
  const p = String(u).split('?')[0], b = posts.find(x => x.st === 'dang' && p === `/kien-thuc/${x.slug}/`); return new Response(b ? S().post(b) : S().page(p) || '');
};
new MutationObserver(() => document.querySelectorAll('img').forEach(i => { const s = i.getAttribute('src'); if (anh[s]) { i.dataset.that = s; i.src = anh[s]; } })).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
const s = document.createElement('script'); s.src = '/admin/app.js'; document.body.append(s);
