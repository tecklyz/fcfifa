import numpy as np, json, glob, re, io, os, sys
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt
D='core/makehuman/data/'; OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
def obj(p):
    V=[];T=[];F=[];g=''
    for l in open(p):
        s=l.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': T.append([float(x) for x in s[1:3]])
        elif s[0]=='g': g=s[1]
        elif s[0]=='f': F.append((g,[tuple(int(y) for y in x.split('/')[:2]) for x in s[1:]]))
    return np.array(V),np.array(T),F
V,T,F=obj(D+'3dobjs/base.obj')
def tgt(p):
    d=np.zeros_like(V)
    for l in open(D+'targets/'+p+'.target'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); d[int(a[0])]=[float(x) for x in a[1:4]]
    return d
M='macrodetails/'
base=V+tgt(M+'caucasian-male-young')+tgt(M+'universal-male-young-averagemuscle-averageweight')
print('y range',base[:13380,1].min(),base[:13380,1].max())
top=base[:13380,1].max()
# crop of the texture that holds the head
CX0,CX1,CY0,CY1=0.625,1.0,0.165,0.86  # image coordinates (y down)
inuv=lambda t:CX0<T[t-1][0]<CX1 and CY0<1-T[t-1][1]<CY1
faces=[f for g,f in F if g=='body' and all(base[v-1][1]>top-3.3 for v,_ in f) and all(inuv(t) for _,t in f)]
print('head faces',len(faces))
def clo(p):
    V2,T2,F2=obj(p+'.obj'); B=[];sc={}; on=False
    for l in open(p+'.mhclo'):
        s=l.split()
        if not s or s[0]=='#': continue
        if s[0] in('x_scale','y_scale','z_scale'): sc[s[0][0]]=(int(s[1]),int(s[2]),float(s[3]))
        elif s[0]=='verts': on=True
        elif on and re.match(r'^-?\d',s[0]):
            if len(s)==1: B.append(([int(s[0])]*3,[1,0,0],[0,0,0]))
            else: B.append(([int(x) for x in s[:3]],[float(x) for x in s[3:6]],[float(x) for x in s[6:9]]))
        elif on and s[0]!="material": on=False
    assert len(B)==len(V2),(p,len(B),len(V2))
    k=[abs(base[sc[a][0]][i]-base[sc[a][1]][i])/sc[a][2] for i,a in enumerate('xyz')] if sc else [1,1,1]
    return B,T2,F2,k
