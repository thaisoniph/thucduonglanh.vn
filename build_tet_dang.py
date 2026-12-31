"""Trang /qua-tet/cung-dang/ (30/12/2026): nhân viên gõ tên, copy bài, lưu ảnh, đăng quà Tết. Dữ liệu data/tet-cung-dang.json, ảnh assets/img/tet-cung-dang/.
Trang đứng riêng: không tải main.js, không đo lường khách, noindex, không vào menu / sitemap / robots.txt.
Từ 31/12/2026 trang ghi về CRM ai đã mở, copy, báo đăng (api/src/cungdang.js, quản lý xem ở màn hình đầu CRM); trên trang có dòng báo cho mọi người biết. Repo công khai nên KHÔNG ghi tên nhân viên, chỉ ghi mã.
Lấy mã để thêm người:  python3 build_tet_dang.py "Tên như trong CRM"  → thêm vào "nguoi": "<mã>": "A+" (A–D = bản bài, dấu + = link gắn mã sale), và thêm mã đó vào CD.nguoi trong api/src/cungdang.js. Người hay gõ tên ngắn: thêm "ten_khac": "<mã tên ngắn>": "<mã tên CRM>"."""
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PATH = "/qua-tet/cung-dang/"
FILE = ROOT / "data/tet-cung-dang.json"


def ma(ten):
    """Phải giống hàm chuan() + ma() trong HTML bên dưới, và phần tên giống refCode của máy chủ (bỏ dấu, viết liền)."""
    s = re.sub("[^a-z]", "", unicodedata.normalize("NFD", ten.lower().replace("đ", "d")))
    return hashlib.sha256(("qua-tet-2027|" + s).encode()).hexdigest()[:16]


def kiem_may_chu(d):
    """Máy chủ chỉ ghi nhận mã + tối có trong api/src/cungdang.js: thiếu thì dừng dựng web, tránh ghi hụt mà không ai biết."""
    s = (ROOT / "api/src/cungdang.js").read_text("utf-8")
    thieu = [k for k in [*d["nguoi"], *(n[0] for n in d["ngay"])] if f"'{k}'" not in s]
    assert not thieu, "Thêm vào CD trong api/src/cungdang.js: " + ", ".join(thieu)


def page(version):
    d = json.loads(FILE.read_text("utf-8"))
    kiem_may_chu(d)
    api = json.loads((ROOT / "data/config.json").read_text("utf-8"))["api_endpoint"]
    for bai in d["bai"].values():
        assert len(bai) == len(d["ngay"]), "Mỗi bản phải đủ bài cho các tối trong 'ngay'"
        for p in bai:
            assert (ROOT / f"assets/img/tet-cung-dang/{p['img']}.jpg").exists(), "Thiếu ảnh " + p["img"]
    d.pop("_doc", None)
    data = json.dumps(d, ensure_ascii=False).replace("<", "\\u003c")
    return HTML.replace("__V__", str(version)).replace("__A__", api).replace("__D__", data)


