/** 📝 Khảo sát khách cũ /khao-sat/ (04/12/2026, khoá Topmax 10X): sale gửi link qua Zalo cho ~100 khách đã mua, khách trả lời 1–2 phút, nhận mã ưu đãi cảm ơn.
 * Mục đích: xếp lại nhóm khách theo quy mô / khả năng chi / mức phù hợp + đưa nỗi lo thật vào 🗣 Kho lời khách (voc.js gather đọc ks_ans).
 * Câu hỏi ở data/site.json "survey" (sửa ở /admin); máy chủ lưu nguyên cặp [câu hỏi, câu trả lời] nên không cần biết danh sách câu.
 * Web: main.js initSurvey gửi type 'ks'. CRM: ins_ks (tab 🎯 → 👥 Hiểu khách → 🗣 Lời khách). */
import { run, all, normPhone } from './lib.js';

let ready = false;
async function schema(db) {
  if (ready) return;
  await run(db, `CREATE TABLE IF NOT EXISTS ks_ans (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, phone TEXT DEFAULT '', old INTEGER DEFAULT 0,
    tu TEXT DEFAULT '', src TEXT DEFAULT '', ans TEXT DEFAULT '[]')`);
  ready = true;
}
const s = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

/** Khách gửi bài khảo sát. data: { ans: [[câu hỏi, câu trả lời, 1 nếu khách tự gõ]], phone?, tu? (sale gửi link), source } */
export async function ksSave(x, data) {
  const ans = (Array.isArray(data.ans) ? data.ans : []).slice(0, 20).map(p => [s(p && p[0], 200), s(p && p[1], 600), p && p[2] ? 1 : 0]).filter(p => p[0] && p[1]);
  if (ans.length < 2) return { ok: false, error: 'Bạn trả lời giúp ít nhất 2 câu nhé.' };
  await schema(x.db);
  let phone = normPhone(data.phone); if (!/^0\d{9,10}$/.test(phone)) phone = '';
  let old = 0;
  if (phone) try { old = (await all(x.db, 'SELECT orders FROM customers WHERE phone = ? LIMIT 1', phone)).some(r => r.orders > 0) ? 1 : 0; } catch (e) { }
  await run(x.db, 'INSERT INTO ks_ans (at, phone, old, tu, src, ans) VALUES (?, ?, ?, ?, ?, ?)', Date.now(), phone, old, s(data.tu, 40), s(data.source, 200), JSON.stringify(ans));
  return { ok: true };
}

/** CRM: xem kết quả. Số điện thoại che 4 số giữa (chỉ để biết khách cũ hay không). */
export async function crmKs(x, u) {
  await schema(x.db);
  const rows = await all(x.db, 'SELECT id, at, phone, old, tu, ans FROM ks_ans ORDER BY id DESC LIMIT 500');
  return {
    ok: true, rows: rows.map(r => {
      let ans = []; try { ans = JSON.parse(r.ans || '[]'); } catch (e) { }
      return { id: r.id, at: r.at, old: r.old, tu: r.tu, ph: r.phone ? r.phone.slice(0, 3) + '****' + r.phone.slice(-3) : '', ans };
    }),
  };
}

/** Cho voc.js: câu trả lời tự gõ (ô mở) kể từ `since` → 🗣 Kho lời khách */
export async function ksOpenText(x, since) {
  try {
    const out = [];
    for (const r of await all(x.db, 'SELECT at, ans FROM ks_ans WHERE at > ? ORDER BY id DESC LIMIT 300', since)) {
      let ans = []; try { ans = JSON.parse(r.ans || '[]'); } catch (e) { }
      for (const [, a, own] of ans) if (own && a.length >= 15) out.push({ at: r.at, t: a }); // chỉ câu khách tự gõ, bỏ câu chọn sẵn
    }
    return out;
  } catch (e) { return []; } // bảng chưa có (chưa ai trả lời)
}
