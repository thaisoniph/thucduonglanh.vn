import os,sys,math,random
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import importlib.util
sp=importlib.util.spec_from_file_location('aq',os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','anh-qua-tet-dn.py'));aq=importlib.util.module_from_spec(sp);sp.loader.exec_module(aq)
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
import numpy as np
T='tex/'
# sản phẩm: phóng 2 lần, nét nhẹ, tách màu và độ trong
for k in aq.H:
    im=aq.CUT[k]; z=2 if im.height<620 else 1.4
    im=im.resize((round(im.width*z),round(im.height*z)),Image.LANCZOS)
    a=im.getchannel('A').filter(ImageFilter.GaussianBlur(.8))
    rgb=Image.new('RGB',im.size,(90,70,50)); rgb.paste(im.convert('RGB'),(0,0),im.getchannel('A'))
    # kéo màu mép ra ngoài để không viền
    blur=im.convert('RGB').filter(ImageFilter.UnsharpMask(2.2,60,2)); blur=ImageEnhance.Color(blur).enhance(1.08)
    blur.save(T+k+'.png'); a.save(T+k+'_a.png')
# nền hộp: vân vàng ép kim (mặt nạ)
def ink(W,H,fn):
    m=Image.new('L',(W,H),0); fn(ImageDraw.Draw(m),W,H,m); return m
def blossom(d,x,y,r,rot=0,w=5):
    for i in range(5):
        a=rot+i*2*math.pi/5; px,py=x+math.cos(a)*r*.58,y+math.sin(a)*r*.58
        d.ellipse([px-r*.46,py-r*.46,px+r*.46,py+r*.46],outline=255,width=w)
    d.ellipse([x-r*.16,y-r*.16,x+r*.16,y+r*.16],fill=255)
def front(name,W=2400,H=340,out=None):
    def f(d,W,H,m):
        d.rectangle([34,34,W-34,H-34],outline=255,width=6)
        aq.text(d,(W/2,H/2+38),name,'PlayfairDisplay-600',128,255,'m')
        w=aq.tw(name,'PlayfairDisplay-600',128)
        for s in(-1,1):
            x=W/2+s*(w/2+70); d.line([x,H/2,x+s*330,H/2],fill=255,width=5); blossom(d,x+s*380,H/2,34,.3,5)
    ink(W,H,f).save(T+f'front_{out or name}.png')
def lid(l1,l2,W=2400,H=1500):
    lidc(l1)
def _old(l1,l2,W=2400,H=1500):
    def f(d,W,H,m):
        d.rectangle([60,60,W-60,H-60],outline=255,width=7); d.rectangle([84,84,W-84,H-84],outline=255,width=3)
        aq.text(d,(W/2,262),l1,'PlayfairDisplay-600',132,255,'m')
        rnd=random.Random(5)
        for sx in(0,1):
            for cy in(0,):
                pts=[(100,430),(250,330),(420,300),(560,210)]
                pp=[(W-x if sx else x,y) for x,y in pts]; d.line(pp,fill=255,width=9,joint='curve')
                for x,y,r in[(130,400,52),(262,318,62),(330,235,38),(430,296,56),(548,214,46),(205,470,40)]: blossom(d,W-x if sx else x,y,r,rnd.random()*2,5)
    ink(W,H,f).save(T+'lid.png')
def lidc(l1,W=2400,H=1500,out='lid'):
    im=Image.new('RGB',(W,H),(247,236,212)); d=ImageDraw.Draw(im); G=(190,134,52); R_=(158,30,24)
    d.rectangle([54,54,W-54,H-54],outline=G,width=9); d.rectangle([84,84,W-84,H-84],outline=G,width=3)
    aq.text(d,(W/2,345 if W<2500 else 330),l1,'PlayfairDisplay-600',min(178,round(W*.066)),R_,'m')
    rnd=random.Random(5)
    for sx in(0,1):
        pts=[(90,560),(170,400),(230,280),(390,190)]; d.line([(W-x if sx else x,y) for x,y in pts],fill=(120,76,48),width=13,joint='curve')
        for x,y,r in[(130,500,50),(190,372,62),(270,300,40),(262,208,58),(385,188,46),(170,600,34)]:
            X0=W-x if sx else x; ro=rnd.random()*2
            for i in range(5):
                a=ro+i*2*math.pi/5; px,py=X0+math.cos(a)*r*.58,y+math.sin(a)*r*.58; d.ellipse([px-r*.46,py-r*.46,px+r*.46,py+r*.46],fill=(228,160,48) if r%4 else (205,78,58))
            d.ellipse([X0-r*.2,y-r*.2,X0+r*.2,y+r*.2],fill=(247,236,212))
    im.save(T+out+'.png')
BWS=__import__('json').load(open('bw.json'))
for q in aq.D['sets']:
    bw,lh=BWS[q['id']]; k=2400/max(bw,1)*1.0; ppi=62
    lidc('Quà Tết Sống Lành',round((bw-1)*ppi),round((lh-1)*ppi),'lid_'+q['id'])
for s in aq.D['sets']: front(s['name'],round((BWS[s['id']][0]-.6)*62),round(5.3*62),s['id'])
# thiệp
c=Image.new('RGB',(1100,1400),(251,244,228)); d=ImageDraw.Draw(c); g=(176,126,48); r=(142,31,25)
d.rectangle([54,54,1046,1346],outline=g,width=7)
for x,y,q in[(550,250,92),(395,300,60),(705,300,60)]:
    for i in range(5):
        a=-math.pi/2+i*2*math.pi/5; px,py=x+math.cos(a)*q*.58,y+math.sin(a)*q*.58; d.ellipse([px-q*.46,py-q*.46,px+q*.46,py+q*.46],fill=(224,150,52) if q>80 else (206,74,54))
    d.ellipse([x-q*.2,y-q*.2,x+q*.2,y+q*.2],fill=(251,244,228))
for i,l in enumerate(['Cảm ơn','một năm','đã đi cùng nhau']): aq.text(d,(550,590+i*150),l,'PlayfairDisplay-600i',122 if i<2 else 108,r,'m')
d.line([400,1010,700,1010],fill=g,width=5); aq.text(d,(550,1130),'Tết Đinh Mùi 2027','BeVietnamPro-500',58,(110,84,50),'m')
c.save(T+'card.png')
# lá che nắng: bóng cành lá mờ trên tường
W=1400; m=Image.new('L',(W,W),0); d=ImageDraw.Draw(m); R=random.Random(11)
for b in range(7):
    x,y=R.uniform(-100,W*.9),R.uniform(-60,W*.8); an=R.uniform(.2,1.1)
    for i in range(16):
        x2,y2=x+math.cos(an)*62,y+math.sin(an)*62; d.line([x,y,x2,y2],fill=255,width=9)
        for s in(-1,1):
            la=an+s*R.uniform(.6,1.0); L=R.uniform(110,190); ex,ey=x+math.cos(la)*L,y+math.sin(la)*L; nx,ny=-math.sin(la)*L*.17,math.cos(la)*L*.17; mx,my=(x+ex)/2,(y+ey)/2
            d.polygon([(x,y),(mx+nx,my+ny),(ex,ey),(mx-nx,my-ny)],fill=255)
        x,y=x2,y2; an+=R.uniform(-.12,.12)
m.save(T+'gobo.png')
# giấy đỏ có vân
n=np.random.default_rng(1).normal(0,1,(1024,1024)); import cv2
n=cv2.GaussianBlur(n,(0,0),1.2); n/=n.std()
for nm,col in(('red',(158,28,24)),('cream',(244,232,208)),):
    a=np.array(col,float)[None,None]*(1+.035*n[...,None]); Image.fromarray(np.clip(a,0,255).astype('uint8')).save(T+nm+'.png')
# gỗ
h,w=1200,2400; yy,xx=np.mgrid[0:h,0:w]; rg=np.random.default_rng(3)
base=cv2.GaussianBlur(rg.normal(0,1,(h,w)),(0,0),sigmaX=160,sigmaY=5); base/=base.std(); fine=cv2.GaussianBlur(rg.normal(0,1,(h,w)),(0,0),sigmaX=60,sigmaY=1.0); fine/=fine.std()
v=.5+.16*np.sin(base*3.2)+.07*fine; plank=(yy//300); v+=np.array([.03,-.05,.05,-.02])[plank]*1.0; v[(yy%300)<3]-=.35
c1,c2=np.array((112,66,38.)),np.array((190,132,84.)); im=c1+(c2-c1)*np.clip(v,0,1)[...,None]; Image.fromarray(im.astype('uint8')).save(T+'wood.png')

import glob
for f in glob.glob(T+'*.png'):
    if any(k in f for k in('gobo','red','cream','wood')): continue
    im=Image.open(f); im.transpose(Image.FLIP_TOP_BOTTOM).save(f)
