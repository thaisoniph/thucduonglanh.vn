/** 📇 Tệp nhắc lại (04/12/2026, khoá Topmax 10X): người để số nhận quà trên web, CÓ TÍCH ô đồng ý nhận tin ưu đãi (ô không tích sẵn, Luật 91/2025),
 * mà chưa mua → Quản trị tải file CSV lên Facebook làm Đối tượng tuỳ chỉnh, chạy quảng cáo nhắc lại 7–14 ngày.
 * Web: form quà (main.js initGiftForm) gửi mk:1 → index.js gọi mkSave. CRM: mk_aud (👥 Tệp khách cho Facebook → chip 📇 Để số, chưa mua). */
import { run, all, normPhone, DAY } from './lib.js';

let ready = false;
async function schema(db) {
  if (ready) return;
  await run(db, "CREATE TABLE IF NOT EXISTS mk_ok (phone TEXT PRIMARY KEY, at INTEGER, src TEXT DEFAULT '')");
  ready = true;
}

export async function mkSave(x, phone, src) {
  phone = normPhone(phone); if (!/^0\d{9,10}$/.test(phone)) return;
  await schema(x.db);
  await run(x.db, 'INSERT OR REPLACE INTO mk_ok (phone, at, src) VALUES (?, ?, ?)', phone, Date.now(), String(src || '').slice(0, 80));
}

/** Chỉ Quản trị (giống nút tải tệp khách cũ). 90 ngày gần nhất, bỏ số đã mua. */
export async function crmMkAud(x, u) {
  if (!u || u.level < 3) return { ok: false, error: 'Chỉ Quản trị tải được tệp số điện thoại.' };
  await schema(x.db);
  const rows = await all(x.db, `SELECT m.phone FROM mk_ok m LEFT JOIN customers c ON c.phone = m.phone
    WHERE m.at > ? AND coalesce(c.orders, 0) = 0 ORDER BY m.at DESC LIMIT 20000`, Date.now() - 90 * DAY);
  return { ok: true, phones: rows.map(r => r.phone) };
}