HTML = r"""<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Quà Tết: copy và đăng</title><link rel="icon" href="/assets/img/brand/icon-32.png">
<link rel="stylesheet" href="/assets/fonts/fonts.css?v=__V__">
<style>
:root{color-scheme:light;--do:#8E1B16;--do2:#5E0F0C;--kem:#FFF6E4;--giay:#FFFDF8;--vang:#F0BE55;--luc:#0C5233;--muc:#341710;--mo:#735344;--vien:#EAD6B4}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:70px;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--kem);color:var(--muc);font:16px/1.55 "Be Vietnam Pro",system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:"Playfair Display",Georgia,serif;font-weight:600;line-height:1.15;margin:0;text-wrap:balance}
p{margin:0}button,summary,a{font:inherit}button{cursor:pointer}
:focus-visible{outline:3px solid var(--vang);outline-offset:2px}
.w{max-width:1080px;margin:auto;padding-inline:16px}
header{background:linear-gradient(150deg,var(--do),var(--do2));color:#FFF3DC;padding:30px 0 34px}
header h1{font-size:clamp(32px,7vw,50px)}header p{margin-top:12px;max-width:60ch;color:#FBE3C4}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.chip{min-height:44px;padding:8px 16px;border-radius:24px;border:1.5px solid var(--vien);background:var(--giay);color:var(--muc);font-weight:600}
.chip[aria-pressed=true]{background:var(--vang);border-color:var(--vang);color:var(--do2)}
section{padding:34px 0 8px}section>h2,.w>h2{font-size:clamp(26px,5vw,36px);color:var(--do)}
.d{color:var(--mo);margin-top:6px;max-width:64ch}
.ds{display:grid;gap:22px;margin-top:20px}
@media(min-width:760px){.ds{grid-template-columns:repeat(2,minmax(0,1fr))}}
.the{background:var(--giay);border:1px solid var(--vien);border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
.the.nay{border:3px solid var(--vang)}
.dau{padding:16px 18px 14px}.dau h3{font-size:25px;color:var(--do)}.dau p{color:var(--mo);font-size:15px;margin-top:4px}
.dau b{display:inline-block;background:var(--vang);color:var(--do2);border-radius:14px;padding:2px 12px;font-size:14px;margin-bottom:6px}
.the img{display:block;width:100%;height:auto;background:#EED9B6;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto}
.nut{display:grid;gap:10px;padding:16px 18px}
.b{min-height:52px;border:0;border-radius:14px;background:var(--do);color:#FFF6E4;font-weight:700;font-size:17px;padding:10px 14px;width:100%}
.b.anh{background:var(--luc)}.b.phu{background:#FBE7C0;color:var(--do2)}.b:active{transform:scale(.985)}
.b.ok{background:#DDF0E0;color:var(--luc)}
.nho{font-size:14px;color:var(--mo)}
.bai{white-space:pre-wrap;padding:0 18px 6px;overflow-wrap:anywhere}
.cm{margin:12px 18px 0;padding:12px 14px;background:#FFF1D3;border-radius:12px;font-size:15px;overflow-wrap:anywhere}.cm b{display:block;color:var(--do);font-size:14px}
.xong{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;background:#DDF0E0;color:var(--luc);border-radius:14px;padding:6px 6px 6px 16px;font-weight:700}.xong button{min-height:44px;border:0;background:none;color:var(--luc);text-decoration:underline;padding:4px 10px}
.b.dang{background:var(--giay);color:var(--luc);border:2px solid var(--luc)}.b:disabled{opacity:.6}
.goi{margin:12px 18px 18px;font-size:15px;color:var(--luc)}.the .bai:last-child,.the .cm:last-child{margin-bottom:18px}
details{background:var(--giay);border:1px solid var(--vien);border-radius:14px;margin-top:10px}summary{min-height:48px;padding:12px 16px;font-weight:700;color:var(--do);cursor:pointer}details>div{padding:0 16px 16px}details .bai{padding:0 0 12px}
.lop{position:fixed;inset:0;background:#1d0705ee;z-index:9;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:12px;padding:16px;justify-items:center}
.lop[hidden]{display:none}.lop p{color:#fff;font-weight:700;font-size:18px;text-align:center}.lop img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;-webkit-touch-callout:default}.lop .b{max-width:340px}
.bao{position:fixed;left:16px;right:16px;bottom:18px;z-index:10;margin:auto;max-width:420px;background:var(--luc);color:#fff;border-radius:14px;padding:14px 18px;font-weight:600;text-align:center;transition:opacity .2s}.bao[hidden]{display:none}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
.cuoi{padding:26px 0 60px;color:var(--mo);font-size:14px}
.ten{background:var(--do2);padding:0 0 28px;color:#FFF3DC}.ten label{display:block;font:600 24px/1.2 "Playfair Display",Georgia,serif}.ten p{margin-top:12px;color:#FBE3C4}
.go{display:flex;gap:10px;margin-top:14px;max-width:480px}.go input{flex:1;min-height:52px;border:2px solid var(--vang);border-radius:14px;background:var(--giay);color:var(--muc);font:inherit;font-size:18px;padding:8px 14px}.go .b{width:auto;flex:none;background:var(--vang);color:var(--do2);padding-inline:22px}
.ten .nb{font-size:14px;margin-top:8px}.ten .loi{color:#FFD98A;font-weight:600}[hidden]{display:none!important}
</style></head><body>
<header><div class="w"><h1>Copy, lưu ảnh, đăng</h1><p>Bốn buổi tối, mỗi tối một bài quà Tết trên trang cá nhân. Đăng khoảng 19h30 đến 21h.</p></div></header>
<div class="ten"><form class="w" id="f"><label for="go">Tên bạn trong CRM</label><div class="go"><input id="go" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Gõ đủ tên, không dấu cũng được"><button class="b" type="submit">Xem bài</button></div><p id="ghi" role="status"></p><p class="nb">Trang ghi lại ai đã mở, copy và báo đăng bài, để quản lý biết mà hỗ trợ.</p>
<div id="khac" hidden><div class="chips" role="group" aria-label="Chọn bài theo kiểu người đăng"></div></div></form></div>
<main class="w"><section id="bai" hidden><h2>Bài của bạn</h2><p class="d">Đăng bài và ảnh trước, dán bình luận sau. Đăng Zalo thì dán luôn câu bình luận vào cuối bài.</p><div class="ds" id="ds"></div></section>
<section><h2>Khi có người hỏi</h2><p class="d">Bấm câu hỏi, copy câu trả lời. Sửa anh/chị cho đúng người.</p><div id="tl"></div></section>
<section><h2>Khách công ty thì chuyển Thủy</h2><p class="d">Copy mẫu này, điền rồi gửi Thủy trong ngày. Bạn nào không làm sale thì khách gia đình cũng chuyển Thủy.</p><div class="ds"><div class="the"><div class="nut" id="cty"></div><p class="bai" id="mau"></p></div>
<div class="the"><div class="dau"><h3>Ba điều cần nhớ</h3></div><p class="bai">Sửa vài chữ cho giống giọng mình, chuyện nhà thì kể chuyện thật.

Giá và ngày giao giữ nguyên như bài. Khách hỏi giảm thêm thì hỏi Thủy.

Sản phẩm là đồ ăn uống hằng ngày. Không nói chữa bệnh hay thay thuốc.</p></div></div></section>
<p class="cuoi">Phần lớn ảnh là hình dựng từ bao bì thật để minh họa, số còn lại chụp món thật của mình. Số lượng từng món xem ở lời bài. Zalo công ty: 0966 326 522.</p></main>
<div class="lop" id="lop" hidden role="dialog" aria-label="Lưu ảnh"><p>Giữ tay vào ảnh, chọn “Lưu ảnh”</p><img id="to" alt="Ảnh để lưu"><button class="b" id="dong" type="button">Xong</button></div>
<div class="bao" id="bao" role="status" hidden></div>
<script>
const V='__V__',API='__A__',D=__D__;
const $=(s,e=document)=>e.querySelector(s),el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
/* Ghi về CRM: việc xem và copy không bao giờ chờ hay hỏng theo phần này */
let MA='';const daMo={};
const THU=/[?&]thu=1\b/.test(location.search);async function gui(m,d,a,on){if(THU)m='thu';const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
 try{const r=await fetch(API,{method:'POST',keepalive:true,signal:c.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({type:'cd_ev',m,d,a,on:on?1:0})});return !!(await r.json()).ok}catch(e){return false}finally{clearTimeout(t)}}
function dem(d,a){const m=MA;if(m)gui(m,d,a,1).then(k=>{if(!k)setTimeout(()=>gui(m,d,a,1),6000)})}
let bt;function bao(s){const b=$('#bao');b.textContent=s;b.hidden=false;clearTimeout(bt);bt=setTimeout(()=>b.hidden=true,2600)}
async function chep(s){try{await navigator.clipboard.writeText(s);return true}catch(e){const a=el('textarea');a.value=s;a.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(a);a.select();a.setSelectionRange(0,s.length);let k=false;try{k=document.execCommand('copy')}catch(e){}a.remove();return k}}
function nut(cls,chu,xong,f){const b=el('button','b '+cls,chu);b.type='button';b.onclick=async()=>{const r=await f();if(r){b.classList.add('ok');b.textContent=xong;setTimeout(()=>{b.classList.remove('ok');b.textContent=chu},2600)}};return b}
const nutChep=(chu,s,cls='',sau)=>nut(cls,chu,'Đã copy, giờ dán vào',async()=>{const k=await chep(s());if(!k)bao('Máy chưa cho copy. Bạn giữ tay vào chữ bên dưới để chọn.');else if(sau)sau();return k});
const url=n=>'/assets/img/tet-cung-dang/'+n+'.jpg?v='+V;
const kho={};const lay=n=>kho[n]||(kho[n]=fetch(url(n)).then(r=>{if(!r.ok)throw 0;return r.blob()}).catch(e=>{delete kho[n];throw e}));
const TRONGAPP=/Zalo|FBAN|FBAV|FB_IAB|Instagram|; wv\)/i.test(navigator.userAgent);
function phong(n){$('#to').src=url(n);$('#lop').hidden=false;$('#dong').focus()}
async function luu(n){const ten='qua-tet-'+n+'.jpg';
 try{const b=await lay(n),f=new File([b],ten,{type:'image/jpeg'}),tay=matchMedia('(pointer:coarse)').matches;
  if(tay&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return true}
  if(TRONGAPP){phong(n);return false}
  const a=el('a');a.href=URL.createObjectURL(b);a.download=ten;document.body.append(a);a.click();a.remove();return true
 }catch(e){if(e&&e.name==='AbortError')return false;phong(n);return false}}
const xongs={get(){try{return JSON.parse(localStorage.getItem('qt_dang_xong'))||{}}catch(e){return {}}},set(k,v){try{const x=this.get();if(v)x[k]=v;else delete x[k];localStorage.setItem('qt_dang_xong',JSON.stringify(x))}catch(e){}}};
/* Nút "Em đã đăng": chỉ hiện khi biết tên và đã tới tối đăng; máy chủ nhận xong mới đổi sang đã báo */
function baoDang(d){const m=MA,k=m+d,h=el('div'),ve2=t=>{
  if(t){const x=el('div','xong'),b=el('button','','Bấm nhầm, bỏ');b.type='button';b.onclick=()=>lam(b,0);x.append(el('span','','✓ Đã báo đăng lúc '+new Date(t).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})),b);h.replaceChildren(x)}
  else{const b=el('button','b dang','4. Em đã đăng');b.type='button';b.onclick=()=>lam(b,1);h.replaceChildren(b)}},
 lam=async(b,on)=>{const c=b.textContent;b.disabled=true;b.textContent='Đang ghi…';
  if(await gui(m,d,'dang',on)){const t=on?Date.now():0;xongs.set(k,t);ve2(t);bao(on?'Đã ghi nhận bài đăng. Cảm ơn bạn!':'Đã bỏ báo đăng.')}
  else{b.disabled=false;b.textContent=c;bao('Chưa ghi được, có thể do mạng. Bạn bấm lại giúp nhé.')}};
 ve2(xongs.get()[k]);return h}
function the(p,o){o=o||{};const ghi=a=>{if(o.dem)dem(o.dem,a)};const t=el('article','the'+(o.nay?' nay':'')),d=el('div','dau');if(o.nay)d.append(el('b','',o.nay));d.append(el('h3','',o.ten));if(o.phu)d.append(el('p','',o.phu));t.append(d);
 const i=el('img');i.src=url(p.img);i.alt='Ảnh đi kèm: '+o.ten;i.loading='lazy';i.width=1080;i.height=1350;i.addEventListener('load',()=>{lay(p.img).catch(()=>{})},{once:true});t.append(i);
 const n=el('div','nut');n.append(nut('anh',(o.so?'1. ':'')+'Lưu ảnh','Xong, đã có ảnh',async()=>{const r=await luu(p.img);if(r||!$('#lop').hidden)ghi('anh');return r}));n.append(nutChep((o.so?'2. ':'')+'Copy bài',()=>p.text,'',()=>ghi('bai')));if(p.cmt)n.append(nutChep((o.so?'3. ':'')+'Copy bình luận',()=>p.cmt,'phu',()=>ghi('cmt')));
 n.append(el('p','nho','Hoặc giữ tay vào ảnh rồi chọn lưu.'));if(o.dem&&MA&&o.dem<=homnay)n.append(baoDang(o.dem));t.append(n);const tx=el('p','bai',p.text);tx.addEventListener('copy',()=>ghi('bai'));t.append(tx);
 if(p.cmt){const c=el('div','cm');c.append(el('b','','Bình luận dán dưới bài'),document.createTextNode(p.cmt));t.append(c)}
 if(p.goi)t.append(el('p','goi','Gợi ý, bỏ qua cũng được: '+p.goi));return t}
$('#dong').onclick=()=>$('#lop').hidden=true;$('#lop').onclick=e=>{if(e.target.id==='lop')$('#lop').hidden=true};addEventListener('keydown',e=>{if(e.key==='Escape')$('#lop').hidden=true});
const homnay=(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})(),sap=D.ngay.findIndex(n=>n[0]>=homnay);
const chuan=s=>s.toLowerCase().replace(/đ/g,'d').normalize('NFD').replace(/[^a-z]/g,'');
const ma=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('qua-tet-2027|'+chuan(s))))].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);
const nho={get(){try{return JSON.parse(localStorage.getItem('qt_dang'))}catch(e){return null}},set(v){try{localStorage.setItem('qt_dang',JSON.stringify(v))}catch(e){}}};
const mau=t=>{$('#cty').replaceChildren(nutChep('Copy mẫu gửi Thủy',()=>D.chuyen_khach+t));$('#mau').textContent=D.chuyen_khach+t};
function ve(ten,b,ref){const q=ref?'?ref='+ref:'',gan=s=>s&&s.replace('{GD}',D.link.GD+q).replace('{CT}',D.link.CT+q);
 $('#ghi').className='';$('#ghi').textContent=(ten?ten+', đây là bốn bài của bạn. ':'')+D.ban[b]+'.'+(ref?' Link trong bình luận đã gắn mã của bạn.':'');
 document.querySelectorAll('#khac .chip').forEach(c=>c.setAttribute('aria-pressed',c.dataset.b===b));
 $('#ds').replaceChildren(...D.bai[b].map((p,i)=>the({...p,cmt:gan(p.cmt)},{dem:D.ngay[i][0],ten:'Tối '+D.ngay[i][1].replace('Thứ','thứ'),phu:D.ngay[i][2],so:1,nay:i===sap?(D.ngay[i][0]===homnay?'Đăng tối nay':'Bài sắp tới'):''})));
 $('#bai').hidden=false;mau(ten)}
async function tim(ten,cuon){ten=ten.trim();if(!ten)return;const m0=await ma(ten),m=D.ten_khac[m0]||m0,x=D.nguoi[m];MA=x?m:'';
 if(!x){$('#ghi').className='loi';$('#ghi').textContent='Chưa thấy tên này. Gõ đúng tên trong CRM, hoặc chọn kiểu bài ở dưới, link sẽ không gắn mã riêng.';$('#khac').hidden=false;$('#bai').hidden=true;mau('');return}
 $('#khac').hidden=true;nho.set({ten});if(!daMo[m]){daMo[m]=1;dem(D.ngay[sap<0?D.ngay.length-1:sap][0],'mo')}ve(ten,x[0],x[1]?chuan(ten):'');if(cuon)xuong()}
const xuong=()=>$('#bai').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
Object.entries(D.ban).forEach(([b,x])=>{const c=el('button','chip',x);c.type='button';c.dataset.b=b;c.onclick=()=>{MA='';nho.set({b});ve('',b,'');xuong()};$('#khac .chips').append(c)});
$('#f').onsubmit=e=>{e.preventDefault();$('#go').blur();tim($('#go').value,true)};
D.tra_loi.forEach(([q,a])=>{const d=el('details'),x=el('div');d.append(el('summary','',q),x);x.append(el('p','bai',a),nutChep('Copy câu trả lời',()=>a));$('#tl').append(d)});
mau('');const cu=nho.get();if(cu&&cu.ten){$('#go').value=cu.ten;tim(cu.ten)}else if(cu&&D.bai[cu.b]){$('#khac').hidden=false;ve('',cu.b,'')}
</script></body></html>
"""

if __name__ == "__main__":
    print(ma(" ".join(sys.argv[1:])))
