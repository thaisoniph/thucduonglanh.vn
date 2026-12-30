# Dựng ảnh hộp quà Tết bằng Mitsuba 3 từ ảnh tách nền thật của sản phẩm. Trong 1 thư mục trống: mkdir tex; scene.py bw; tex.py; scene.py card:ngay-lanh,...,hero:phuc-lanh,share:phuc-lanh hi; cups.py hi twenty,morning; ghep.py
import os,sys,json,math,random,time
import numpy as np, mitsuba as mi
mi.set_variant('llvm_ad_rgb')
from mitsuba import ScalarTransform4f as X
from PIL import Image
T='tex/'; BWONLY=False
def cau(f,n,m): # cầu có uv, để kéo thành cánh hoa, lá, quýt, bình
    V=[(math.sin(math.pi*j/m)*math.cos(2*math.pi*i/n),math.cos(math.pi*j/m),math.sin(math.pi*j/m)*math.sin(2*math.pi*i/n),i/n,j/m) for j in range(m+1) for i in range(n+1)]
    F=[t for j in range(m) for i in range(n) for a in [j*(n+1)+i] for t in ((a,a+1,a+n+1),(a+1,a+n+2,a+n+1))]
    with open(f,'w') as o:
        o.write('ply\nformat ascii 1.0\nelement vertex %d\n'%len(V)+''.join('property float %s\n'%c for c in 'x y z nx ny nz u v'.split())+'element face %d\nproperty list uchar int vertex_indices\nend_header\n'%len(F))
        for v in V:o.write('%f %f %f %f %f %f %f %f\n'%(v[:3]+v[:3]+v[3:]))
        for t in F:o.write('3 %d %d %d\n'%t)
if not os.path.exists('ell.ply'): cau('ell.ply',24,14); cau('ellb.ply',48,32)
D=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','data','qua-tet-dn.json')))
HT={'bua':20,'ruoc':13.2,'tra':12.4,'xidau':25,'curcumin':15.8}
def bmp(f,raw=False,tr=None,**k):
    d={'type':'bitmap','filename':T+f,'raw':raw}; 
    if tr is not None: d['to_uv']=tr
    d.update(k); return d
def rgb(h): return {'type':'srgb','color':[((int(h[i:i+2],16)/255)**2.2) for i in(1,3,5)]} if False else {'type':'rgb','value':[((int(h[i:i+2],16)/255)**2.2) for i in(1,3,5)]}
def ds(b): return {'type':'twosided','bsdf':b}
GOLD={'type':'principled','base_color':{'type':'rgb','value':[.86,.55,.17]},'metallic':.35,'roughness':.35,'specular':.5}
def foil(mask,base,tr=None): return ds({'type':'blendbsdf','weight':bmp(mask,True),'a':base,'b':GOLD})
def paper(t,rep=3): return {'type':'principled','base_color':bmp(t,tr=X().scale([rep,rep,1])),'roughness':.55,'specular':.35}
def quad(tf,b): return {'type':'rectangle','to_world':tf,'bsdf':b}
def box(cx,cy,cz,w,h,d,b): return {'type':'cube','to_world':X().translate([cx,cy,cz]).scale([w/2,h/2,d/2]),'bsdf':b}
def product(k,x,y,z,yaw=0,sc=1):
    im=Image.open(T+k+'.png'); h=HT[k]*sc; w=h*im.width/im.height
    tf=X().translate([x,y+h/2,z]).rotate([0,1,0],yaw).scale([w/2,h/2,1])
    b={'type':'mask','opacity':bmp(k+'_a.png',True),'nested':ds({'type':'principled','base_color':bmp(k+'.png'),'roughness':.5,'specular':.25})}
    return quad(tf,b),w
def curves(name,cs):
    with open(name,'w') as f:
        for c in cs:
            for p in c: f.write('%.4f %.4f %.4f %.4f\n'%tuple(p))
            f.write('\n')
def straw(W,Dp,y,n,seed):
    R=random.Random(seed); cs=[]
    for _ in range(n):
        x,z=R.uniform(-W/2+1,W/2-1),R.uniform(-Dp/2+1,Dp/2-1); a=R.uniform(0,6.28); c=[]; yy=y+R.uniform(-1.6,.9); r=R.uniform(.07,.13); k=R.uniform(-.5,.5)
        for i in range(7):
            c.append((min(W/2-.5,max(-W/2+.5,x)),yy+R.uniform(-.35,.35),min(Dp/2-.5,max(-Dp/2+.5,z)),r)); a+=k+R.uniform(-.5,.5); x+=math.cos(a)*1.3; z+=math.sin(a)*1.3
        cs.append(c)
    return cs
