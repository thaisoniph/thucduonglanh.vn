/* Trạm chuyển tiếp gọi AI (26/10/2026). Máy chủ api thường chạy ở trạm Cloudflare Hồng Kông (cf-placement: local-HKG) – Anthropic
 * không nhận yêu cầu từ khu vực này (lỗi 403 "Request not allowed"). Durable Object AiRelay được đặt cố định ở Tây Bắc Mỹ (locationHint 'wnam'),
 * chỉ chuyển tiếp lời gọi api.anthropic.com; phần còn lại của máy chủ không đổi. Dùng chung cho ✨ AI CRM (ai.js), trợ lý chat web (chat.js),
 * trợ lý Zalo (zbot.js), Fanpage (fb.js), hỏi trợ lý (ask.js).
 * 10/11/2026: mọi lời gọi AI đi qua đây → khi Anthropic báo HẾT TIỀN / khoá sai thì báo Telegram 1 lần (6 tiếng), chạy lại thì báo ✅.
 * (09/11 tài khoản hết tiền cả ngày: bài Zalo tối 09/11 + sáng 10/11 không được soạn, chỉ CRM ghi lỗi nhỏ, không ai biết.) */
import { kvGet, kvSet, kvDel } from './lib.js';
import { telegram } from './google.js';
import { aiLog, aiPick } from './aiuse.js';

export class AiRelay {
  constructor(state, env) { }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.hostname !== 'api.anthropic.com') return new Response('forbidden', { status: 403 }); // chỉ chuyển tiếp tới Anthropic
    return fetch(req);
  }
}

const ALERT_KEY = 'ai_alert', ALERT_TTL = 6 * 3600e3;
const CF_MODEL = '@cf/openai/gpt-oss-120b'; // 30/11/2026 thử 3 mô hình Workers AI bằng câu khách thật: gpt-oss trả lời đúng giá, không bịa quà; Llama 3.3 bịa "được tặng bình lắc"

/** 🛟 AI dự phòng (30/11/2026, sau buổi sáng hết tiền Anthropic: Fanpage chỉ hẹn "chuyên viên nhắn lại"). Claude hết tiền / khoá hỏng / quá tải / mất kết nối
 * → gửi cùng câu hỏi sang Workers AI của Cloudflare (binding AI, tính tiền theo tài khoản Cloudflare, không trừ tiền Anthropic), trả về đúng dạng Anthropic
 * để mọi trợ lý chạy tiếp không cần sửa. Có cả công cụ (✨ Hỏi số liệu, 30/11/2026): tools / tool_use / tool_result ↔ dạng function calling của gpt-oss.
 * Không thay khi có ảnh / file / stream (trả null → giữ lỗi cũ). */
