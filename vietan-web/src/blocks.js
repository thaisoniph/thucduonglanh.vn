// Nội dung bài viết lưu thành danh sách khối, không lưu HTML: chữ nào cũng được mã hoá lúc dựng trang nên không ai chèn được mã lạ vào web.
// Khối: {t:'p'|'h2'|'h3'|'q', s:[đoạn]} · {t:'ul'|'ol', i:[[đoạn],…]} · {t:'img', src, cap, w, h} · {t:'tb', r:[[[đoạn],…],…]}. Đoạn = {x:chữ, b?, i?, a?:link}.
export const e = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const HREF = /^(https?:\/\/[^\s"<>]+|\/(?!\/)[^\s"<>]*|#[\w-]*|tel:[\d+]+|mailto:[^\s"<>]+)$/i;
export const IMG = /^\/(anh\/[a-f0-9]{16}\.(webp|jpg|png)|assets\/[\w-]+\.(webp|jpg|png))$/;
const TEXT = { p: 1, h2: 1, h3: 1, q: 1 };

function runs(a) {
  const out = []; let n = 0;
  for (const r of Array.isArray(a) ? a.slice(0, 400) : []) {
    const x = String((r && r.x) ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' '); if (!x) continue;
    const o = { x }; if (r.b) o.b = 1; if (r.i) o.i = 1; if (r.a && HREF.test(String(r.a).trim())) o.a = String(r.a).trim();
    out.push(o); if ((n += x.length) > 20000) break;
  }
  return out;
}
/** Dọn nội dung trình duyệt gửi lên: chỉ giữ đúng các khối ở trên, bỏ mọi thứ khác. */
export function clean(list) {
  const out = [];
  for (const b of Array.isArray(list) ? list.slice(0, 600) : []) {
    if (!b) continue;
    if (TEXT[b.t]) { const s = runs(b.s); if (s.some(r => r.x.trim())) out.push({ t: b.t, s }); }
    else if (b.t === 'ul' || b.t === 'ol') { const i = (Array.isArray(b.i) ? b.i : []).slice(0, 200).map(runs).filter(s => s.some(r => r.x.trim())); if (i.length) out.push({ t: b.t, i }); }
    else if (b.t === 'img') { if (IMG.test(b.src)) out.push({ t: 'img', src: b.src, cap: String(b.cap || '').trim().slice(0, 300), w: Math.round(+b.w) || 1200, h: Math.round(+b.h) || 900 }); }
    else if (b.t === 'tb') { const r = (Array.isArray(b.r) ? b.r : []).slice(0, 100).map(x => (Array.isArray(x) ? x : []).slice(0, 12).map(runs)).filter(x => x.some(c => c.length)); if (r.length) out.push({ t: 'tb', r }); }
  }
  return out;
}
const inline = s => s.map(r => {
  let h = e(r.x).replace(/\n/g, '<br>'); if (r.b) h = `<b>${h}</b>`; if (r.i) h = `<i>${h}</i>`;
  return r.a ? `<a href="${e(r.a)}"${/^https?:/i.test(r.a) && !/^https:\/\/(www\.)?vietanbio\.vn(\/|$)/i.test(r.a) ? ' target="_blank" rel="noopener"' : ''}>${h}</a>` : h;
}).join('');
/** Tiêu đề nhỏ kết thúc bằng dấu hỏi + các đoạn ngay dưới = 1 câu hỏi đáp: web hiện thành khung hỏi đáp, Google đọc được. Từ 2 câu trở lên mới tính. */
export function hoiDap(list) {
  const L = clean(list), out = [], j = s => s.map(r => r.x).join('').trim();
  L.forEach((b, k) => { if (b.t !== 'h3' || !/\?$/.test(j(b.s))) return; const a = []; for (let i = k + 1; L[i] && L[i].t === 'p'; i++) a.push(L[i]); if (a.length) out.push([j(b.s), a.map(x => j(x.s)).join('\n'), k, a.length]); });
  return out.length > 1 ? out : [];
}
export function html(list, coHoiDap) {
  const L0 = clean(list), qa = coHoiDap ? hoiDap(L0) : [];
  if (qa.length) { const o = []; let n = 0; for (let k = 0; k < L0.length; k++) { const q = qa.find(x => x[2] === k); if (!q) { o.push(html([L0[k]])); continue; } o.push(`<details class="qa" open><summary>${++n}. ${inline(L0[k].s)}</summary>${L0.slice(k + 1, k + 1 + q[3]).map(x => `<p>${inline(x.s)}</p>`).join('')}</details>`); k += q[3]; } return o.join(''); }
  return clean(list).map(b => {
    if (b.t === 'q') return `<blockquote>${inline(b.s)}</blockquote>`;
    if (TEXT[b.t]) return `<${b.t}>${inline(b.s)}</${b.t}>`;
    if (b.t === 'img') return `<figure><img src="${e(b.src)}" alt="${e(b.cap)}" width="${b.w}" height="${b.h}" loading="lazy">${b.cap ? `<figcaption>${e(b.cap)}</figcaption>` : ''}</figure>`;
    if (b.t === 'tb') return `<div class="tw"><table class="t">${b.r.map((r, k) => `<tr>${r.map(c => k ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`).join('')}</tr>`).join('')}</table></div>`;
    return `<${b.t}>${b.i.map(s => `<li>${inline(s)}</li>`).join('')}</${b.t}>`;
  }).join('');
}
/** Chữ thuần của bài (để tự lấy mô tả ngắn, đếm chữ, dò câu cần xem lại). */
export function text(list) {
  const j = s => s.map(r => r.x).join('');
  return clean(list).map(b => b.t === 'img' ? b.cap : b.t === 'tb' ? b.r.map(r => r.map(j).join(' · ')).join('\n') : b.i ? b.i.map(j).join('\n') : j(b.s)).filter(Boolean).join('\n');
}
/** Mô tả ngắn lấy từ đoạn văn đầu, cắt gọn ở chỗ hết câu hoặc hết chữ. */
export function lead(list, n = 160) {
  const p = clean(list).find(b => b.t === 'p'), s = p ? p.s.map(r => r.x).join('').replace(/\s+/g, ' ').trim() : ''; if (s.length <= n) return s;
  const c = s.slice(0, n), d = c.lastIndexOf('. '); return d > 60 ? c.slice(0, d + 1) : c.slice(0, c.lastIndexOf(' ')) + '…';
}
