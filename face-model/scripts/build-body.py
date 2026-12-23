import numpy as np, json, sys, os, io, contextlib
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'build.py')).read()
OUT=sys.argv[1]
exec(src[:src.index('# crop of the texture')])   # V,T,F,base,tgt
import fast_simplification as fs
extra=D+'targets/macrodetails/universal-male-young-maxmuscle-averageweight.target'
if os.path.exists(extra): base=base+.35*(tgt(M+'universal-male-young-maxmuscle-averageweight')-tgt(M+'universal-male-young-averagemuscle-averageweight'))
J={}
for g,f in F:
    if g.startswith('joint-'): J.setdefault(g[6:],set()).update(v-1 for v,_ in f)
J={k:base[list(v)].mean(0) for k,v in J.items()}
eyeC=(J['l-eye']+J['r-eye'])/2; org=np.array([0,eyeC[1]-.08,eyeC[2]-.86])
for k in('l-shoulder','l-elbow','l-hand','l-upper-leg','l-knee','l-ankle','spine-1','head'): print(k,J[k].round(2))
B=13380; faces=np.array([[v-1 for v,_ in f] if len(f)==4 else [f[0][0]-1,f[1][0]-1,f[2][0]-1,f[2][0]-1] for g,f in F if g=='body']); P=base[:B].copy()
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); norm=lambda v:v/np.linalg.norm(v)
from scipy.sparse import coo_matrix,diags
e=np.concatenate([faces[:,[i,(i+1)%4]] for i in range(4)]); e=e[e[:,0]!=e[:,1]]; A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(B,B)).tocsr(); A.data[:]=1; deg=np.asarray(A.sum(1)).ravel(); L=diags(1/np.maximum(deg,1))@A
# bones: 0 hips 1 torso 2 head 3/4 upper arm 5/6 forearm 7/8 thigh 9/10 shin 11/12 foot ; first of a pair is x<0
W=np.zeros((B,13)); x,y,z=P.T
rest=np.ones(B)
sideJ={-1:'r-',1:'l-'}
for k,s in enumerate((-1,1)):
    S_,E_,H_=J[sideJ[s]+'shoulder'],J[sideJ[s]+'elbow'],J[sideJ[s]+'hand']; d=norm(E_-S_); ln=np.linalg.norm(E_-S_); q=P-S_; t=q@d; r=np.linalg.norm(q-np.outer(np.clip(t,0,None),d),axis=1)
    f2=norm(H_-E_); fl=np.linalg.norm(H_-E_); u=(P-E_)@f2; ur=np.linalg.norm(P-E_-np.outer(u,f2),axis=1); far=(x*s>0)&(u>-.6)&(t>ln*.6)&(ur<1.7)
    a=ss(-.35,.75,t)*ss(1.25,.85,r)*(x*s>0); a=np.where(far&(t>ln*.6),1,a)
    fo=ss(-.35,.35,u)*far; W[:,3+k]=a*(1-fo); W[:,5+k]=a*fo; rest-=a
    UL,KN,AN=J[sideJ[s]+'upper-leg'],J[sideJ[s]+'knee'],J[sideJ[s]+'ankle']
    lg=ss(UL[1]+.45,UL[1]-.95,y)*(x*s>=0)*(a<.02); kn=ss(KN[1]+.45,KN[1]-.45,y); an=ss(AN[1]+.25,AN[1]-.25,y)
    W[:,7+k]=lg*(1-kn); W[:,9+k]=lg*kn*(1-an); W[:,11+k]=lg*an; rest-=lg
hy=J['l-upper-leg'][1]; shy=J['l-shoulder'][1]
rest=np.clip(rest,0,1); hd=ss(shy+.55,shy+1.35,y)*(np.abs(x)<1.2); to=ss(hy+.1,hy+1.9,y); W[:,2]=rest*hd; W[:,1]=rest*(1-hd)*to; W[:,0]=rest*(1-hd)*(1-to)
for _ in range(6): W=.5*W+.5*(L@W)
W/=W.sum(1,keepdims=True)
# move every part from its place on the model to its place on the game's skeleton
SX=.186; G={'sh':[SX,1.51,0],'el':[SX,1.22,0],'ha':[SX,.955,0],'ul':[.095,.95,0],'kn':[.095,.51,0],'an':[.095,.08,0]}
def seg(a,b,ga,gb,thick):
    a,b,ga,gb=map(np.array,(a,b,ga,gb)); d=norm(b-a); D=norm(gb-ga); v=np.cross(d,D); c=d@D; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); R=np.eye(3)+K+K@K/(1+c); k=np.linalg.norm(gb-ga)/np.linalg.norm(b-a)
    Mx=R@(np.eye(3)*thick+(k-thick)*np.outer(d,d)); return lambda p:(p-a)@Mx.T+ga
