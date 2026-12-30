// Worker vietanbio.vn: trang công khai dựng tại chỗ (render.js), ảnh bài viết /anh/…, trang quản trị /admin (admin.js). Tệp tĩnh /assets, /admin/*.js do Cloudflare trả thẳng.
import { site } from './render.js';
import { data, load, schema, SEED } from './store.js';
import { adminRoute } from './admin.js';

const HTML = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
let last = null; // lần đọc D1 thành công gần nhất: D1 trục trặc thì web vẫn chạy bằng bản này

async function view(env) {
  try { last = await load(env.DB); } catch (x) { console.error('D1', x && x.message); if (!last) { const d = data(); d.site.show_prices = false; return site(d, { ver: env.ASSET_V, posts: SEED }); } } // chưa đọc được lần nào: không hiện giá để khỏi hiện giá cũ
  return site(data(last.over), { ver: env.ASSET_V, rev: last.rev, posts: last.posts });
}
async function image(env, id, req, ctx) {
  const key = new Request(new URL(req.url).origin + '/anh/' + id), c = await caches.default.match(key); if (c) return c;
  await schema(env.DB); const r = await env.DB.prepare('SELECT mime, b FROM anh WHERE id = ?').bind(id).first(); if (!r) return null;
  const out = new Response(new Uint8Array(r.b), { headers: { 'Content-Type': r.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } });
  ctx.waitUntil(caches.default.put(key, out.clone())); return out;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === '/admin' || p.startsWith('/admin/')) return await adminRoute(req, env, ctx, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405 });
      const m = /^\/anh\/([a-f0-9]{16})\.(webp|jpg|png)$/.exec(p);
      if (m) return await image(env, m[1], req, ctx) || new Response('', { status: 404 });
      if (p !== '/' && !p.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(p)) return new Response(null, { status: 301, headers: { Location: p.replace(/^\/{2,}/, '/') + '/' + url.search } });
      const S = await view(env);
      if (p === '/robots.txt') return new Response(env.DEMO_HASH ? 'User-agent: *\nDisallow: /\n' : S.robots(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      if (p === '/llms.txt') return new Response(S.llms(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      if (p === '/sitemap.xml') return new Response(S.sitemap(), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
      let h = S.page(p);
      const b = !h && /^\/kien-thuc\/([a-z0-9-]+)\/$/.exec(p);
      if (b) {
        let r = null; try { r = await env.DB.prepare("SELECT * FROM post WHERE slug = ? AND st = 'dang'").bind(b[1]).first(); } catch (x) { if (last) throw x; }
        const g = !r && !last && SEED.find(z => z.slug === b[1]); // chưa đọc được D1 lần nào: mở bản gốc trong mã
        if (g) h = S.post(g); else if (r) h = S.post(Object.assign(r, { prods: JSON.parse(r.prods || '[]'), body: JSON.parse(r.body || '[]') }));
      }
      return new Response(h || S.notFound(), { status: h ? 200 : 404, headers: env.DEMO_HASH ? Object.assign({ 'X-Robots-Tag': 'noindex' }, HTML) : HTML });
    } catch (x) {
      console.error('web', x && x.stack || x);
      return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:18px system-ui;padding:40px 20px">Web đang bận, anh chị tải lại sau ít phút giúp Việt An nhé.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '30' } });
    }
  }
};
