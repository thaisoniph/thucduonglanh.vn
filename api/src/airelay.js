/* Trạm chuyển tiếp gọi AI (26/10/2026). Máy chủ api thường chạy ở trạm Cloudflare Hồng Kông (cf-placement: local-HKG) – Anthropic
 * không nhận yêu cầu từ khu vực này (lỗi 403 "Request not allowed"). Durable Object AiRelay được đặt cố định ở Tây Bắc Mỹ (locationHint 'wnam'),
 * chỉ chuyển tiếp lời gọi api.anthropic.com; phần còn lại của máy chủ không đổi. Dùng chung cho ✨ AI CRM (ai.js), trợ lý chat web (chat.js),
 * trợ lý Zalo (zbot.js), Fanpage (fb.js), hỏi trợ lý (ask.js).
 * 10/11/2026: mọi lời gọi AI đi qua đây → khi Anthropic báo HẾT TIỀN / khoá sai thì báo Telegram 1 lần (6 tiếng), chạy lại thì báo ✅.
 * (09/11 tài khoản hết tiền cả ngày: bài Zalo tối 09/11 + sáng 10/11 không được soạn, chỉ CRM ghi lỗi nhỏ, không ai biết.) */
import { kvGet, kvSet, kvDel } from './lib.js';
import { telegram } from './google.js';
import { aiLog, aiPick, AI_PUB, usdOf } from './aiuse.js';

export class AiRelay {
  constructor(state, env) { }
  async fetch(req) {
    const url = new URL(req.url);
    if (!RELAY_HOSTS.includes(url.hostname)) return new Response('forbidden', { status: 403 }); // chỉ chuyển tiếp tới Anthropic + 3 nhà AI miễn phí
    return fetch(req);
  }
}

/* 🆓 AI miễn phí trước, Claude sau cùng (14/12/2026, như dinhminhthaison.com worker/aibackup.js). Lớp: ⚡ Groq gpt-oss-120b → ☁️ Cloudflare gpt-oss-120b
 * → ☁️ Cloudflare Llama 4 Scout → ✨ Gemini 2.5 Flash → 🔀 OpenRouter gemma → Claude. Thiếu khoá (npx wrangler secret put GROQ_API_KEY / GEMINI_API_KEY /
 * OPENROUTER_API_KEY) thì bỏ lớp đó. Gemini, OpenRouter gói miễn phí có thể lấy dữ liệu để huấn luyện (train) → chỉ dùng cho việc trong AI_PUB (aiuse.js),
 * việc có tin nhắn / số / đơn của khách chỉ Groq + Cloudflare. Bài học bên cá nhân: Groq miễn phí 8.000 token / phút (bài dài lỗi 413 → rơi xuống lớp sau),
 * Gemini hay 503 (thử lại 1 lần sau 4 giây), OpenRouter hay 429. Gọi qua AiRelay (Bắc Mỹ) vì máy chủ ở Hồng Kông bị Gemini chặn theo vùng.
 * shortcut: tên mô hình viết cứng, nhà cung cấp đổi / bỏ mô hình miễn phí thì sửa FREE_API (lỗi chỉ làm rơi xuống lớp sau). */