sc=(1.51-.95)/(shy-hy); zc=(J['l-shoulder'][2]+J['l-upper-leg'][2])/2; xk=SX/J['l-shoulder'][0]; print('torso scale',sc,'x',xk)
tor=lambda p:np.stack([p[:,0]*np.minimum(xk,.108),.95+(p[:,1]-hy)*sc,(p[:,2]-zc)*.104],1)
mp=[tor,tor,lambda p:(p-org)*.1+[0,1.74,.006]]+[None]*10; piv=[[0,.97,0],[0,1.04,0],[0,1.74,.006]]+[None]*10
for k,s in enumerate((-1,1)):
    n=sideJ[s]; g=lambda q:[G[q][0]*s,G[q][1],G[q][2]]
    for i,(a,b,ga,gb,th) in enumerate((('shoulder','elbow','sh','el',.106),('elbow','hand','el','ha',.106),('upper-leg','knee','ul','kn',.106),('knee','ankle','kn','an',.106))):
        idx=[3,5,7,9][i]+k; mp[idx]=seg(J[n+a],J[n+b],g(ga),g(gb),th); piv[idx]=g(ga)
    mp[11+k]=(lambda jj,gg:lambda p:(p-jj)*.1+gg)(J[n+'ankle'],np.array(g('an'))); piv[11+k]=g('an')
