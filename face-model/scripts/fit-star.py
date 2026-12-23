# morph fit on many photos, then a smooth free-form correction so the landmarks land where they are on the real face
import json,sys,re,numpy as np,time
src=open('fit.py').read().split("if __name__=='__main__':")[0]
# keep what the second step needs
src=src.replace("    W={k:round(float(v),2) for k,v in zip(ID,x[:ni]) if v>.04}","    W={k:round(float(v),2) for k,v in zip(ID,x[:ni]) if v>.04}\n    global LAST;LAST=dict(S=S,P=P,wi=wi,xe=xe,cy=cy,base=base,obs=obs)")
exec(src)
def free(tone,sig=.02,reg=.35,deep=1.6):
    L=LAST;N=len(L['obs']);wi=L['wi'];V=L['base']+np.tensordot(wi,np.stack([MO[k] for k in ID]),1)
    # control points: landmark places on the plain head, made symmetric
    c=CAL[tone,0.0];C=np.concatenate([(P0[c[k][0]]*c[k][1][:,:,None]).sum(1) for k in KEYS if k not in('lp','rp','il')])
    C=np.concatenate([C,C*[-1,1,1]]);C[:,0]=abs(C[:,0]);K=[]
    for p in C:
        if all(np.linalg.norm(p-q)>.0085 for q in K): K.append(p)
    K=np.array(K);nk=len(K)
    def basis(Q): # each control point also moves its mirror image
        a=np.exp(-((Q[:,None]-K[None])**2).sum(2)/(2*sig**2));m=K*[-1,1,1];b=np.exp(-((Q[:,None]-m[None])**2).sum(2)/(2*sig**2));return a,b
    PV=P0
    D=np.zeros((nk,3));P=[p.copy() for p in L['P']]
    def project(X,p):
        X=X-np.array([0,-.03,.04]);X=X@Ro.from_euler('YXZ',[p[1],p[0],p[2]]).as_matrix().T;d=1/(1-X[:,2]/1.8)
        return np.c_[p[4]+p[3]*X[:,0]*d,p[5]-p[3]*X[:,1]*d]
    data=[]
    for i,((Lm,w),y) in enumerate(zip(L['obs'],L['cy'])):
        cc=CAL[tone,min((-.45,-.2,0,.2,.45),key=lambda v:abs(v+y))];ids=[];b=[];O=[];W=[];
        for k in KEYS:
            if len(Lm[k])!=len(cc[k][0]):continue
            ids.append(cc[k][0]);b.append(cc[k][1]);O.append(Lm[k]);x=dict(zip(EXPR,L['xe'][i]));soft=N<3 and x['smile']+x['grin']+x['open']+x['part']>.2 # a laughing mouth says little about the mouth at rest
            W+=[WT[k]*(.05 if soft and k in('ol','il') else .35 if soft and k=='contour' else 1)]*len(cc[k][0])
        ids=np.concatenate(ids);b=np.concatenate(b);f=lambda A:(A[ids]*b[:,:,None]).sum(1)
        X=f(V)+np.tensordot(L['xe'][i],np.stack([f(MO[k]) for k in EXPR]),1);Bp,Bm=basis(f(PV))
        data.append((X,Bp,Bm,np.concatenate(O)/w,np.array(W)))
    def pts(i,D): X,Bp,Bm,_,_=data[i];return X+Bp@D+Bm@(D*[-1,1,1])
    err=lambda:[round(float(np.sqrt(((project(pts(i,D),P[i])-data[i][3])**2).sum(1).mean())*100),2) for i in range(N)]
    e0=err()
    for it in range(8):
        for i in range(N):
            X=pts(i,D);O,W=data[i][3:];P[i]=least_squares(lambda p:((project(X,p)-O)*W[:,None]*100).ravel(),P[i],loss='soft_l1',f_scale=2,x_scale=[.1,.1,.1,1,.1,.1],max_nfev=30).x
        A=[];B=[]
        for i in range(N):
            X=pts(i,D);_,Bp,Bm,O,W=data[i];r0=project(X,P[i]);e=r0-O;m=np.linalg.norm(e*W[:,None]*100,axis=1);w=W*100/np.sqrt(N)*(1/np.sqrt(1+(m/2)**2)**.5)
            h=1e-4;J=np.zeros((e.size,nk*3))
            for a in range(3):
                q=X.copy();q[:,a]+=h;g=(project(q,P[i])-r0)/h # per point derivative
                s=-1 if a==0 else 1
                J[:,a::3]=((Bp+s*Bm)[:,None,:]*g[:,:,None]*w[:,None,None]).reshape(e.size,nk)
            A.append(J);B.append(-(e*w[:,None]).ravel()+J@D.ravel())
        rg=np.tile([1,1,deep],nk)*reg*180
        z=np.linalg.lstsq(np.vstack(A+[np.diag(rg)]),np.concatenate(B+[np.zeros(nk*3)]),rcond=None)[0].reshape(nk,3)
        D=D+.7*(z-D)
    if N<3: D*=np.minimum(1,.0055/np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9))
    print('sliders only',e0);print('with sculpting',err());print('biggest move mm',np.round(np.abs(D).max(0)*1000,1),'points',nk)
    return K,D
def pack(K,D): return [[int(round(v*1e4)) for v in np.r_[k,d]] for k,d in zip(K,D) if np.abs(d).max()>3e-4]
if __name__=='__main__':
    n,tone,sb,lmf=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4];ph=sys.argv[5].split(',');t=time.time()
    R={}
    for l in open(lmf): r=json.loads(l);R[r['f'].split('/')[-1][:-4]]=r
    W=solve(n,ph,tone,sb if sb=='asia' else float(sb),recs=[R[p] for p in ph],its=9)
    K,D=free(tone)
    # an expression he has in most photos is simply how he looks
    for k,v in zip(EXPR,np.percentile(LAST['xe'],40,axis=0)):
        if v>.05 and k not in('part','open','grin','smile'): W[k]=round(float(min(v,.6)),2)
    print('usual expression',{k:W[k] for k in EXPR if k in W})
    json.dump(dict(W=W,sculpt=pack(K,D)),open(f'lab/{n}_v4.json','w'));print(round(time.time()-t,1),'s',len(json.dumps(pack(K,D))),'bytes')
