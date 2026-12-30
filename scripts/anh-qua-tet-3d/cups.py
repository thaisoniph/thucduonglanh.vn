import sys,math,random,numpy as np
sys.argv=[sys.argv[0]]+sys.argv[1:]
import scene as S
from scene import X,mi,rgb,ds,quad,bmp,product,T,paper
def ply(f,V,F):
    with open(f,'w') as o:
        o.write('ply\nformat ascii 1.0\nelement vertex %d\nproperty float x\nproperty float y\nproperty float z\nelement face %d\nproperty list uchar int vertex_indices\nend_header\n'%(len(V),len(F)))
        for v in V:o.write('%f %f %f\n'%tuple(v))
        for t in F:o.write('3 %d %d %d\n'%tuple(t))
def lathe(f,P,n=64):
    V=[(r*math.cos(2*math.pi*i/n),y,r*math.sin(2*math.pi*i/n)) for r,y in P for i in range(n)];F=[]
    for j in range(len(P)-1):
        for i in range(n):
            a,b=j*n+i,j*n+(i+1)%n; F+=[(a,a+n,b),(b,a+n,b+n)]
    ply(f,V,F)
prof=[(0,0),(2.6,0),(2.9,.15),(3.35,1.2),(3.75,3),(3.9,5.2),(3.95,7.2),(3.9,7.35),(3.75,7.35),(3.7,7.2),(3.65,5.2),(3.5,3),(3.1,1.2),(2.5,.6),(0,.5)]
lathe('mug.ply',prof)
V=[];F=[];N,M=28,12
for i in range(N+1):
    a=-1.35+2.7*i/N; cx,cy=3.7+2.0*math.cos(a),3.9+2.25*math.sin(a)
    for j in range(M):
        b=2*math.pi*j/M; V.append((cx+.42*math.cos(b)*math.cos(a),cy+.42*math.cos(b)*math.sin(a),.55*math.sin(b)))
for i in range(N):
    for j in range(M):
        a,b=i*M+j,i*M+(j+1)%M; F+=[(a,b,a+M),(b,b+M,a+M)]
ply('han.ply',V,F)
def mug(s,n,x,z,yaw,col='#F7F1E6'):
    b=ds({'type':'principled','base_color':rgb(col),'roughness':.22,'specular':.5}); tf=X().translate([x,0,z]).rotate([0,1,0],yaw)
    s['m'+n]={'type':'ply','filename':'mug.ply','to_world':tf,'bsdf':b}; s['h'+n]={'type':'ply','filename':'han.ply','to_world':tf,'bsdf':b}
    s['q'+n]={'type':'disk','to_world':X().translate([x,6.2,z]).rotate([1,0,0],-90).scale([3.72,3.72,1]),'bsdf':ds({'type':'principled','base_color':rgb('#D2B283'),'roughness':.3,'specular':.4})}
def common(wall,sunat=(0,8,0)):
    s={'type':'scene','integrator':{'type':'path','max_depth':8}}
    s['table']=quad(X().rotate([1,0,0],-90).scale([150,75,1]),{'type':'principled','base_color':bmp('wood.png',tr=X().scale([1.4,1,1])),'roughness':.4,'specular':.4})
    s['wall']=quad(X().translate([0,60,-52]).scale([260,130,1]),{'type':'diffuse','reflectance':rgb(wall)})
    s['sun']={'type':'rectangle','to_world':X().look_at(origin=[-170,120,110],target=list(sunat),up=[0,1,0])@X().scale([8,8,1]),'emitter':{'type':'area','radiance':{'type':'rgb','value':[900,770,600]}}}
    s['gobo']=quad(X().look_at(origin=[-72,62,46],target=list(sunat),up=[0,1,0])@X().translate([-24,24,0]).scale([32,32,1]),{'type':'mask','opacity':bmp('gobo.png',True),'nested':{'type':'diffuse','reflectance':rgb('#1a1a1a')}})
    s['soft']={'type':'rectangle','to_world':X().look_at(origin=[60,90,130],target=[0,8,0],up=[0,1,0])@X().scale([70,50,1]),'emitter':{'type':'area','radiance':{'type':'rgb','value':[1.0,.99,.97]}}}
    s['env']={'type':'constant','radiance':{'type':'rgb','value':[.44,.43,.42]}}
    return s
def go(s,o,tg,fov,W,H,spp,out,foc,ap=.7):
    s['sensor']={'type':'thinlens','fov':fov,'fov_axis':'x','aperture_radius':ap,'focus_distance':float(np.linalg.norm(np.array(o)-np.array(foc))),'to_world':X().look_at(origin=o,target=tg,up=[0,1,0]),'film':{'type':'hdrfilm','width':W,'height':H,'rfilter':{'type':'gaussian'}},'sampler':{'type':'independent'}}
    sc=mi.load_dict(s); acc=0;n=max(1,spp//64)
    for i in range(n): acc=acc+np.clip(np.array(mi.render(sc,spp=min(64,spp),seed=i))[...,:3],0,3)
    acc=acc/n
    if spp>100:
        import cv2; f=(np.clip(np.clip(acc,0,4)**(1/2.2)/1.2,0,1)).astype('float32'); acc=(cv2.bilateralFilter(f,7,.035,2.2)*1.2)**2.2
    np.save(out+'.npy',acc.astype('float32')); S.tone(out); print(out,flush=True)
def twenty(W,H,spp,out):
    s=common('#EBD6B2'); s['b'],_=product('bua',0,0,-15,0,1.15)
    R=random.Random(4); k=0
    for r in range(4):
        for c in range(5):
            mug(s,str(k),(c-2)*11.2+R.uniform(-.3,.3)+(r%2)*0,-5+r*10.6+R.uniform(-.3,.3),R.uniform(-50,-15)); k+=1
    go(s,[-10,58,104],[.8,5.5,4.5],35,W,H,spp,out,[0,5,12],.6)
def morning(W,H,spp,out):
    s=common('#EFDDBE'); s['b'],_=product('bua',-7,0,-6,0,1)
    mug(s,'0',9.5,3,-35)
    s['pl']={'type':'cylinder','p0':[9.5,0,3],'p1':[9.5,.01,3],'radius':.1,'bsdf':{'type':'diffuse'}}
    go(s,[-4,24,70],[1.4,9.2,0],27,W,H,spp,out,[4,8,0],.6)
if __name__=='__main__':
    q=sys.argv[1]; m,spp={'lo':(.5,48),'hi':(1,320)}[q]
    for a in sys.argv[2].split(','):
        W,H={'twenty':(1400,1120),'morning':(960,720)}[a]; globals()[a](int(W*m),int(H*m),spp,'%s_%s'%(a,q))
