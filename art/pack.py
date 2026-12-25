import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,json,math,sys,shutil
O='/home/claude/evendoor/web/public/real/'; q=lambda n,im,k: cv2.imwrite(O+n,im,[cv2.IMWRITE_WEBP_QUALITY,k])
rd=lambda n: cv2.imread(n)[...,:3]
if os.path.exists('desk_desk.png'):
    d=rd('desk_desk.png'); q('desk.webp',d,82); q('desk-small.webp',cv2.resize(d,(2200,1650),interpolation=cv2.INTER_AREA),82); s=d
else: s=rd('s_without.png'); q('desk.webp',s,85); q('desk-small.webp',s,85)
q('desk-soft.webp',cv2.GaussianBlur(cv2.resize(s,(900,675),interpolation=cv2.INTER_AREA),(0,0),9),80)
if os.path.exists('desk_detail.png'): q('detail.webp',rd('desk_detail.png'),84); det=[-2,-4,15,6]
else: q('detail.webp',np.zeros((8,8,3),np.uint8),90); det=[900,900,901,901]
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
a,b=[lin(rd(n).astype(np.float32)/255) for n in('s_with.png','s_without.png')]
r=np.clip((a+.004)/(b+.004),0,1); H,W=r.shape[:2]; box=[-3,-15.5,14.5,0.5]
X=lambda x:int((x+27)/54*W); Y=lambda y:int((20.25-y)/40.5*H); r=r[Y(box[3]):Y(box[1]),X(box[0]):X(box[2])]
r=np.where(r>.965,1,r); r=cv2.GaussianBlur(r,(0,0),.8); q('shade.webp',(cv2.resize(r,(1024,int(1024*r.shape[0]/r.shape[1])),interpolation=cv2.INTER_CUBIC).clip(0,1)*255).astype(np.uint8),88)
json.dump({'detail':det,'shade':box},open(O+'boxes.json','w'))
q('key-col.webp',rd('key_col.png'),86); q('key-nor.webp',rd('key_nor.png'),92)
g=lambda n:cv2.resize(cv2.imread(n,0),(2048,2048),interpolation=cv2.INTER_CUBIC); q('key-orm.webp',cv2.merge([np.full((2048,2048),255,np.uint8),g('key_rgh.png'),g('key_ao.png')]),90)
e=np.ascontiguousarray(np.load('env.npy')); h,w=128,256
v,u=np.mgrid[0:h,0:w]; ph=((u+.5)/w-.5)*2*math.pi; t=(.5-(v+.5)/h)*math.pi; dx,dy,dz=np.cos(t)*np.cos(ph),np.sin(t),np.cos(t)*np.sin(ph)
lon=np.arctan2(dx,dy); lat=np.arcsin(dz); mx=((lon/(2*math.pi)+.5)*e.shape[1]-.5).astype(np.float32); my=((.5-lat/math.pi)*e.shape[0]-.5).astype(np.float32)
cv2.imwrite(O+'window.hdr',cv2.remap(cv2.GaussianBlur(e,(0,0),1),mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)); shutil.copy('key-small.glb',O+'key.glb')
for f in sorted(os.listdir(O)): print(f,os.path.getsize(O+f)//1024,'KB')
# ---- door, wall, photo ----
def pair(name,im,k,s=.55):
    q(name+'.webp',im,k); sm=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); q(name+'-s.webp',sm,k-2)
if os.path.exists('door_frame.png'):
    f=cv2.imread('door_frame.png',cv2.IMREAD_UNCHANGED).copy(); a=f[...,3]                    # colour bleeds under the see-through part, so its edge has no halo
    b=cv2.inpaint(cv2.resize(f[...,:3],None,fx=.125,fy=.125),cv2.resize((a<250).astype(np.uint8),(f.shape[1]//8,f.shape[0]//8),interpolation=cv2.INTER_NEAREST),3,cv2.INPAINT_TELEA) if False else cv2.dilate(f[...,:3],np.ones((9,9)))
    f[...,:3]=np.where(a[...,None]<250,b,f[...,:3]); pair('door-frame',f,80)
if os.path.exists('door_leaf.png'): pair('door-leaf',rd('door_leaf.png'),82)
if os.path.exists('door_lock.png'): pair('door-lock',rd('door_lock.png'),84,.6)
pair('wall',rd('wall_all.png'),80,.5)
for m in ('nail','paint','hole'): pair('wall-'+m,rd(f'wall_{m}.png'),82,.6)
from PIL import Image,ImageDraw,ImageFont
P=60; W_,H_=round(22.4*P),round(18.6*P); ph=cv2.resize(rd('wall_print.png'),(round(20.4*P),round(15*P)),interpolation=cv2.INTER_AREA).astype(np.float32)
yy,xx=np.mgrid[-1:1:ph.shape[0]*1j,-1:1:ph.shape[1]*1j]; ph*=(1.04-.26*np.clip(np.hypot(xx,yy)-.35,0,2)**1.5)[...,None]
rng=np.random.default_rng(2); card=np.full((H_,W_,3),(214,226,232),np.float32); card*=1-.05*cv2.GaussianBlur(rng.random((H_,W_),dtype=np.float32),(0,0),40)[...,None]; card+=rng.normal(0,1.3,(H_,W_,1))
card[P:P+ph.shape[0],P:P+ph.shape[1]]=ph
im=Image.fromarray(np.clip(card,0,255).astype(np.uint8)[...,::-1]); d=ImageDraw.Draw(im); d.text((P*1.5,H_-P*2.35),'Move-in day, 1 March',font=ImageFont.truetype('f/homemade-apple-latin-400-normal.ttf',62),fill=(32,40,92))
cv2.imwrite(O+'print.webp',np.asarray(im)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,86])
pp=rd('paper.png')[3250:3500,200:2300]; pp=rd('paper.png'); blank=pp[1750:2950] if False else None
r2=np.random.default_rng(8); n=lambda k:cv2.resize(r2.random((1100//k+2,800//k+2),dtype=np.float32),(800,1100),interpolation=cv2.INTER_CUBIC)
t=np.full((1100,800,3),(196,216,226),np.float32)*(1-.10*(n(220)-.5)-.05*(n(50)-.5)-.035*(n(3)-.5))[...,None]
for y in (367,733): g=np.exp(-((np.arange(1100)-y)/5.)**2)-.7*np.exp(-((np.arange(1100)-y-9)/7.)**2); t*=(1-.09*g)[:,None,None]
q('paper.webp',np.clip(t,0,255).astype(np.uint8),84)
