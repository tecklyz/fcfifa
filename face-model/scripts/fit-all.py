import os
for v in('OMP_NUM_THREADS','VECLIB_MAXIMUM_THREADS','OPENBLAS_NUM_THREADS'): os.environ[v]='1'
import sys,json;sys.argv=['x'];sys.path=[p for p in sys.path if p]
exec(open('fit.py').read().split("if __name__=='__main__':")[0])
import multiprocessing as mp,time
def job(a):
    q,r,tone,asia=a
    try:
        y=r['yaw'];st=(-.2,0,.2) if abs(y)<.1 else (-.45,-.2,.2,.45)
        W,e,yw=solve(q,[q],'dk' if tone>=5 else 'lt','asia' if asia else [0,0,0,.05,.4,.75,.9,1][tone],reg=.22,verbose=0,recs=[r],its=7,starts=st)
        L=lms(r);w=r['w'];br=[]
        for k in('lb','rb'):
            b=L[k]
            if len(b)==6: x=b[:,0];sl=np.polyfit(x[[0,1,2,3,4,5]],b[:,1],1);res=b[:,1]-np.polyval(sl,x);br.append([(b[4,1]-b[1,1])/w])
        return q,dict(W=W,err=round(e,2),yaw=round(yw,2),br=round(float(np.mean(br)),4) if br else None)
    except Exception as ex: return q,dict(bad=str(ex)[:80])
if __name__=='__main__':
    M=json.load(open('res/matched2.json'));looks={}
    s=open('src/data/player-looks.js').read();s=s[s.index('LOOK_LIST = `')+13:];s=s[:s.index('`')]
    for l in s.strip().split('\n'):
        a,c=l.split(': ')
        for i,x in enumerate(c.split(', ')):looks[f'{a}#{i+1}']=x
    R={json.loads(l)['f'][:-4]:json.loads(l) for l in open('lab/all_lm.jsonl')}
    J={}
    for k,v in M.items():
        q=v['p'].split('/')[-1];c=looks.get(k,'=')
        if c[0]=='=' or q not in R or k in('SAN#5','SAN#9','CZE#6','EGY#5','PER#11','LIL#8'): continue
        r=R[q]
        if r['n'] and r['w']>=64 and abs(r['yaw'])<1.2: J[v['n']]=(v['n'],r,int(c[0]),k[:3] in('JPN','KOR'))
    J=list(J.values());N=int(os.environ.get('LIM',0));J=J[:N] if N else J
    print(len(J),flush=True);t=time.time();O={}
    with mp.get_context('fork').Pool(6) as p:
        for i,(q,o) in enumerate(p.imap_unordered(job,J,chunksize=2)):
            O[q]=o
            if i%50==49: print(i+1,round(time.time()-t),flush=True);json.dump(O,open('lab/all.json','w'))
    json.dump(O,open('lab/all.json','w'));print('done',round(time.time()-t))