export const FREE_API = [
  { key: 'GROQ_API_KEY', first: true, name: '⚡ Groq', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-120b', id: 'groq:openai/gpt-oss-120b', cap: 6000 },
  { train: true, key: 'GEMINI_API_KEY', name: '✨ Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.5-flash', id: 'gemini-2.5-flash' },
  { train: true, key: 'OPENROUTER_API_KEY', name: '🔀 OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'google/gemma-4-31b-it:free', id: 'openrouter:google/gemma-4-31b-it:free' },
];
const RELAY_HOSTS = ['api.anthropic.com'].concat(FREE_API.map(p => new URL(p.url).hostname));
export const ODD = /[⺀-鿿가-힯豈-﫿＀-￯Ѐ-ӿ฀-๿]/; // chữ Hán / Hàn / Nga / Thái, dấu câu toàn khổ: khách không đọc được → bỏ, thử lớp sau
const relayOf = env => env.AI_RELAY ? env.AI_RELAY.get(env.AI_RELAY.idFromName('anthropic'), { locationHint: 'wnam' }) : null;
/** Các lớp miễn phí theo thứ tự, mỗi lớp { name, model, run(inp, effort) → kết quả kiểu OpenAI }. Có ảnh → chỉ Llama 4 Scout (mô hình đọc ảnh). */
function freeLayers(env, vision, priv) {
  const cf = m => ({ name: '☁️ Cloudflare', model: m, run: (inp, re) => env.AI.run(m, m === CF_MODEL ? Object.assign({ reasoning_effort: re }, inp) : inp) });
  if (vision) return env.AI ? [cf(CF_VISION)] : [];
  const relay = relayOf(env), api = FREE_API.filter(p => env[p.key] && !(priv && p.train)).map(p => ({ name: p.name, model: p.id, first: p.first, run: async (inp, re) => {
    const req = () => new Request(p.url, { method: 'POST', headers: { authorization: 'Bearer ' + env[p.key], 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({}, inp, { model: p.model }, p.cap ? { max_tokens: Math.min(inp.max_tokens, p.cap) } : {}, p.model.includes('gpt-oss') ? { reasoning_effort: re } : {})) });
    const go = () => relay ? relay.fetch(req()) : fetch(req());
    let res = await go();
    if (res.status === 503) { await new Promise(r => setTimeout(r, 4e3)); res = await go(); } // Gemini hay báo 503 "high demand" vài giây → thử lại 1 lần
    if (!res.ok) throw new Error(res.status + ' ' + (await res.text()).slice(0, 200));
    return res.json();
  } })), cfs = env.AI ? [cf(CF_MODEL), cf(CF_VISION)] : [];
  return api.filter(l => l.first).concat(cfs, api.filter(l => !l.first));
}

const ALERT_KEY = 'ai_alert', ALERT_TTL = 6 * 3600e3;
let alerted = false; // trong 1 phiên máy chủ: đã báo lỗi → lần gọi thành công tiếp theo báo "chạy lại" (30/11/2026: lỡ xoá dòng này lúc thêm dự phòng 14h17 → không báo Telegram được, test-aibackup giờ bắt)
const CF_MODEL = '@cf/openai/gpt-oss-120b'; // 30/11/2026 thử 3 mô hình Workers AI bằng câu khách thật: gpt-oss trả lời đúng giá, không bịa quà; Llama 3.3 bịa "được tặng bình lắc"
const CF_VISION = '@cf/meta/llama-4-scout-17b-16e-instruct'; // lời gọi có ảnh: thử 30/11 đọc ảnh chụp Messenger tiếng Việt đúng dấu hơn Mistral Small 3.1 (Gemma 3 tài khoản không được dùng)

/** PDF → chữ bằng Workers AI toMarkdown. PDF scan (ảnh chụp, CamScanner) không có lớp chữ → null (dùng pdfJpegs). */
async function pdfText(env, bin) {
  try {
    const [r] = await env.AI.toMarkdown([{ name: 'file.pdf', blob: new Blob([bin], { type: 'application/pdf' }) }]);
    const t = String(r && r.data || ''), k = t.indexOf('## Contents'), body = (k > -1 ? t.slice(k) : t).replace(/^#+ .*$/gm, '').trim();
    return body.replace(/\s/g, '').length >= 30 ? body : null;
  } catch (e) { console.error('cfBackup pdf', e && e.message); return null; }
}

/** PDF scan: mỗi trang là 1 ảnh JPEG nằm nguyên trong file (DCTDecode, đã xem 4 file scan thật trên Drive 30/11) → tách ra theo thứ tự.
 * Bỏ ảnh nhỏ (ảnh thu nhỏ / logo CamScanner). Ảnh nén kiểu khác (Flate, JPX) → không tách được. */
export function pdfJpegs(bin) {
  const out = [], s = new TextDecoder('latin1').decode(bin); // 1 byte = 1 ký tự, chỉ để tìm vị trí
  for (let i = s.indexOf('stream'); i > -1; i = s.indexOf('stream', i + 6)) {
    let k = i + 6; if (s[k] === '\r') k++; if (s[k] !== '\n') continue; k++;
    if (bin[k] !== 0xff || bin[k + 1] !== 0xd8) continue;
    const e = s.indexOf('endstream', k); if (e < 0) break;
    let z = e; while (z > k && (bin[z - 1] === 10 || bin[z - 1] === 13)) z--;
    out.push(bin.subarray(k, z)); i = e;
  }
  const big = Math.max(0, ...out.map(b => b.length));
  return out.filter(b => b.length >= 15e3 && b.length >= big * 0.25);
}
const b64of = u8 => { let t = ''; for (let i = 0; i < u8.length; i += 32768) t += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(t); };

const imgUrl = b => b.source.type === 'base64' ? 'data:' + b.source.media_type + ';base64,' + b.source.data : b.source.url;
/** Bước 1 của việc có ảnh: Llama 4 Scout chỉ tả + chép chữ từng ảnh (gửi riêng ảnh, không kèm tài liệu dài → nhanh). Trả mảng mô tả theo thứ tự ảnh, hoặc null. */
async function describe(env, imgs) {
  try {
    const content = [];
    imgs.forEach((b, i) => content.push({ type: 'text', text: 'Ảnh ' + (i + 1) + ':' }, { type: 'image_url', image_url: { url: imgUrl(b) } }));
    content.push({ type: 'text', text: 'Với TỪNG ảnh trên, viết đúng khuôn (tiếng Việt):\n### Ảnh <số>\nCHỮ TRÊN ẢNH: <chép NGUYÊN VĂN mọi chữ, số, giữ dấu tiếng Việt, đúng thứ tự đọc; không có thì ghi "không có">\nMÔ TẢ: <cảnh, người, vật, sản phẩm / bao bì, màu sắc, bố cục, ảnh rõ hay mờ; 2–4 câu, chỉ tả, không nhận xét>' });
    const r = await env.AI.run(CF_VISION, { messages: [{ role: 'user', content }], max_tokens: Math.min(8000, 700 * imgs.length + 500) });
    const t = String(r && r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content || r && r.response || '').trim();
    const parts = t.split(/^\**#*\s*Ảnh\s*(\d+)\s*:?\**\s*$/m), out = imgs.map(() => '');
    for (let i = 1; i < parts.length; i += 2) { const k = Number(parts[i]) - 1; if (k >= 0 && k < imgs.length) out[k] = parts[i + 1].trim(); }
    if (out.every(Boolean)) return out;
    return imgs.length === 1 && t ? [t] : null;
  } catch (e) { console.error('cfBackup tả ảnh', e && e.message); return null; }
}

/** 🛟 AI dự phòng (30/11/2026, sau buổi sáng hết tiền Anthropic: Fanpage chỉ hẹn "chuyên viên nhắn lại"). Claude hết tiền / khoá hỏng / quá tải / mất kết nối
 * → gửi cùng câu hỏi sang Workers AI của Cloudflare (binding AI, tính tiền theo tài khoản Cloudflare, không trừ tiền Anthropic), trả về đúng dạng Anthropic
 * để mọi trợ lý chạy tiếp không cần sửa. Làm được: chữ, công cụ (✨ Hỏi số liệu: tools / tool_use / tool_result ↔ function calling), ảnh (mô hình đọc ảnh),
 * PDF có chữ (đổi sang chữ trước), PDF scan (tách ảnh JPEG từng trang → mô hình đọc ảnh), công cụ tìm kiếm của Anthropic (bỏ đi + dặn không bịa số / link).
 * Không làm được: stream, PDF scan nén ảnh kiểu khác (Flate / JPX) → null (giữ lỗi cũ). */
export async function cfBackup(env, body, muc, each) { // muc: việc (x-tdl-muc) → ngoài AI_PUB thì bỏ Gemini / OpenRouter; each: 🧪 so sánh, chạy song song mọi lớp
  if (typeof body !== 'string' || !env.AI && !FREE_API.some(p => env[p.key])) return null;
  let j; try { j = JSON.parse(body); } catch (e) { return null; }
  if (j.stream || !(j.messages || []).length) return null;
  const blocks = c => typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
  for (const m of j.messages) if (Array.isArray(m.content) && m.content.some(b => b && b.type === 'document')) { // PDF có chữ → khối chữ; PDF scan → ảnh từng trang
    const nc = [];
    for (const b of m.content) {
      if (!b || b.type !== 'document') { nc.push(b); continue; }
      const sc = b.source || {}, name = '[File' + (b.title ? ' ' + b.title : '') + ']';
      if (sc.type === 'text') { nc.push({ type: 'text', text: name + '\n' + sc.data }); continue; }
      if (sc.type !== 'base64' || !/pdf/.test(sc.media_type || '')) return null;
      let bin; try { bin = Uint8Array.from(atob(sc.data), ch => ch.charCodeAt(0)); } catch (e) { return null; }
      const t = await pdfText(env, bin);
      if (t != null) { nc.push({ type: 'text', text: name + '\n' + t }); continue; }
      const pg = pdfJpegs(bin);
      if (!pg.length) return null;
      nc.push({ type: 'text', text: name + ' (bản scan ' + pg.length + ' trang, mỗi trang là 1 ảnh bên dưới: đọc kỹ chữ trên ảnh)' }, ...pg.map(u8 => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64of(u8) } })));
    }
    m.content = nc;
  }
  const isImg = b => b && b.type === 'image' && b.source && (b.source.type === 'base64' || b.source.type === 'url');
  const im = [].concat(...j.messages.map(m => Array.isArray(m.content) ? m.content.filter(isImg) : [])), MAXI = 12; // thử 30/11: Llama 4 Scout 12 ảnh ổn, 30 ảnh trả JSON hỏng → chấm video (≤45 khung) giữ 12 khung rải đều
  if (im.length > MAXI) { const keep = new Set(Array.from({ length: MAXI }, (_, n) => im[Math.round(n * (im.length - 1) / (MAXI - 1))])); j.messages.forEach(m => { if (Array.isArray(m.content)) m.content = m.content.filter(b => !isImg(b) || keep.has(b)); }); }
  if (im.length) { // 2 bước (30/11/2026): Llama chỉ tả ảnh → gpt-oss làm việc chính. Thử chấm bài: để Llama chấm cả bài thì chấm lỏng (cùng nội dung 80 điểm vs 69, bỏ sót thiếu dòng "không phải là thuốc"), 93 giây
    const all = [].concat(...j.messages.map(m => Array.isArray(m.content) ? m.content.filter(isImg) : [])), desc = await describe(env, all);
    if (desc) j.messages.forEach(m => { if (Array.isArray(m.content)) m.content = m.content.map(b => { const k = all.indexOf(b); return k < 0 ? b : { type: 'text', text: '[Ảnh ' + (k + 1) + ' – máy đọc ảnh tả lại]\n' + desc[k] }; }); });
  } // tả ảnh lỗi → giữ ảnh, Llama làm cả việc như cũ
  const sysB = j.system == null ? [] : blocks(j.system), userB = sysB.concat(...j.messages.filter(m => m.role !== 'assistant').map(m => blocks(m.content)));
  if (userB.some(b => !b || !(b.type === 'text' || b.type === 'tool_result' || isImg(b)))) return null; // loại khối lạ → không thay
  const vision = userB.some(isImg), txt = bs => bs.filter(b => b.type === 'text').map(b => b.text).join('\n\n');
  const part = b => b.type === 'text' ? { type: 'text', text: b.text } : { type: 'image_url', image_url: { url: imgUrl(b) } };
  const out = [];
  for (const m of j.messages) {
    const bs = blocks(m.content);
    if (m.role === 'assistant') { // khối thinking, tìm kiếm của Anthropic… → bỏ qua
      const calls = bs.filter(b => b.type === 'tool_use').map(b => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
      out.push(Object.assign({ role: 'assistant', content: txt(bs) }, calls.length ? { tool_calls: calls } : {}));
      continue;
    }
    bs.filter(b => b.type === 'tool_result').forEach(b => out.push({ role: 'tool', tool_call_id: b.tool_use_id, content: typeof b.content === 'string' ? b.content : txt(blocks(b.content)) }));
    const ps = bs.filter(b => b.type === 'text' || isImg(b));
    if (ps.some(isImg)) out.push({ role: 'user', content: ps.map(part) }); else { const t = txt(ps); if (t) out.push({ role: 'user', content: t }); }
  }
  const fmt = j.output_config && j.output_config.format, ct = (j.tools || []).filter(t => t.input_schema), st = (j.tools || []).filter(t => !t.input_schema);
  const sys = txt(sysB)
    + (st.length ? '\n\n(Lần này KHÔNG có công cụ tìm trên mạng. Không viết số liệu, nghiên cứu, trích dẫn hay đường link nào em không chắc chắn có thật; thiếu thì bỏ phần đó.)' : '')
    + '\n\nViết 100% tiếng Việt có dấu. Không dùng chữ Hán / chữ Trung Quốc, không chêm tiếng Anh.' // 04/12 bên cá nhân: gpt-oss có lúc chêm chữ Trung
    + (fmt && fmt.schema ? '\n\nChỉ trả về đúng 1 khối JSON theo lược đồ sau, không thêm chữ nào khác:\n' + JSON.stringify(fmt.schema) : '');
  const layers = freeLayers(env, vision, !AI_PUB.has(muc)); // gpt-oss lỗi / trả rỗng → thử Llama 4 Scout (cũng làm được chữ + công cụ) → …
  if (!layers.length) return null;
  const inp = { messages: (sys ? [{ role: 'system', content: sys }] : []).concat(out), max_tokens: Math.min(Math.max(Number(j.max_tokens) || 0, 4000), 16000) }; // gpt-oss nghĩ trước khi viết, phần nghĩ cũng tính vào max_tokens
  if (ct.length) {
    inp.tools = ct.map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.input_schema } }));
    if (j.tool_choice && j.tool_choice.type === 'none') inp.tool_choice = 'none';
  }
  const eff = String(j.output_config && j.output_config.effort || 'medium'); // thử 30/11: gpt-oss nghĩ mức mặc định → bài Zalo sáng hết chỗ, chỉ ra chữ "CHỦ"; mức low vẫn đủ cho viết bài / trả lời
  const re = /high|max/.test(eff) ? 'medium' : 'low';
  const one = async l => { const t0 = Date.now(), model = l.model; try {
    const r = await l.run(inp, re);
    const c = r && r.choices && r.choices[0], msg = c && c.message || {};
    let t = String(msg.content || r && r.response || '').replace(/[ \t]+$/gm, '').trim(); // gpt-oss hay để 2 dấu cách cuối dòng (xuống dòng kiểu markdown) → "---  " làm trợ lý không tách được phần ghi chú với bài
    if (t && fmt && fmt.schema) { const s2 = t.replace(/^```(?:json)?\s*|\s*```$/g, ''), a = s2.search(/[{[]/), z = Math.max(s2.lastIndexOf('}'), s2.lastIndexOf(']')); if (a > -1 && z > a) t = s2.slice(a, z + 1);
      try { const o = JSON.parse(t), sp = fmt.schema.properties || {}; // thử 30/11: Llama 4 Scout có lúc chép lại cả lược đồ, kết quả nằm trong 1 ô con ("value")
        if (o && o.properties && !sp.properties) { const v = Object.entries(o).filter(([k]) => !['type', 'properties', 'required', 'additionalProperties'].includes(k)).map(e => e[1]).find(x => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(sp).some(k => k in x)); if (v) t = JSON.stringify(v); } } catch (e) { } } // bỏ ```json bao ngoài
    const content = (t ? [{ type: 'text', text: t }] : []).concat((msg.tool_calls || r && r.tool_calls || []).map((k, n) => {
      const f = k.function || k, raw = f.arguments; let a = {}; try { a = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw || {}; } catch (e) { }
      return { type: 'tool_use', id: 'toolu_cf' + Date.now().toString(36) + n, name: f.name, input: a };
    }));
    if (!content.length) return { l, ms: Date.now() - t0, err: 'trả về rỗng' };
    if (ODD.test(t)) return { l, ms: Date.now() - t0, err: 'lẫn chữ lạ', text: t };
    const u = r.usage || {}, tool = content.some(b => b.type === 'tool_use');
    return { l, ms: Date.now() - t0, text: t, res: new Response(JSON.stringify({ id: 'msg_cf_' + Date.now(), type: 'message', role: 'assistant', model, content,
      stop_reason: tool ? 'tool_use' : c && c.finish_reason === 'length' ? 'max_tokens' : 'end_turn', stop_sequence: null, usage: { input_tokens: u.prompt_tokens || 0, output_tokens: u.completion_tokens || 0 } }),
      { status: 200, headers: { 'content-type': 'application/json' } }) };
  } catch (e) { return { l, ms: Date.now() - t0, err: String(e && e.message || e).slice(0, 200) }; } };
  if (each) return (await Promise.all(layers.map(one))).map(r => ({ name: r.l.name, model: r.l.model, ms: r.ms, ok: !!r.res, err: r.err || '', text: r.text || '' }));
  for (const l of layers) { const r = await one(l); if (r.res) return r.res; console.error('cfBackup', l.name, l.model, r.err); }
  return null;
}

/** Nhận ra lỗi cần người xử lý (không phải lỗi tạm): hết tiền (400 credit balance), khoá sai / bị khoá (401, 403 permission). Trả về lời nhắn hoặc ''. */
function fatalMsg(status, body) {
  const t = String(body || '');
  if (status === 400 && /credit balance/i.test(t)) return '💳 <b>Tài khoản Anthropic (AI) đã hết tiền.</b>\n🛟 Các trợ lý (Fanpage, Zalo, chat web, ✨ AI trong CRM) đang tự chuyển sang <b>AI dự phòng của Cloudflare</b> (cả ✨ Hỏi số liệu, đọc ảnh, đọc PDF, viết bài web không tìm trên mạng) nên mọi việc vẫn chạy, nhưng kém chính xác hơn Claude.\n👉 Anh Sơn vào console.anthropic.com → Plans & Billing nạp thêm sớm (nên bật tự nạp).';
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
    const stub = relayOf(env);
    const i = init || {}, h = new Headers(i.headers || {}), muc = h.get('x-tdl-muc') || 'khac'; h.delete('x-tdl-muc');
    const send = body => stub ? stub.fetch(new Request(String(url), { method: i.method || 'GET', headers: h, body })) : fetch(url, Object.assign({}, i, { headers: h, body }));
    // 🎛 Quản trị chọn mô hình cho mục này (CRM → Cài đặt → 🤖 Chi phí AI) → đổi trường model; lỗi 400 thì gửi lại bằng mô hình gốc
    const isMsg = /\/v1\/messages(\?|$)/.test(String(url));
    const backup = async why => { const b = isMsg ? await cfBackup(env, i.body, muc) : null; if (b) { console.log('🛟 AI dự phòng', muc, why); await count(env, url, b, muc); } return b; };
    let body = i.body, swapped = false;
    if (isMsg && muc !== 'khac' && env.DB && typeof body === 'string' && body.length < 9e5) await kvSet(env.DB, 'ai_last_' + muc, body, 14 * 864e5).catch(() => {}); // 🧪 giữ lời gọi gần nhất của việc này để so sánh (aiEval)
    if (typeof body === 'string' && isMsg && body.indexOf('"model"') > -1) {
      const pick = await aiPick(env.DB, muc);
      if (pick.startsWith('@cf/')) { const b = await backup('chọn miễn phí'); if (b) return b; } // 🆓 Quản trị chọn Miễn phí cho việc này → Groq / Cloudflare / … trước, lỗi hết thì Claude mô hình gốc
      else if (pick) { try { const j = JSON.parse(body); if (j.model && j.model !== pick) { j.model = pick; body = JSON.stringify(j); swapped = true; } } catch (e) { } }
    }
    let res;
    try { res = await send(body); } catch (e) { const b = await backup('mất kết nối'); if (b) return b; throw e; } // trạm chuyển tiếp hỏng ("Connection error.")
    if (swapped && res.status === 400 && !/credit balance/i.test(await res.clone().text().catch(() => ''))) { console.log('aiPick lỗi 400 → dùng mô hình gốc', muc); res = await send(i.body); }
    await watch(env, res);
    if (!res.ok && isMsg && (res.status >= 500 || res.status === 429 || fatalMsg(res.status, await res.clone().text().catch(() => '')))) { const b = await backup(res.status); if (b) return b; } // hết tiền / khoá hỏng / quá tải
    await count(env, url, res, muc);
    return res;
  };
}

