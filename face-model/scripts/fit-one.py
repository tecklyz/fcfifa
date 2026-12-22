import json,numpy as np,sys
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro
D='mh/out2/';man=json.load(open(D+'head.json'));buf=open(D+'head.bin','rb').read()
g=lambda a,t:np.frombuffer(buf,t,a[1],a[0])
P0=g(man['pos'],np.float32).reshape(-1,3).astype(float);n=len(P0)
MO={}
for m in man['morphs']:
    d=np.zeros((n,3));d[g(m['i'],np.uint16)]=g(m['d'],np.int16).reshape(-1,3)*m['s'];MO[m['k']]=d
HV=g(man['head']['v'],np.uint16);TR=HV[g(man['head']['i'],np.uint16)].reshape(-1,3)
KEYS=['contour','le','re','lb','rb','nose','crest','ol','il','lp','rp']
CNT=dict(contour=17,le=6,re=6,lb=6,rb=6,nose=8,crest=None,ol=None,il=None,lp=1,rp=1)
def lms(r): return {k:np.array(r[k],float).reshape(-1,2) for k in KEYS}
WT=dict(contour=.55,le=1.6,re=1.6,lb=.9,rb=.9,nose=1.3,crest=.5,ol=1.3,il=.8,lp=.6,rp=.6)
# calibration: which point of the head each landmark sits on
CAL={}
Ms={}
for l in open('lab/cal.jsonl'): x=json.loads(l);Ms[x['n']]=np.array(x['M']).reshape(4,4).T
for l in open('lab/cal_lm.jsonl'):
    r=json.loads(l);nm=r['f'].split('/')[-1][:-4];t,y=nm.split('_')[1:];M=Ms[nm]
    P=P0+MO['shapeB']*(.05 if t=='lt' else .6)
    h=np.c_[P,np.ones(n)]@M.T;s=np.c_[(h[:,0]/h[:,3]+1)*240,(1-h[:,1]/h[:,3])*280];z=h[:,3]
    A,B,C=s[TR[:,0]],s[TR[:,1]],s[TR[:,2]];za=z[TR]
    area=(B[:,0]-A[:,0])*(C[:,1]-A[:,1])-(B[:,1]-A[:,1])*(C[:,0]-A[:,0]);cen=(A+B+C)/3
    L=lms(r);out={}
    for k in KEYS:
        ids=[];w=[]
        for p in L[k]:
            q=p
            for it in range(60):
                den=(B[:,1]-C[:,1])*(A[:,0]-C[:,0])+(C[:,0]-B[:,0])*(A[:,1]-C[:,1]);den=np.where(abs(den)<1e-9,1e-9,den)
                a=((B[:,1]-C[:,1])*(q[0]-C[:,0])+(C[:,0]-B[:,0])*(q[1]-C[:,1]))/den;b=((C[:,1]-A[:,1])*(q[0]-C[:,0])+(A[:,0]-C[:,0])*(q[1]-C[:,1]))/den;c=1-a-b
                ok=(a>=-1e-6)&(b>=-1e-6)&(c>=-1e-6)
                if ok.any():
                    dz=a*za[:,0]+b*za[:,1]+c*za[:,2];j=np.where(ok,dz,9).argmin();ids.append(TR[j]);w.append([a[j],b[j],c[j]]);break
                q=q+(np.array([240,290])-q)*.02
            else: raise SystemExit('no hit')
        out[k]=(np.array(ids),np.array(w))
    CAL[t,float(y)]=out