Q=sum(W[:,[i]]*mp[i](P) for i in range(13)); tri=np.concatenate([faces[:,[0,1,2]],faces[:,[0,2,3]]]); tri=tri[(tri[:,0]!=tri[:,2])&(tri[:,1]!=tri[:,2])]
def normals(p,t):
    n=np.zeros_like(p); fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in range(3): np.add.at(n,t[:,i],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def smooth(p,n,k=.6):
    for _ in range(n): p=(1-k)*p+k*(L@p)
    return p
arm=W[:,3:7].sum(1); fore=W[:,5]+W[:,6]; leg=W[:,7:13].sum(1); X,Y,Z=Q.T
def clip(p,t,f,att): # keep the side where f>0, cutting triangles exactly on the line
    p=list(map(tuple,np.hstack([p,att]))); f=list(f); out=[]; cut={}
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in cut: u=f[a]/(f[a]-f[b]); cut[k]=len(p); p.append(tuple(np.array(p[a])*(1-u)+np.array(p[b])*u)); f.append(0)
        return cut[k]
    for q in t:
        poly=[]
        for i in range(3):
            a,b=q[i],q[(i+1)%3]
            if f[a]>=0: poly.append(a)
            if (f[a]>=0)!=(f[b]>=0) and f[a]!=0 and f[b]!=0: poly.append(mid(a,b))
        for i in range(1,len(poly)-1): out.append((poly[0],poly[i],poly[i+1]))
    p=np.array(p); return p[:,:3],np.array(out,int),p[:,3:]
def part(p,fields,n,extra=0):
    t=tri; q=p; att=np.hstack([W]+[f[:,None] for f in fields])
    for i in range(len(fields)):
        q,t,att=clip(q,t,att[:,13+i],att)
    u,inv=np.unique(t,return_inverse=True); q=q[u]; w=att[u,:13]; t=inv.reshape(-1,3)
    if n and len(t)>n:
        q2,t2=fs.simplify(q.astype(np.float32),t.astype(np.int32),target_count=n,agg=3)
        from scipy.spatial import cKDTree
        d,i=cKDTree(q).query(q2,k=3); k=1/np.maximum(d,1e-6); k/=k.sum(1,keepdims=True); w=(w[i]*k[...,None]).sum(1); q,t=q2.astype(float),t2
    return q,t,w
N0=normals(Q,tri)
fold=lambda p,a:a*(np.sin(p[:,1]*52+np.sin(p[:,0]*21)*1.6+p[:,2]*17)*.6+np.sin(p[:,1]*31-p[:,0]*38+p[:,2]*25)*.5)
# shirt: smoothed body, a finger wide off the skin, hanging loosely from the chest
QS=Q.copy(); far=smooth(Q,12); bump=np.linalg.norm(Q-far,axis=1)*(Y>1.2)*(Y<1.42)*(Z>.02)*(arm<.1)
for s in(-1,1): # flatten the small details of the chest: cloth spans over them
    el=np.zeros(B); np.add.at(el,e[:,0],np.linalg.norm(Q[e[:,0]]-Q[e[:,1]],axis=1)); np.add.at(el,e[:,1],np.linalg.norm(Q[e[:,0]]-Q[e[:,1]],axis=1)); m=np.where((X*s>.04)&(Y>1.22)&(Y<1.42)&(Z>.02)&(arm<.1),el/np.maximum(deg,1),9); q0=Q[m.argmin()]; print('dent',q0.round(3)); ring=np.linalg.norm(Q-q0,axis=1)<.034
    for _ in range(400): QS[ring]=(L@QS)[ring]
c=smooth(QS,14); c2=smooth(QS,34); k=ss(.3,.02,arm)[:,None]; c=c*(1-k)+c2*k; cn=normals(c,tri); torso=(arm<.3)&(leg<.98)
ang=np.arctan2(c[:,0],c[:,2]+.0); rad=np.hypot(c[:,0],c[:,2]); bins=((ang+np.pi)/(2*np.pi)*36).astype(int)%36; target=rad.copy()
for b in range(36):
    m=np.isin(bins,[(b-1)%36,b,(b+1)%36])&torso&(Y>1.22)&(Y<1.4)
    if m.any(): r0=np.percentile(rad[m],70); q=(bins==b)&torso&(Y<1.36); target[q]=np.maximum(rad[q],rad[q]+(r0-rad[q])*.55*ss(1.36,1.2,Y[q]))
grow=target-rad; grow=smooth(grow[:,None],8)[:,0]
shirt=c+cn*(.012+.012*ss(1.05,.88,Y)*(arm<.5)+.006+.012*ss(.02,.17,1.51-Y)*(arm>.5))[:,None]; shirt[:,[0,2]]*=(1+grow/np.maximum(rad,.02))[:,None]
shirt+=cn*fold(c,.003*ss(1.42,1.1,Y)+.001)[:,None]
lim=1.584-.34*np.clip(np.abs(shirt[:,0])-.075,0,None); over=shirt[:,1]-lim   # shoulders slope down from the neck
shirt[:,1]-=np.where((Y>1.45)&(over>-.01),np.clip(over+.01,0,None)*.75,0)
low=ss(.98,.86,Y)*(arm<.5); shirt[:,[0,2]]+=smooth(shirt,10)[:,[0,2]]*0
# shorts: wide at the hem
sh=smooth(Q,10); sn=normals(sh,tri); shorts=sh+sn*(.007+.024*ss(.9,.66,Y))[:,None]+sn*fold(sh,.003*ss(.98,.8,Y))[:,None]
for s in(-1,1): m=(leg>.5)&(X*s>0)&(Y<.86); shorts[m,0]=s*np.maximum(shorts[m,0]*s,.002)
so=smooth(Q,3); snn=normals(so,tri); sock=so+snn*(.0045+.0035*ss(.385,.395,Y))[:,None]
neck=np.where(Y>1.615,-.05,np.linalg.norm(np.stack([X,np.minimum(Y-1.575,0),Z+.012],1),axis=1)-.076)
m=(Y>1.578)&(Y<1.612)&(arm<.1); cz=Z[m].mean(); an=np.arctan2(X[m],Z[m]-cz); rr=np.hypot(X[m],Z[m]-cz); NA=28; rows=10; A2=np.linspace(-np.pi,np.pi,NA,endpoint=False)
ring=np.array([np.median(rr[np.argsort(np.abs(np.angle(np.exp(1j*(an-a)))))[:5]]) for a in A2]); ring=np.minimum(ring,.07)
for _ in range(3): ring=(np.roll(ring,1)+ring+np.roll(ring,-1))/3

# the shirt closes around the neck: seen from a point inside the chest it is cut along a cone, then a yoke joins the cut to the collar
CA=np.array([0,1.44,cz]); d_=shirt-CA; elv=np.arctan2(d_[:,1],np.hypot(d_[:,0],d_[:,2])); azi=np.arctan2(d_[:,0],d_[:,2])
E0=lambda a:np.radians(46+9*np.cos(a)*-1)            # higher at the back than at the front
nk=np.where((arm<.4)&(Y>1.3),elv-E0(azi),-.5)
nk=-nk                                             # >0 = shirt
seam=np.where(Y>1.2,np.abs(X)-(.168+.02*ss(1.5,1.35,Y)),np.where(arm>.5,.1,-.1)); bodyside=np.where(arm>.6,np.abs(X)-.168,seam); seam=np.where(arm<.05,-np.abs(bodyside)-.001,bodyside); seam=np.where((arm>.5)&(Y<1.36),.1,seam)
top=Y-.875; notleg=np.where(arm>.5,1,Y-.875)
hem=1.335; wrist=.965
P0={}
skin=Q+N0*.0
P0['chest']=part(shirt,[notleg,nk,-seam+.014],1500)
def ray(a,el): # where a ray from the chest point meets the shirt
    D=np.array([np.sin(a)*np.cos(el),np.sin(el),np.cos(a)*np.cos(el)]); t=tri[(shirt[tri][:,:,1].max(1)>1.4)]
    p0,e1,e2=shirt[t[:,0]],shirt[t[:,1]]-shirt[t[:,0]],shirt[t[:,2]]-shirt[t[:,0]]; h=np.cross(D,e2); q=(e1*h).sum(1); q=np.where(abs(q)<1e-12,1e-12,q); f=1/q; r=CA-p0; u=f*(r*h).sum(1); g=np.cross(r,e1); v=f*(g@D); k=f*(e2*g).sum(1)
    ok=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(k>0); return CA+D*k[ok].max()
NB=36; B2=np.linspace(-np.pi,np.pi,NB,endpoint=False); rg=np.interp(B2,np.r_[A2,np.pi],np.r_[ring,ring[0]])
outer=np.array([ray(a,E0(a)-.13) for a in B2]); cut=np.array([ray(a,E0(a)+.02) for a in B2])
yb=1.567-.0165*np.cos(B2)+.011*np.sin(B2)**2                          # bottom of the collar: 1.549 in front, 1.582 behind
at=lambda gap,y:np.stack([np.sin(B2)*(rg+gap),y,cz+np.cos(B2)*(rg+gap)],1)
base_=at(.0125,yb); up=np.array([0,1.,0])
def loft(rows): # rows of rings to triangles, facing out
    n=len(rows); q=np.vstack(rows); t=[]
    for r in range(n-1):
        for k in range(NB): m=(k+1)%NB; o=r*NB; t+=[[o+k,o+m,o+NB+k],[o+m,o+NB+m,o+NB+k]]
    w=np.zeros((len(q),13)); w[:,1]=1; return q,np.array(t),w
smr=lambda R:(np.roll(R,1,0)+2*R+np.roll(R,-1,0))/4
cut=smr(cut); outer=outer+(outer-CA)/np.linalg.norm(outer-CA,axis=1,keepdims=True)*.0012
mid=(cut+base_)/2-up*.004
yoke=loft([outer,cut+(cut-CA)*.012,mid,base_])
q_,t_,w_=P0['chest']; P0['chest']=(np.vstack([q_,yoke[0]]),np.vstack([t_,yoke[1]+len(q_)]),np.vstack([w_,yoke[2]]))
P0['collar']=loft([at(.0165,yb-.004),at(.0165,yb+.004),at(.0135,yb+.019),at(.0115,yb+.0215),at(.0085,yb+.0195),at(.0075,yb-.004)])
armf=np.where(arm>.3,1.,-1.)
P0['sleeve']=part(shirt,[seam+.013,Y-hem],420)
P0['sleeveL']=part(shirt-cn*(.013*ss(1.34,1.0,Y))[:,None]*1,[seam+.013,Y-wrist],900)
P0['arms']=part(skin,[np.where(arm>.6,hem+.03-Y,-1)],2600)
P0['glove']=part(smooth(Q,1)+N0*.005,[np.where(fore>.6,wrist+.03-Y,-1)],1500)
# the top of the neck: carries the neck's own outline up inside the jaw
print('neck ring',ring.min().round(3),ring.max().round(3),cz.round(3))
qn=[];wn=[];tn=[]
for r_ in range(rows):
    u=r_/(rows-1); yy=1.52+.17*u; v=max(0,(yy-1.585)/.105); sc_=1.0-.12*v
    for a,rad_ in zip(A2,ring):
        qn.append([np.sin(a)*rad_*sc_,yy,cz+.004*v+np.cos(a)*rad_*sc_]); w=np.zeros(13); h=ss(1.585,1.68,yy); w[1]=1-h; w[2]=h; wn.append(w)
for r_ in range(rows-1):
    for a in range(NA): b=(a+1)%NA; o=r_*NA; tn+=[[o+a,o+b,o+NA+a],[o+b,o+NA+b,o+NA+a]]
P0['neck']=(np.array(qn),np.array(tn),np.array(wn))   # goes straight down inside the collar
P0['shorts']=part(shorts,[np.where(arm>.4,-1,Y-.64),1.0-Y],1000)
P0['legs']=part(skin,[np.where(arm>.4,-1,.72-Y),Y-.36],1000)
P0['socks']=part(sock,[np.where(arm>.4,-1,.40-Y),Y-.055],800)
np.savez('bodydbg.npz',Q=Q,tri=tri,W=W)
def patch(x0,x1,y0,y1,front):
    q,t,w=P0['chest']; n=normals(q,t); m=np.concatenate; f=np.minimum.reduce([q[:,0]-x0,x1-q[:,0],q[:,1]-y0,y1-q[:,1],(n[:,2] if front else -n[:,2])*.2+.0])
    a=w; p=q+n*.003
    for fl in((q[:,0]-x0),(x1-q[:,0]),(q[:,1]-y0),(y1-q[:,1]),(n[:,2] if front else -n[:,2])):
        if a.shape[1]==13: a=np.hstack([w]+[g[:,None] for g in((q[:,0]-x0),(x1-q[:,0]),(q[:,1]-y0),(y1-q[:,1]),(n[:,2] if front else -n[:,2]))]); i=0
        p,t,a=clip(p,t,a[:,13+i],a); i+=1
    u,inv=np.unique(t,return_inverse=True); p=p[u]; uv=np.stack([(p[:,0]-x0)/(x1-x0),(p[:,1]-y0)/(y1-y0)],1)
    if not front: uv[:,0]=1-uv[:,0]
    return p,inv.reshape(-1,3),a[u,:13],uv
nb=patch(-.115,.115,1.2,1.43,False); nf=patch(.045,.115,1.32,1.39,True)
blob=bytearray(); man={'pivots':piv,'shoulder':SX,'parts':{}}
def put(a,t):
    while len(blob)%4: blob.append(0)
    o=len(blob); a=np.asarray(a,t); blob.extend(a.tobytes()); return [o,int(a.size)]
P0['num']=(np.vstack([nb[0],nf[0]]),np.vstack([nb[1],nf[1]+len(nb[0])]),np.vstack([nb[2],nf[2]]),np.vstack([nb[3],nf[3]]))
tot=0
for k,v in P0.items():
    q,t,w=v[:3]; i=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,i,1); ww/=ww.sum(1,keepdims=True); uv=v[3] if len(v)>3 else np.stack([q[:,0]/.64+.5,q[:,1]],1)
    man['parts'][k]={'p':put(q.ravel(),np.float32),'i':put(t.ravel(),np.uint16),'j':put(i.ravel(),np.uint8),'w':put(np.round(ww*255).ravel(),np.uint8)}
    if k in('chest','num'): man['parts'][k]['uv']=put(uv.ravel(),np.float32)
    print(k,len(q),len(t),q.min(0).round(3),q.max(0).round(3)); tot+=len(t)
print('tris',tot,'bytes',len(blob)); open(OUT+'/body.bin','wb').write(blob); json.dump(man,open(OUT+'/body.json','w'),separators=(',',':'))