/** 🧪 So sánh (14/12/2026, lệnh CRM ai_eval, Quản trị): lời gọi THẬT gần nhất của 1 việc (giữ 14 ngày) chạy song song qua mọi lớp miễn phí được phép
 * + Claude (mô hình việc đó đang dùng). Trả { at, muc, rows: [{ name, model, ms, ok, err, text, vnd }] } và lưu kv ai_eval_<việc> để xem lại. Không đăng gì. */
export async function aiEval(env, muc, rate) {
  const body = await kvGet(env.DB, 'ai_last_' + muc);
  if (!body) return null;
  const j = JSON.parse(body), pick = await aiPick(env.DB, muc);
  if (pick && !pick.startsWith('@cf/')) j.model = pick;
  delete j.fallbacks; delete j.stream; // fallbacks cần header beta (thư viện tự gửi) → bỏ khi gọi tay
  const claude = (async () => { const t0 = Date.now(); try {
    const res = await aiFetch(env)('https://api.anthropic.com/v1/messages', { method: 'POST', body: JSON.stringify(j),
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'x-tdl-muc': 'khac' } });
    const r = await res.json(), text = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (res.ok && !/^claude/.test(r.model || '')) throw new Error('Claude lỗi, đã rơi xuống AI dự phòng');
    if (!res.ok) throw new Error(res.status + ' ' + JSON.stringify(r.error || r).slice(0, 200));
    return { name: '🟣 Claude', model: r.model, ms: Date.now() - t0, ok: !!text, err: text ? '' : 'trả về rỗng', text, vnd: Math.round(usdOf(r.model, r.usage || {}) * rate) };
  } catch (e) { return { name: '🟣 Claude', model: j.model, ms: Date.now() - t0, ok: false, err: String(e && e.message || e).slice(0, 200), text: '' }; } })();
  const [free, c] = await Promise.all([cfBackup(env, body, muc, true), claude]);
  const out = { at: Date.now(), muc, priv: !AI_PUB.has(muc), rows: (free || []).map(r => Object.assign(r, { vnd: 0 })).concat(c) };
  await kvSet(env.DB, 'ai_eval_' + muc, JSON.stringify(out), 30 * 864e5).catch(() => {});
  return out;
}
