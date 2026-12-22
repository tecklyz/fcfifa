import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
OUT=sys.argv[1]; pm=np.load('pm.npy'); H,W,_=pm.shape; X,Y,Z=[pm[...,i] for i in range(3)]; ok=~np.isnan(Y)
near=distance_transform_edt(~ok,return_distances=False,return_indices=True); X,Y,Z=[a[near[0],near[1]] for a in(X,Y,Z)]; ax=np.abs(X)
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
rng=np.random.default_rng(4)
ear=(ax>.0765)&(Z>-.035)&(Z<.028)&(Y>-.045)&(Y<.035)
# hairline: height of the lowest scalp hair for each depth z
hl=np.interp(Z,[-.12,-.05,-.03,-.012,.0,.022,.03,.045,.062,.075,.13],[-.066,-.062,-.03,.028,.03,-.012,.026,.058,.074,.08,.08])
hl=hl+np.where(Z>.05,-.004*(1-ss(0,.03,ax)),0)
scalp=ss(-.004,.006,Y-hl+gaussian_filter(rng.normal(size=Y.shape),1.2)*.006)*(~ear)
def skin(src,out,ext=0):
    im=Image.open(src).convert('RGB'); s=im.size[0]; a=np.asarray(im.crop((int(.625*s),int(.165*s),s,int(.86*s))).resize((W,H),Image.LANCZOS))/255.
    a=a[near[0],near[1]] ; l=lin(a); cheek=ok&(Y<-.0)&(Y>-.05)&(ax>.03)&(ax<.07)&(Z>.03); m=l[cheek].mean(0); r=l/m
    lum=r.mean(2,keepdims=True); hp=np.clip(lum/np.maximum(gaussian_filter(lum[...,0],6)[...,None],1e-3),.6,1.4)
    wide=np.clip(gaussian_filter(np.maximum(np.maximum(scalp,(ext>0)*(Y-hl>-ext)*(Z<.075)*(~ear)),((Z<.03)&(Y>-.09)&~ear&(Z<.0))*1.0),5)*1.2,0,1)[...,None]
    r=r*(1-wide)+np.array([1.0,.97,.95])*(1+(hp-1)*.35)*wide
    Image.fromarray((np.clip(srgb(np.clip(r*.5,0,1)),0,1)*255).astype('uint8')).save(OUT+'/'+out,quality=86); print(out,m)
K='pack/x/skins/'
skin(K+'young_caucasian_male2/young_lightskinned_male_diffuse2.png','skin-a.jpg'); skin(K+'young_african_male/young_darkskinned_male_diffuse.png','skin-b.jpg',.024); skin(K+'young_asian_male/young_lightskinned_male_diffuse3.png','skin-c.jpg')
# hairs: fine grain that reads as follicles
n=rng.normal(size=(H,W)); grain=gaussian_filter(n,.7); grain=(grain-grain.mean())/grain.std(); dots=np.clip(.74+.22*grain,0,1); fine=np.clip(.9+.16*grain,0,1)
wob=gaussian_filter(rng.normal(size=(H,W)),3); wob=wob/wob.std()*.0018
yu=np.interp(Z,[0,.012,.035,.06,.085,.13],[-.004,-.012,-.034,-.047,-.058,-.058]) # upper edge of a beard from the sideburn to the mouth
lip=(X/.0285)**2+((Y+.0632)/.0125)**2
must=ss(1.2,.75,(ax/.034)**2)*ss(-.0565,-.053,Y+wob*.5)*ss(-.034,-.039,Y+wob*.5)*(Z>.06)
body=ss(.004,-.004,Y-yu+wob)*ss(-.002,.006,Z+.0)*ss(.9,1.25,lip)*(~ear)
join=ss(.024,.028,ax)*ss(.041,.034,ax)*ss(-.043,-.048,Y)*(Z>.055)*ss(-.1,-.08,Y)
full=np.clip(np.maximum.reduce([must,body,join]),0,1)
goat=np.maximum(must,body*ss(.034,.026,ax)*(Z>.045)); 
for a,n2 in((gaussian_filter(full,.8)*fine,'beard'),(gaussian_filter(full,2)*dots,'stubble'),(goat*fine,'goatee'),(must*fine,'moustache'),(gaussian_filter(scalp,1)*dots,'scalp')):
    a=np.where(ok,a,a); Image.fromarray(np.dstack([np.full((H,W),255,'uint8'),(np.clip(a,0,1)*255).astype('uint8')]),'LA').convert('RGBA').save(OUT+'/m-%s.webp'%n2,quality=60,alpha_quality=70)
def gray(src,out,size,avg=.45,cr=None):
    im=Image.open(src).convert('RGBA'); 
    im=im.resize(size,Image.LANCZOS); a=np.asarray(im)/255.; l=lin(a[...,:3]).mean(2); al=a[...,3]; m=l[al>.5].mean() if (al>.5).any() else 1; g=srgb(np.clip(l/m*avg,0,1))
    fill=distance_transform_edt(al<.3,return_distances=False,return_indices=True); g=g[fill[0],fill[1]]
    Image.fromarray((np.dstack([g,g,g,al])*255).astype('uint8'),'RGBA').save(OUT+'/'+out,quality=78,alpha_quality=80)
for n2 in('short01','short02','short03','short04','long01','ponytail01'): gray(f'pack/x/hair/{n2}/{n2}_diffuse.png',f'h-{n2}.webp',(512,512))
gray('pack/x/hair/afro01/afro_diffuse.png','h-afro01.webp',(512,512))
for n2 in('001','009','012','010'): gray(f'pack/x/eyebrows/eyebrow{n2}/eyebrow{n2}.png',f'brow{n2}.webp',(256,256))
gray('pack/x/eyelashes/eyelashes01/eyelashes01.png','lash.webp',(256,256))
for n2 in('brown','brownlight','blue','green'): Image.open(f'pack/x/eyes/materials/{n2}_eye.png').convert('RGB').resize((256,256),Image.LANCZOS).save(OUT+f'/eye-{n2}.jpg',quality=85)
p=Image.new('RGB',(W*4,H)); 
for i,n2 in enumerate(('beard','goatee','scalp')): 
    b=Image.open(OUT+'/skin-a.jpg').copy(); m=Image.open(OUT+f'/m-{n2}.webp'); b.paste(Image.new('RGB',(W,H),(30,20,10)),(0,0),m.split()[3]); p.paste(b,(i*W,0))
p.paste(Image.open(OUT+'/skin-b.jpg'),(3*W,0)); p.rotate(90,expand=True).resize((949,2048)).save('masks.png')