EXPR=['smile','grin','part','open','pullLow','retract','squint','cornerUp','cornerDown','browUp','browDn']
SKIP={'shapeC','old','young','fat','neckW','ear+','earOut','cleft','laugh','dimple','bag+','fold','foldDown','shapeB','hump','concave','septum+','septum-'}
ID=[k for k in MO if k not in SKIP and k not in EXPR]
def solve(name,photos,tone,shapeB,reg=.13,verbose=1,recs=None,its=12,starts=(-.45,-.2,0,.2,.45)):
    if recs is None:
        recs={}
        for l in open('ref/lm.jsonl'):
            r=json.loads(l);recs[r['f'][4:-4]]=r
        recs=[recs[p] for p in photos]
    base=P0+(MO['shapeC'] if shapeB=='asia' else MO['shapeB']*shapeB)
    obs=[]
    for r in recs:
        L=lms(r);sc=np.linalg.norm(L['lp'][0]-L['rp'][0]) if len(L['lp']) else r['w']*.4
        obs.append((L,r['w']))
    N=len(recs);ni=len(ID);ne=len(EXPR)
    def setup(yaws):
        S=[]
        for (L,w),y in zip(obs,yaws):
            c=CAL[tone,min((-.45,-.2,0,.2,.45),key=lambda v:abs(v+y))];Bs=[];Ds=[];O=[];W=[]
            for k in KEYS:
                if len(L[k])!=len(c[k][0]): continue
                ids,b=c[k];O.append(L[k]);W+= [WT[k]]*len(ids);Bs.append((ids,b))
            ids=np.concatenate([x[0] for x in Bs]);b=np.concatenate([x[1] for x in Bs])
            f=lambda V:(V[ids]*b[:,:,None]).sum(1)
            S.append((f(base),np.stack([f(MO[k]) for k in ID]),np.stack([f(MO[k]) for k in EXPR]),np.concatenate(O)/w,np.array(W)))
        return S
    yaws=[-np.sign(r['yaw'])*.4 if abs(r['yaw'])>.1 else 0 for r in recs]
    from scipy.optimize import lsq_linear
    wi=np.zeros(ni);xe=np.zeros((N,ne))
    def proj(S,p,wi,we):
        X=S[0]+np.tensordot(wi,S[1],1)+np.tensordot(we,S[2],1)-np.array([0,-.03,.04])
        X=X@Ro.from_euler('YXZ',[p[1],p[0],p[2]]).as_matrix().T
        d=1/(1-X[:,2]/1.8)
        return np.c_[p[4]+p[3]*X[:,0]*d,p[5]-p[3]*X[:,1]*d]
    def pose(i,starts):
        best=None
        for y0,p0 in starts:
            S=setup([y0]*N)[i]
            c=S[3].mean(0) if p0 is None else None
            p=np.array([0,y0,0,6.,c[0],c[1]]) if p0 is None else p0
            q=least_squares(lambda p:((proj(S,p,wi,xe[i])-S[3])*S[4][:,None]*100).ravel(),p,method='trf',loss='soft_l1',f_scale=3,x_scale=[.1,.1,.1,1,.1,.1],max_nfev=60)
            if best is None or q.cost<best.cost: best=q
        return best.x
    P=[pose(i,[(y,None) for y in starts]) for i in range(N)]
    for it in range(its):
        if it<its-4: cy=[p[1] for p in P]
        S=setup(cy);A=[];B=[]
        for i in range(N):
            r0=proj(S[i],P[i],wi,xe[i]);w=S[i][4][:,None]*100
            e=(r0-S[i][3]);m=np.linalg.norm(e*w,axis=1);w=w*(1/np.sqrt(1+(m/3)**2)**.5)[:,None]/np.sqrt(N)
            h=.05;Js=np.zeros((e.size,ni+ne*N))
            for k in range(ni): v=wi.copy();v[k]+=h;Js[:,k]=((proj(S[i],P[i],v,xe[i])-r0)/h*w).ravel()
            for k in range(ne): v=xe[i].copy();v[k]+=h;Js[:,ni+i*ne+k]=((proj(S[i],P[i],wi,v)-r0)/h*w).ravel()
            A.append(Js);B.append(-(e*w).ravel()+Js@np.r_[wi,xe.ravel()])
        rg=np.r_[np.full(ni,reg*20),np.full(ne*N,reg*12/np.sqrt(N))]
        z=lsq_linear(np.vstack(A+[np.diag(rg)]),np.concatenate(B+[np.zeros(len(rg))]),bounds=(0,1.0)).x
        wi=wi+.7*(z[:ni]-wi);xe=xe+.7*(z[ni:].reshape(N,ne)-xe)
        P=[pose(i,[(cy[i],P[i])]) for i in range(N)]
    S=setup(cy);yaws=[p[1] for p in P]
    err=[np.sqrt(((proj(S[i],P[i],wi,xe[i])-S[i][3])**2).sum(1).mean())*100 for i in range(N)]
    e0=[]
    for i in range(N):
        sv,sx=wi.copy(),xe.copy();wi[:]=0;xe[:]=0;q=pose(i,[(cy[i],P[i])]);e0.append(np.sqrt(((proj(S[i],q,wi,xe[i])-S[i][3])**2).sum(1).mean())*100);wi[:]=sv;xe[:]=sx
    
    if verbose: print('plain head',np.round(e0,2))
    x=np.r_[wi,np.concatenate([np.r_[xe[i],np.zeros(6)] for i in range(N)])]
    W={k:round(float(v),2) for k,v in zip(ID,x[:ni]) if v>.04}
    if not verbose: return W,err[0],yaws[0]
    print(name,'err% of face width',np.round(err,2),'yaw',np.round(yaws,2))
    print('  shape',W)
    for p,i in zip(photos,range(N)): print('  ',p,{k:round(float(v),2) for k,v in zip(EXPR,x[ni+i*(ne+6):]) if v>.08})
    return W
if __name__=='__main__':
    J={'kahn':(['kahn03','kahn00','kahn04'],'lt',.03),'cr':(['cr04','cr28','cr16','cr23','cr03','cr09','cr08'],'lt',.05),'mb':(['mb07','mb00','mb14','mb17','mb09'],'dk',.4),'dinho':(['dinho23','dinho24','dinho00','dinho15','dinho13','dinho08'],'dk',.5)}
    k=sys.argv[1];W=solve(k,*J[k]);json.dump(W,open(f'lab/{k}.json','w'))
