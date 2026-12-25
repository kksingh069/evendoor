# Lights the wall. usage: wall.py <all|nail|paint|hole|print> <pixels per cm> <samples>
import common as K
from common import *
import numpy as np
from wallmaps import BOX
MODE,PPC,SPP=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]); part='nail' if MODE=='print' else MODE
S=K.start(); bpy.data.objects.remove(bpy.data.objects['key'])
(x0,x1,y0,y1),_=BOX[part]; h=np.load(A+f'w_{part}_h.npy'); H,W=h.shape
st=max(1,round(W/(1500 if part!='all' else 1700))); hh=h[::st,::st]; ny,nx=hh.shape
import cv2; low=cv2.GaussianBlur(h,(0,0),st*.7)[::st,::st]
X,Y=np.meshgrid(x0+(np.arange(nx)*st+.5)*(x1-x0)/W,y1-(np.arange(ny)*st+.5)*(y1-y0)/H)
co=np.stack([X,Y,low],-1).reshape(-1,3).astype(np.float32); i=np.arange(ny*nx).reshape(ny,nx); q=np.stack([i[1:,:-1],i[1:,1:],i[:-1,1:],i[:-1,:-1]],-1).reshape(-1,4)
me=bpy.data.meshes.new('w'); me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index',q.ravel().astype(np.int32)); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(q),bool)); me.update()
uv=me.uv_layers.new(); u=np.stack([(X-x0)/(x1-x0),(Y-y0)/(y1-y0)],-1).reshape(-1,2).astype(np.float32); uv.data.foreach_set('uv',u[q.ravel()].ravel())
o=link(bpy.data.objects.new('wall',me)); g=G('wall'); o.data.materials.append(g.m)
hi=h-cv2.GaussianBlur(h,(0,0),st*1.2); np.clip(hi,-.25,.25,out=hi); im=bpy.data.images.new('h',W,H,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.repeat((hi+.5)[::-1,:,None],4,2).ravel().astype(np.float32))
uvn=g.t.nodes.new('ShaderNodeTexCoord').outputs['UV']
def img(i): n=g.t.nodes.new('ShaderNodeTexImage'); n.image=i; g.L.new(uvn,n.inputs[0]); return n.outputs[0]
g.set('Base Color',img(bpy.data.images.load(A+f'w_{part}_c.png'))); g.set('Roughness',.92)
g.bump(g.m_('ADD',img(im),g.m_('ADD',g.m_('MULTIPLY',g.noise(g.co,9,6,.7),.030,False),g.m_('MULTIPLY',g.noise(g.co,1.6,5,.6),.045,False),False),False),1)
if MODE=='print':                                   # move-in day: a phone photo with flash, cooler, flatter
    world((.75,.85,1),.75); area((-50,16,60),(5,5),21000,(1,.97,.92),(-55,4,0)); area((-120,60,80),(60,60),30000,(.85,.92,1),(-55,4,0))
else:
    world((.36,.40,.48),.22)
    d=Vector((-.86,.36,.335)).normalized(); sun=bpy.data.lights.new('s','SUN'); sun.energy=7.6; sun.color=(1,.74,.46); sun.angle=math.radians(2.2); so=link(bpy.data.objects.new('s',sun)); so.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    area((130,40,120),(120,90),42000,(.72,.84,1),(20,0,0))
    # window bars, far enough to throw soft shadows across the wall
    blk=G('blk'); blk.set('Base Color',(0,0,0)); F=Matrix.Translation(d*170)@d.to_track_quat('Z','Y').to_matrix().to_4x4(); bm=bmesh.new()
    def bar(cx,cy,w_,h_,r=0):
        M=Matrix.Translation((cx,cy,0))@Matrix.Rotation(r,4,'Z'); bm.faces.new([bm.verts.new(M@Vector(p)) for p in ((-w_/2,-h_/2,0),(w_/2,-h_/2,0),(w_/2,h_/2,0),(-w_/2,h_/2,0))])
    R=random.Random(5)
    for x in (-37,-19.5,2.4,17,33): bar(x,0,2.2,400)
    bar(0,27,300,3.2); bar(0,-31,300,3.2)
    for _ in range(90):
        cx,cy,a,L_=R.gauss(30,13),R.gauss(24,12),R.uniform(0,6.28),R.uniform(5,11); M=Matrix.Translation((cx,cy,R.uniform(20,70)))@Matrix.Rotation(a,4,'Z')
        bm.faces.new([bm.verts.new(M@Vector((L_*(t/6-.5),s_*L_*.19*math.sin(math.pi*min(1,t/6+.02)),0))) for s_,ts in ((1,range(0,7)),(-1,range(5,0,-1))) for t in ts])
    m2=bpy.data.meshes.new('g'); bm.to_mesh(m2); go=link(bpy.data.objects.new('g',m2)); go.matrix_world=F; go.data.materials.append(blk.m); go.visible_camera=False; go.visible_diffuse=False; go.visible_glossy=False
pad={'all':3}.get(part,1.0); crop=(x0+pad,x1-pad,y0+pad,y1-pad)
if MODE=='print': crop=(-65.2,-44.8,-3.6,11.4)
camera(-90,90,-50,50,320,None if part=='all' else crop,PPC,SPP); shoot('wall_'+MODE); print('BOX',MODE,(-90,90,-50,50) if part=='all' else crop)
