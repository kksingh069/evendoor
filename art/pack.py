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