H='pack/x/'
pieces={'eyes':clo(H+'eyes/low-poly/low-poly')}
teeth=[f for g,f in F if g in('helper-upper-teeth','helper-lower-teeth')]
used=sorted({v-1 for f in teeth for v,_ in f}|{v-1 for f in faces for v,_ in f}|{i for B,_,_,_ in pieces.values() for b in B for i in b[0]})
idx={v:i for i,v in enumerate(used)}; print('pool',len(used))
eyeV=[idx[i] for b in pieces['eyes'][0] for i in b[0]]
P=base[used]
hv=np.array([v-1 for f in faces for v,_ in f]); chin_top=(base[hv][:,1].max())
eyeC=P[eyeV].mean(0); S=0.1*1.0
org=np.array([0,eyeC[1]-0.08*1.0,eyeC[2]-0.86]) # pivot of the game's head, relative to the eyes
P=(P-org)*S
L=lambda n:{'l':n.replace('*','l'),'r':n.replace('*','r')}
EX='expression/units/caucasian/'
morph={ # name: [(target, factor)]
 'shapeB':[(M+'african-male-young',1),(M+'caucasian-male-young',-1)],
 'shapeC':[(M+'asian-male-young',1),(M+'caucasian-male-young',-1)],
 'old':[('head/head-age-incr',1)],'young':[('head/head-age-decr',1)],'fat':[('head/head-fat-incr',1)],'thin':[('head/head-fat-decr',1)],
 'oval':[('head/head-oval',1)],'round':[('head/head-round',1)],'rect':[('head/head-rectangular',1)],'square':[('head/head-square',1)],'tri':[('head/head-triangular',1)],'invtri':[('head/head-invertedtriangular',1)],'diamond':[('head/head-diamond',1)],
 'long':[('head/head-scale-vert-incr',1)],'short':[('head/head-scale-vert-decr',1)],
 'chinW+':[('chin/chin-width-incr',1)],'chinW-':[('chin/chin-width-decr',1)],'chinP+':[('chin/chin-prominent-incr',1)],'chinP-':[('chin/chin-prominent-decr',1)],'chinH+':[('chin/chin-height-incr',1)],'chinH-':[('chin/chin-height-decr',1)],'jaw+':[('chin/chin-bones-incr',1)],'jaw-':[('chin/chin-bones-decr',1)],'cleft':[('chin/chin-cleft-incr',1)],
 'noseW+':[('nose/nose-scale-horiz-incr',1)],'noseW-':[('nose/nose-scale-horiz-decr',1)],'noseL+':[('nose/nose-scale-vert-incr',1)],'noseL-':[('nose/nose-scale-vert-decr',1)],'noseD+':[('nose/nose-scale-depth-incr',1)],'noseD-':[('nose/nose-scale-depth-decr',1)],'hump':[('nose/nose-hump-incr',1)],'tipUp':[('nose/nose-point-up',1)],'tipDown':[('nose/nose-point-down',1)],
 'mouthW+':[('mouth/mouth-scale-horiz-incr',1)],'mouthW-':[('mouth/mouth-scale-horiz-decr',1)],
 'lips+':[('mouth/mouth-upperlip-volume-incr',1),('mouth/mouth-lowerlip-volume-incr',1),('mouth/mouth-upperlip-height-incr',.5),('mouth/mouth-lowerlip-height-incr',.5)],'lips-':[('mouth/mouth-upperlip-volume-decr',1),('mouth/mouth-lowerlip-volume-decr',1),('mouth/mouth-upperlip-height-decr',.5)],
 'eye+':[('eyes/l-eye-scale-incr',1),('eyes/r-eye-scale-incr',1)],'eye-':[('eyes/l-eye-scale-decr',1),('eyes/r-eye-scale-decr',1)],'eyeIn':[('eyes/l-eye-trans-in',1),('eyes/r-eye-trans-in',1)],'eyeOut':[('eyes/l-eye-trans-out',1),('eyes/r-eye-trans-out',1)],
 'browF':[('eyebrows/eyebrows-trans-forward',1)],'browD':[('eyebrows/eyebrows-trans-down',1)],'browU':[('eyebrows/eyebrows-trans-up',1)],
 'cheek+':[('cheek/l-cheek-bones-incr',1),('cheek/r-cheek-bones-incr',1)],'cheekV-':[('cheek/l-cheek-volume-decr',1),('cheek/r-cheek-volume-decr',1)],'cheekV+':[('cheek/l-cheek-volume-incr',1),('cheek/r-cheek-volume-incr',1)],
 'ear+':[('ears/l-ear-scale-incr',1),('ears/r-ear-scale-incr',1)],'earOut':[('ears/l-ear-wing-incr',1),('ears/r-ear-wing-incr',1)],
 'forehead+':[('forehead/forehead-scale-vert-incr',1)],
 'headW+':[('head/head-scale-horiz-incr',1)],'headW-':[('head/head-scale-horiz-decr',1)],
 'temple+':[('forehead/forehead-temple-incr',1)],'temple-':[('forehead/forehead-temple-decr',1)],'forehead-':[('forehead/forehead-scale-vert-decr',1)],'nubian':[('forehead/forehead-nubian-incr',1)],
 **{k:[('eyes/%s-eye-%s'%(e,t),1) for e in 'lr'] for k,t in {'eyeH+':'height2-incr','eyeH-':'height2-decr','lidIn+':'height1-incr','lidIn-':'height1-decr','lidOut+':'height3-incr','lidOut-':'height3-decr','eyeUp':'trans-up','eyeDown':'trans-down','slantUp':'corner2-up','slantDown':'corner2-down','innerUp':'corner1-up','innerDown':'corner1-down','bag+':'bag-incr','fold':'eyefold-convex','foldDown':'eyefold-down','eyeW+':'push2-out','eyeW-':'push2-in'}.items()},
 'browUp':[('eyebrows/eyebrows-angle-up',1)],'browDn':[('eyebrows/eyebrows-angle-down',1)],'browB':[('eyebrows/eyebrows-trans-backward',1)],
 **{k:[('nose/nose-'+t,1)] for k,t in {'flare+':'flaring-incr','flare-':'flaring-decr','nostril+':'nostrils-width-incr','nostril-':'nostrils-width-decr','tipW+':'point-width-incr','tipW-':'point-width-decr','noseUp':'trans-up','noseDown':'trans-down','bridge+':'width1-incr','bridge-':'width1-decr','mid+':'width2-incr','mid-':'width2-decr','base+':'width3-incr','base-':'width3-decr','septum+':'septumangle-incr','septum-':'septumangle-decr','concave':'curve-concave','noseV+':'volume-incr','noseV-':'volume-decr','baseUp':'base-up','baseDown':'base-down'}.items()},
 **{k:[('mouth/mouth-'+t,1)] for k,t in {'mouthUp':'trans-up','mouthDown':'trans-down','mouthF':'trans-forward','mouthB':'trans-backward','upLip+':'upperlip-height-incr','upLip-':'upperlip-height-decr','loLip+':'lowerlip-height-incr','loLip-':'lowerlip-height-decr','bow+':'cupidsbow-incr','bow-':'cupidsbow-decr','cornerUp':'angles-up','cornerDown':'angles-down','laugh':'laugh-lines-in','dimple':'dimples-in'}.items()},
 'progn+':[('chin/chin-prognathism-incr',1)],'progn-':[('chin/chin-prognathism-decr',1)],'jawDrop+':[('chin/chin-jaw-drop-incr',1)],'jawDrop-':[('chin/chin-jaw-drop-decr',1)],'chinTri':[('chin/chin-triangle',1)],
 'cheekUp':[('cheek/l-cheek-trans-up',1),('cheek/r-cheek-trans-up',1)],'cheekDown':[('cheek/l-cheek-trans-down',1),('cheek/r-cheek-trans-down',1)],'cheekIn-':[('cheek/l-cheek-inner-decr',1),('cheek/r-cheek-inner-decr',1)],
 'smile':[(EX+'mouth-corner-puller',1)],'grin':[(EX+'mouth-upward-retraction',1)],'part':[(EX+'mouth-parling',1)],'open':[(EX+'mouth-open',1)],'pullLow':[(EX+'mouth-depression',1)],'retract':[(EX+'mouth-retraction',1)],'squint':[(EX+'eye-left-slit',1),(EX+'eye-right-slit',1)],
 'neckW':[('neck/neck-scale-horiz-incr',1),('neck/neck-scale-depth-incr',1)]}