export async function cfBackup(env, body) {
  if (!env.AI || typeof body !== 'string') return null;
  let j; try { j = JSON.parse(body); } catch (e) { return null; }
  if (j.stream) return null;
  const blocks = c => typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
  const SKIP = ['thinking', 'redacted_thinking'], OK = ['text', 'tool_use', 'tool_result'].concat(SKIP);
  const sysB = j.system == null ? [] : blocks(j.system), all = sysB.concat(...(j.messages || []).map(m => blocks(m.content)));
  if (!(j.messages || []).length || all.some(b => !b || !OK.includes(b.type))) return null; // ảnh / file → không thay
  const txt = bs => bs.filter(b => b.type === 'text').map(b => b.text).join('\n\n');
  const out = [];
  for (const m of j.messages) {
    const bs = blocks(m.content);
    if (m.role === 'assistant') {
      const calls = bs.filter(b => b.type === 'tool_use').map(b => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
      out.push(Object.assign({ role: 'assistant', content: txt(bs) }, calls.length ? { tool_calls: calls } : {}));
    } else {
      bs.filter(b => b.type === 'tool_result').forEach(b => out.push({ role: 'tool', tool_call_id: b.tool_use_id, content: typeof b.content === 'string' ? b.content : txt(blocks(b.content)) }));
      const t = txt(bs); if (t) out.push({ role: 'user', content: t });
    }
  }
  const fmt = j.output_config && j.output_config.format;
  const sys = txt(sysB) + (fmt && fmt.schema ? '\n\nChỉ trả về đúng 1 khối JSON theo lược đồ sau, không thêm chữ nào khác:\n' + JSON.stringify(fmt.schema) : '');
  const inp = { messages: (sys ? [{ role: 'system', content: sys }] : []).concat(out), max_tokens: Math.min(Math.max(Number(j.max_tokens) || 0, 4000), 16000) }; // gpt-oss nghĩ trước khi viết, phần nghĩ cũng tính vào max_tokens
  if (j.tools && j.tools.length) {
    if (j.tools.some(t => !t.input_schema)) return null; // công cụ máy chủ Anthropic (web_search…) → không thay
    inp.tools = j.tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.input_schema } }));
    if (j.tool_choice && j.tool_choice.type === 'none') inp.tool_choice = 'none';
  }
  try {
    const r = await env.AI.run(CF_MODEL, inp);
    const c = r && r.choices && r.choices[0], msg = c && c.message || {}, t = String(msg.content || r && r.response || '').trim();
    const content = (t ? [{ type: 'text', text: t }] : []).concat((msg.tool_calls || []).map((k, n) => {
      let a = {}; try { a = JSON.parse(k.function && k.function.arguments || '{}'); } catch (e) { }
      return { type: 'tool_use', id: 'toolu_cf' + Date.now().toString(36) + n, name: k.function && k.function.name, input: a };
    }));
    if (!content.length) return null;
    const u = r.usage || {}, tool = content.some(b => b.type === 'tool_use');
    return new Response(JSON.stringify({ id: 'msg_cf_' + Date.now(), type: 'message', role: 'assistant', model: CF_MODEL, content,
      stop_reason: tool ? 'tool_use' : c && c.finish_reason === 'length' ? 'max_tokens' : 'end_turn', stop_sequence: null, usage: { input_tokens: u.prompt_tokens || 0, output_tokens: u.completion_tokens || 0 } }),
      { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) { console.error('cfBackup', e && e.message); return null; }
}
let alerted = false; // trong 1 phiên máy chủ: đã báo lỗi → lần gọi thành công tiếp theo báo "chạy lại"

/** Nhận ra lỗi cần người xử lý (không phải lỗi tạm): hết tiền (400 credit balance), khoá sai / bị khoá (401, 403 permission). Trả về lời nhắn hoặc ''. */
function fatalMsg(status, body) {
  const t = String(body || '');
  if (status === 400 && /credit balance/i.test(t)) return '💳 <b>Tài khoản Anthropic (AI) đã hết tiền.</b>\n🛟 Các trợ lý (Fanpage, Zalo, chat web, ✨ AI trong CRM) đang tự chuyển sang <b>AI dự phòng của Cloudflare</b> (cả ✨ Hỏi số liệu) nên khách vẫn được trả lời, nhưng câu chữ kém hơn Claude. Việc đọc ảnh vẫn dừng.\n👉 Anh Sơn vào console.anthropic.com → Plans & Billing nạp thêm sớm (nên bật tự nạp).';
  if (status === 401 || (status === 403 && /permission|invalid|key/i.test(t))) return '🔑 <b>Khoá AI (ANTHROPIC_API_KEY) không đúng hoặc đã bị khoá</b> (lỗi ' + status + ').\n👉 Anh Sơn tạo khoá mới ở console.anthropic.com → API Keys, rồi dán vào Cloudflare Workers → thucduonglanh-api → Settings → Variables and Secrets.';
  return '';
}

/** Xem kết quả Anthropic trả về: lỗi nặng → báo Telegram (1 lần / 6 tiếng); thành công sau khi đã báo → báo chạy lại. Không bao giờ làm hỏng lời gọi AI. */
async function watch(env, res) {
  try {
    if (!env.DB) return;
    if (res.ok) {
      if (!alerted) return;
      alerted = false;
      if (await kvGet(env.DB, ALERT_KEY)) { await kvDel(env.DB, ALERT_KEY); await telegram(env, '✅ <b>AI đã chạy lại bình thường</b> (trợ lý Zalo, chat web, AI trong CRM).'); }
      return;
    }
    if (![400, 401, 403].includes(res.status)) return;
    const msg = fatalMsg(res.status, await res.clone().text().catch(() => ''));
    if (!msg) return;
    alerted = true;
    if (await kvGet(env.DB, ALERT_KEY)) return; // đã báo trong 6 tiếng qua
    await kvSet(env.DB, ALERT_KEY, String(Date.now()), ALERT_TTL);
    await telegram(env, '⚠️ <b>AI của Thực Dưỡng Lành đang lỗi</b>\n' + msg);
  } catch (e) { console.error('aiWatch', e && e.message); }
}

/** Đọc model + usage từ kết quả /v1/messages (không stream) → ghi bảng ai_usage. Lỗi đọc thì bỏ qua, không ảnh hưởng lời gọi. */
async function count(env, url, res, muc) {
  try {
    if (!res.ok || !/\/v1\/messages(\?|$)/.test(String(url))) return;
    const j = await res.clone().json();
    if (j && j.usage) await aiLog(env.DB, muc, j.model, j.usage);
  } catch (e) { }
}

/** fetch cho thư viện Anthropic: đi qua AiRelay nếu có (không có → fetch thường). Bỏ signal vì không gửi được qua Durable Object.
 * Header riêng x-tdl-muc (mục dùng AI: chat / zalo / zalo-bai / fanpage / fb-bai / crm / hoi / huongdan) được bóc ra để đếm chi phí, không gửi sang Anthropic. */
export function aiFetch(env) {
  return async (url, init) => {
    // 29/11/2026: tạo đường nối mới cho từng lời gọi. Trước giữ 1 stub trong thư viện AI dùng chung: stub hỏng / thuộc lượt khác → mọi lần sau "Connection error."
    const stub = env.AI_RELAY ? env.AI_RELAY.get(env.AI_RELAY.idFromName('anthropic'), { locationHint: 'wnam' }) : null;
    const i = init || {}, h = new Headers(i.headers || {}), muc = h.get('x-tdl-muc') || 'khac'; h.delete('x-tdl-muc');
    const send = body => stub ? stub.fetch(new Request(String(url), { method: i.method || 'GET', headers: h, body })) : fetch(url, Object.assign({}, i, { headers: h, body }));
    // 🎛 Quản trị chọn mô hình cho mục này (CRM → Cài đặt → 🤖 Chi phí AI) → đổi trường model; lỗi 400 thì gửi lại bằng mô hình gốc
    let body = i.body, swapped = false;
    if (typeof body === 'string' && /\/v1\/messages(\?|$)/.test(String(url)) && body.indexOf('"model"') > -1) {
      const pick = await aiPick(env.DB, muc);
      if (pick) { try { const j = JSON.parse(body); if (j.model && j.model !== pick) { j.model = pick; body = JSON.stringify(j); swapped = true; } } catch (e) { } }
    }
    const isMsg = /\/v1\/messages(\?|$)/.test(String(url));
    const backup = async why => { const b = isMsg ? await cfBackup(env, i.body) : null; if (b) { console.log('🛟 AI dự phòng', muc, why); await count(env, url, b, muc); } return b; };
    let res;
    try { res = await send(body); } catch (e) { const b = await backup('mất kết nối'); if (b) return b; throw e; } // trạm chuyển tiếp hỏng ("Connection error.")
    if (swapped && res.status === 400 && !/credit balance/i.test(await res.clone().text().catch(() => ''))) { console.log('aiPick lỗi 400 → dùng mô hình gốc', muc); res = await send(i.body); }
    await watch(env, res);
    if (!res.ok && isMsg && (res.status >= 500 || res.status === 429 || fatalMsg(res.status, await res.clone().text().catch(() => '')))) { const b = await backup(res.status); if (b) return b; } // hết tiền / khoá hỏng / quá tải
    await count(env, url, res, muc);
    return res;
  };
}