def make(st,W,H,spp,out,cam,wall,wide=False,gobo=True):
    items=[k for k,n in st['items'] for _ in range(n)]
    back=[k for k in items if k in('bua','xidau')]; fr=[k for k in items if k not in('bua','xidau')]
    if len(items)<=3: back=['bua'];fr=['ruoc','tra']
    if 'xidau' in back: back.remove('xidau'); back.insert(2,'xidau')
    if fr.count('ruoc')==2: fr=['ruoc']+[k for k in fr if k!='ruoc']+['ruoc']
    ws=lambda k:HT[k]*Image.open(T+k+'.png').width/Image.open(T+k+'.png').height
    single=len(items)<=3
    gb=-2.6 if len(back)>2 else 1.0
    BW=max(sum(ws(k) for k in back)+gb*(len(back)-1),sum(ws(k) for k in fr)+1.1*(len(fr)-1))+4
    if single: BW=sum(ws(k) for k in items)+6
    BD=17; HB=5.6; t=.45; LH=(36 if 'xidau' in items else 30) if not single else 29
    if BWONLY: return BW,LH
    s={'type':'scene','integrator':{'type':'path','max_depth':7}}
    red=paper('red.png',4); dark=paper('red.png',4)
    s['base']=box(0,t/2,0,BW,t,BD,ds(red))
    # thành trước ép kim tên set
    s['front']=box(0,HB/2,BD/2,BW,HB,t,ds(red)); 
    s['fr2']=quad(X().translate([0,HB/2,BD/2+t/2+.02]).scale([(BW-.6)/2,2.65,1]),foil('front_%s.png'%st['id'],red))
    s['bk']=box(0,HB/2,-BD/2,BW,HB,t,ds(red)); s['l']=box(-BW/2,HB/2,0,t,HB,BD+t,ds(red)); s['r']=box(BW/2,HB/2,0,t,HB,BD+t,ds(red))
    # nắp mở phía sau
    an=-9; tf=X().translate([0,HB,-BD/2]).rotate([1,0,0],an)
    s['lid']={'type':'cube','to_world':tf@X().translate([0,LH/2,-t]).scale([BW/2,LH/2,t/2]),'bsdf':ds(red)}
    s['lid3']=quad(tf@X().translate([0,LH/2,-t/2+.04]).scale([(BW-1)/2,(LH-1)/2,1]),ds({'type':'principled','base_color':bmp('lid_%s.png'%st['id']),'roughness':.6,'specular':.3}))
    curves('straw_%s.txt'%st['id'],straw(BW-1,BD-1,2.6,int(BW*26),7)); s['straw']={'type':'bsplinecurve','filename':'straw_%s.txt'%st['id'],'bsdf':{'type':'diffuse','reflectance':rgb('#E8C88E')}}
    R=random.Random(3)
    def row(L,z,y,gap,off=0):
        tot=sum(ws(k) for k in L)+gap*(len(L)-1); x=-tot/2+off
        for i,k in enumerate(L):
            q,w=product(k,x+ws(k)/2,y,z+(1.6 if k=='xidau' else [0,.7,.35][i%3]),0); s['p%s%d%d'%(k,i,int(z*10+99))]=q; x+=w+gap
    if single: 
        L=['ruoc','bua','tra']; row(L,1.5,2.2,1.0)
    else: row(back,-3.6,5.2,(BW-4-sum(ws(k) for k in back))/max(1,len(back)-1)); row(fr,4.6,2.0,(BW-4.6-sum(ws(k) for k in fr))/max(1,len(fr)-1) if len(fr)>3 else 1.6)
    # bàn gỗ, tường
    s['table']=quad(X().rotate([1,0,0],-90).scale([150,75,1]),{'type':'principled','base_color':bmp('wood.png',tr=X().scale([1.4,1,1])),'roughness':.38,'specular':.4})
    s['wall']=quad(X().translate([0,60,-52]).scale([260,130,1]),{'type':'diffuse','reflectance':rgb(wall)})
    # thiệp dựng cạnh hộp
    ch=11.5; cx=BW/2+.4; 
    s['card']=quad(X().translate([cx,ch/2-.1,BD/2+6.5]).rotate([0,1,0],-16).rotate([1,0,0],-9).scale([ch*1100/1400/2,ch/2,1]),ds({'type':'principled','base_color':bmp('card.png'),'roughness':.7,'specular':.2}))
    s['card2']=quad(X().translate([cx+.3,ch/2-.1,BD/2+4.6]).rotate([0,1,0],-16).rotate([1,0,0],12).scale([ch*1100/1400/2,ch/2,1]),ds({'type':'diffuse','reflectance':rgb('#EFE3C9')}))
    # quýt
    ox=-BW/2-1.0
    for i,(x,z,r) in enumerate([(ox-2.2,BD/2+4.2,3.1),(ox+4.0,BD/2+6.4,2.8),(ox-7.6,BD/2-1.5,3.0)]):
        s['or%d'%i]={'type':'ply','filename':'ellb.ply','to_world':X().translate([x,r*.9,z]).rotate([0,0,1],R.uniform(-20,20)).scale([r,r*.9,r]),'bsdf':{'type':'bumpmap','arbitrary':{'type':'bitmap','filename':T+'red.png','raw':True,'to_uv':X().scale([5,3,1])},'scale':.35,'bsdf':{'type':'principled','base_color':rgb('#F08A1C'),'roughness':.38,'specular':.5}}}
        s['st%d'%i]={'type':'sphere','center':[x,r*1.8-.05,z],'radius':.32,'bsdf':{'type':'diffuse','reflectance':rgb('#4E6B2A')}}
        for j in range(2 if i<2 else 1):
            s['lf%d%d'%(i,j)]={'type':'ply','filename':'ell.ply','to_world':X().translate([x,r*1.8+.12,z]).rotate([0,1,0],40+j*150+i*70).rotate([0,0,1],14).translate([1.7,0,0]).scale([1.75,.07,.72]),'bsdf':{'type':'principled','base_color':rgb('#3C6A2C'),'roughness':.35,'specular':.5}}
    # cành đào phía sau bên trái
    br=[]; fl=[]; bx,bz=BW/2+9,-24
    def grow(x,y,z,a,b,n,r,lv):
        c=[]
        for i in range(n):
            c.append((x,y,z,r*(1-.6*i/n))); a+=R.uniform(-.16,.16); x+=math.cos(a)*3.2; y+=math.sin(a)*3.2; z+=b*1.2+R.uniform(-.3,.3)
            if lv<2 and i>1 and R.random()<.55: grow(x,y,z,a+R.choice([-1,1])*R.uniform(.5,.95),R.uniform(-.8,.8),max(4,n-i-1),r*.55,lv+1)
            if lv>0 or i>4:
                for _ in range(1+(R.random()<.5)): fl.append((x+R.uniform(-.7,.7),y+R.uniform(-.7,.7),z+R.uniform(-.2,1.1),R.uniform(.75,1.25)))
        c.append((x,y,z,r*.3)); br.append(c)
    vx=bx+9
    grow(vx,11,bz,1.9,.1,14,.62,0); grow(vx+.5,11,bz-1,2.35,.1,12,.5,0); grow(vx+.6,11,bz,1.35,.1,9,.45,0)
    vb={'type':'principled','base_color':rgb('#F3EADB'),'roughness':.25,'specular':.5}
    s['v1']={'type':'ply','filename':'ellb.ply','to_world':X().translate([vx,6,bz]).scale([5.6,6.4,5.6]),'bsdf':vb}
    s['v2']={'type':'cylinder','p0':[vx,10,bz],'p1':[vx,14.5,bz],'radius':2.1,'bsdf':ds(vb)}
    curves('br_%s.txt'%st['id'],br); s['br']={'type':'bsplinecurve','filename':'br_%s.txt'%st['id'],'bsdf':{'type':'diffuse','reflectance':rgb('#5A3626')}}
    pet=[rgb('#F7B6BE'),rgb('#F39AA8'),rgb('#FBD3D3')] if st['id'] in('ngay-lanh','loc-lanh') else [rgb('#F9C733'),rgb('#F4B41C'),rgb('#FBD75E')]
    for q in range(3): s['pet%d'%q]={'type':'principled','base_color':pet[q],'roughness':.6,'specular':.2,'id':'pm%d'%q}
    s['core']={'type':'diffuse','reflectance':rgb('#D9572B'),'id':'cm'}
    for i,(x,y,z,r) in enumerate(fl[:150]):
        base=X().translate([x,y,z]).rotate([0,1,0],R.uniform(-50,50)).rotate([1,0,0],R.uniform(-45,45)).rotate([0,0,1],R.uniform(0,72)); q=i%3
        for j in range(5):
            s['f%d_%d'%(i,j)]={'type':'ply','filename':'ell.ply','to_world':base@X().rotate([0,0,1],j*72).rotate([0,1,0],-18).translate([r*.62,0,0]).scale([r*.58,r*.52,r*.1]),'bsdf':{'type':'ref','id':'pet%d'%q}}
        s['fc%d'%i]={'type':'ply','filename':'ell.ply','to_world':base@X().translate([0,0,r*.1]).scale(r*.2),'bsdf':{'type':'ref','id':'core'}}
    # ánh sáng: nắng xiên qua tán lá + trời mềm
    sun=X().look_at(origin=[-150,150,150],target=[4,14,-14],up=[0,1,0])
    s['sun']={'type':'rectangle','to_world':sun@X().scale([8,8,1]),'emitter':{'type':'area','radiance':{'type':'rgb','value':[900,760,580]}}}
    if gobo: s['gobo']=quad(X().look_at(origin=[-62,82,58],target=[4,14,-14],up=[0,1,0])@X().translate([-26,22,0]).scale([34,34,1]),{'type':'mask','opacity':bmp('gobo.png',True),'nested':{'type':'diffuse','reflectance':rgb('#1a1a1a')}})
    s['soft']={'type':'rectangle','to_world':X().look_at(origin=[60,70,140],target=[0,12,0],up=[0,1,0])@X().scale([70,50,1]),'emitter':{'type':'area','radiance':{'type':'rgb','value':[1.15,1.12,1.08]}}}
    s['env']={'type':'constant','radiance':{'type':'rgb','value':[.42,.41,.40]}}
    o,tg,fov=cam(BW)
    s['sensor']={'type':'thinlens','fov':fov,'fov_axis':'x','aperture_radius':.9,'focus_distance':float(np.linalg.norm(np.array(o)-np.array([0,10,BD/2-2]))),'to_world':X().look_at(origin=o,target=tg,up=[0,1,0]),
      'film':{'type':'hdrfilm','width':W,'height':H,'rfilter':{'type':'gaussian'}},'sampler':{'type':'independent','sample_count':spp}}
    t0=time.time(); sc=mi.load_dict(s); acc=None; n=max(1,spp//64)
    for i in range(n):
        a=np.array(mi.render(sc,spp=min(64,spp),seed=i))[...,:3]; acc=a if acc is None else acc+a
    acc/=n
    import cv2
    g=np.clip(acc,0,4)**(1/2.2); g8=(np.clip(g/1.2,0,1)*65535).astype('uint16')
    if spp>100:
        lo=cv2.fastNlMeansDenoisingMulti if 0 else None
        f=(np.clip(g/1.2,0,1)).astype('float32'); f=cv2.bilateralFilter(f,7,.035,2.2); acc=(f*1.2)**2.2
    np.save(out+'.npy',acc.astype('float32')); tone(out); print(out,BW,round(time.time()-t0,1),flush=True)
def tone(out,ex=1.1):
    a=np.load(out+'.npy')*ex; a=np.clip(a,0,None)
    k=.80; a=np.where(a>k,k+(1-k)*(1-np.exp(-(a-k)/(1-k))),a)
    s=np.where(a<=.0031308,12.92*a,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055)
    Image.fromarray((np.clip(s,0,1)*255+.5).astype('uint8')).save(out+'.png')
WALL={'ngay-lanh':'#E9CFA6','phuc-lanh':'#D9947C','loc-lanh':'#D9A94B','ven-lanh':'#0F4A33'}
def cam_card(BW): f=26; d=(BW/2+8.5)/math.tan(math.radians(f/2)); return [-6,14+d*.17,d+4],[1.8,14.6,0],f
def cam_hero(BW): f=26; d=(BW/2+9.5)/math.tan(math.radians(f/2)); return [-5,14+d*.15,d+4],[1.5,18.5,0],f
def cam_share(BW): f=32; d=(BW*1.2)/math.tan(math.radians(f/2)); return [-13,14+d*.15,d+4],[-12.5,14.2,0],f
def cam_sq(BW): f=26; d=(BW/2+8.5)/math.tan(math.radians(f/2)); return [-6,14+d*.17,d+4],[1.8,16.5,0],f
if __name__=='__main__':
    if sys.argv[1]=='bw':
        BWONLY=True; json.dump({st['id']:make(st,0,0,0,'',None,'') for st in D['sets']},open('bw.json','w')); print(open('bw.json').read()); sys.exit()
    q=sys.argv[2]; m={'lo':(.5,48),'hi':(1,256),'mid':(.6,200)}[q]
    for a in sys.argv[1].split(','):
        mode,_,i=a.partition(':'); st=next(x for x in D['sets'] if x['id']==i)
        W,H,c,w={'card':(1200,1000,cam_card,WALL[i]),'hero':(1400,1300,cam_hero,'#7E1713'),'share':(1200,630,cam_share,'#7E1713'),'sq':(1200,1200,cam_sq,WALL[i])}[mode]
        make(st,int(W*m[0]),int(H*m[0]),m[1],'%s_%s_%s'%(mode,i,q),c,w)