blob=bytearray(); man={'morphs':[],'pieces':{},'crop':[CX0,CX1,CY0,CY1]}
def put(a,t):
    while len(blob)%4: blob.append(0)
    o=len(blob); b=np.asarray(a,t).tobytes(); blob.extend(b); return [o,int(np.asarray(a).size)]
man['n']=len(used); man['pos']=put(P.ravel(),np.float32)
for k,L2 in morph.items():
    d=sum(tgt(p)*f for p,f in L2)[used]*S
    if k in('shapeB','shapeC'): d=d-d[eyeV].mean(0)*[0,1,1] # taller or shorter bodies must not move the head
    ids=np.nonzero(np.abs(d).max(1)>3e-5)[0]; m=float(np.abs(d).max())
    man['morphs'].append({'k':k,'s':m/32767,'i':put(ids,np.uint16),'d':put(np.round(d[ids]/m*32767).ravel(),np.int16)})
def split(F2,T2,vm):
    key={};out=[];I=[]
    for f in F2:
        f=f[1] if isinstance(f[0],str) else f
        q=[key.setdefault(c,len(key)) for c in f]
        for i in range(1,len(q)-1): I+= [q[0],q[i],q[i+1]]
    ks=list(key); return [vm(v-1) for v,_ in ks],np.array([T2[t-1] for _,t in ks]),I
vi,uv,I=split(faces,T,lambda v:idx[v])
uv2=np.stack([(uv[:,0]-CX0)/(CX1-CX0),((uv[:,1])-(1-CY1))/(CY1-CY0)],1)
man['head']={'v':put(vi,np.uint16),'uv':put(np.clip(np.round(uv2*65535),0,65535).ravel(),np.uint16),'i':put(I,np.uint16)}
tv=sorted({v-1 for f in teeth for v,_ in f}); tm={v:i for i,v in enumerate(tv)}
pieces['teeth']=([([v]*3,[1,0,0],[0,0,0]) for v in tv],T,[('t',[(tm[v-1]+1,t) for v,t in f]) for f in teeth],[1,1,1])
for n,(B,T2,F2,k) in pieces.items():
    vi2,u,I2=split(F2,T2,lambda v:v); assert max(I2)<65536
    b=[B[v] for v in vi2]
    man['pieces'][n]={'r':put([idx[i] for x in b for i in x[0]],np.uint16),'w':put([w for x in b for w in x[1]],np.float32),'o':put([o*k[j]*S for x in b for j,o in enumerate(x[2])],np.float32),'uv':put(np.clip(np.round(u*65535),0,65535).ravel(),np.uint16),'i':put(I2,np.uint16)}
# ---- position of every texture pixel on the head, to paint beards and hairlines where they belong
W=512; Hh=int(round(W*(CY1-CY0)/(CX1-CX0))); print('tex',W,Hh); pm=np.full((Hh,W,3),np.nan)
px=np.stack([uv2[:,0]*W,(1-uv2[:,1])*Hh],1); pv=P[vi]
for a,b,c in np.array(I).reshape(-1,3):
    A,B_,C=px[a],px[b],px[c]; x0,x1=int(max(0,min(A[0],B_[0],C[0])-1)),int(min(W-1,max(A[0],B_[0],C[0])+1)); y0,y1=int(max(0,min(A[1],B_[1],C[1])-1)),int(min(Hh-1,max(A[1],B_[1],C[1])+1))
    X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(B_[1]-C[1])*(A[0]-C[0])+(C[0]-B_[0])*(A[1]-C[1])
    if abs(d)<1e-9: continue
    l1=((B_[1]-C[1])*(X-C[0])+(C[0]-B_[0])*(Y-C[1]))/d; l2=((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/d; l3=1-l1-l2; ok=(l1>=-.02)&(l2>=-.02)&(l3>=-.02)
    pm[y0:y1+1,x0:x1+1][ok]=(l1[...,None]*pv[a]+l2[...,None]*pv[b]+l3[...,None]*pv[c])[ok]
np.save('pm.npy',pm); np.save('P.npy',P); json.dump(man,open(OUT+'/head.json','w'),separators=(',',':')); open(OUT+'/head.bin','wb').write(blob); print('bin',len(blob))
lo=P[sorted({v for v in vi})]; print('head box',lo.min(0),lo.max(0),'eyes',P[eyeV].mean(0)); 
for n in pieces: print(n,len(pieces[n][0]))
