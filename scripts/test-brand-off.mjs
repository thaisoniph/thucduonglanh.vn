// Kiểm chặn lệnh của tính năng tắt theo công ty (offAct, crm.js – CRM Việt An 13/12/2026). Chạy: node scripts/test-brand-off.mjs
import assert from 'node:assert';
import { offAct } from '../api/src/crm.js';
const OFF = { OFF: 'tro-ly-zalo,zalo-sale,youtube,tiktok,fanpage,bai-web,san,noi-dung,link-qr,doi-ai,tuyen-dung,hoi-so-lieu,marketing,mau-video,file-sale,phong-ai' };
for (const a of ['zb_view', 'zs_mine', 'ytc_scan', 'ttp_now', 'vp_add', 'fp_send', 'bl_view', 'san_import', 'ins_view', 'spf_list', 'link_save', 'aiteam', 'pm_add', 'hr', 'ai_ask', 'mcp_list', 'mktv', 'mkt_add', 'mk_today', 'fl_view', 'ads_tier', 'qc_quick', 'vm_list', 'wb_order']) assert.ok(offAct(OFF, a), 'phải chặn ' + a);
for (const a of ['load', 'login', 'verify', 'san', 'mkt', 'kho_list', 'kt_cash', 'order_save', 'guide_ask', 'ai_usage', 'settings', 'hrx']) assert.ok(!offAct(OFF, a), 'không được chặn ' + a);
for (const a of ['zb_view', 'mktv', 'ai_ask']) assert.ok(!offAct({}, a), 'Thực Dưỡng Lành (OFF trống) không chặn ' + a);
console.log('✅ offAct đúng');
