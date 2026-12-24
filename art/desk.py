# The desk: wood, folded agreement, pen, glass of chai, morning light through a window grille.
# usage: desk.py <width> <samples> <mode: desk|full|shadow>
import bpy,bmesh,math,sys,random
from mathutils import Vector,noise,Matrix
W,SPP,MODE=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
A='/home/claude/evendoor-art/'
bpy.ops.wm.open_mainfile(filepath=A+'key.blend'); S=bpy.context.scene; key=bpy.data.objects['key']
def link(o): S.collection.objects.link(o); return o
class G:                                   # small helper for materials
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.L=s.t.links
        s.b=s.t.nodes.new('ShaderNodeBsdfPrincipled'); o=s.t.nodes.new('ShaderNodeOutputMaterial'); s.L.new(s.b.outputs[0],o.inputs[0]); s.co=s.t.nodes.new('ShaderNodeTexCoord').outputs['Object']
    def m_(s,op,a,b=0,c=True):
        n=s.t.nodes.new('ShaderNodeMath'); n.operation=op; n.use_clamp=c
        for i,x in enumerate((a,b)):
            if isinstance(x,(int,float)): n.inputs[i].default_value=x
            else: s.L.new(x,n.inputs[i])
        return n.outputs[0]
    def map(s,sc,rot=0,off=(0,0,0),v=None):
        n=s.t.nodes.new('ShaderNodeMapping'); s.L.new(v or s.co,n.inputs[0]); n.inputs['Scale'].default_value=sc; n.inputs['Rotation'].default_value=(0,0,rot); n.inputs['Location'].default_value=off; return n.outputs[0]
    def noise(s,v,sc,d=6,r=.6,di=0):
        n=s.t.nodes.new('ShaderNodeTexNoise'); s.L.new(v,n.inputs['Vector']); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=d; n.inputs['Roughness'].default_value=r; n.inputs['Distortion'].default_value=di; return n.outputs[0]
    def r(s,x,a,b,lo=0,hi=1):
        n=s.t.nodes.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; s.L.new(x,n.inputs[0])
        for i,v in ((1,a),(2,b),(3,lo),(4,hi)): n.inputs[i].default_value=v
        return n.outputs[0]
    def mix(s,f,a,b):
        n=s.t.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; s.L.new(f,n.inputs[0])
        for i,x in ((6,a),(7,b)):
            if isinstance(x,tuple): n.inputs[i].default_value=(*x,1)
            else: s.L.new(x,n.inputs[i])
        return n.outputs[2]
    def set(s,k,x):
        i=s.b.inputs[k]
        if isinstance(x,(int,float)): i.default_value=x
        elif isinstance(x,tuple): i.default_value=(*x,1)
        else: s.L.new(x,i)
    def bump(s,h,d=1):
        n=s.t.nodes.new('ShaderNodeBump'); n.inputs['Distance'].default_value=d; s.L.new(h,n.inputs['Height']); s.L.new(n.outputs[0],s.b.inputs['Normal'])
def smooth(o):
    for p in o.data.polygons: p.use_smooth=True
    return o
# --- wood boards, grain runs left to right ---
def board(y0,y1,seed):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); 
    for v in bm.verts: v.co=Vector((v.co.x*140,(y0+y1)/2+v.co.y*(y1-y0-.05),-1.5+v.co.z*3))
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.09,segments=3,affect='EDGES'); me=bpy.data.meshes.new('b'); bm.to_mesh(me); o=smooth(link(bpy.data.objects.new('board',me)))
    g=G('wood%d'%seed); off=(seed*37.1,seed*11.7,seed*5.3)
    warp=g.noise(g.map((.018,.11,.1),off=off),1,2,.4)
    # growth rings: distance across the board, bent by slow noise
    sep=g.t.nodes.new('ShaderNodeSeparateXYZ'); g.L.new(g.co,sep.inputs[0])
    across=g.m_('ADD',g.m_('MULTIPLY',sep.outputs[1],.55,False),g.m_('MULTIPLY',warp,10,False),False)
    ring=g.m_('ABSOLUTE',g.m_('SUBTRACT',g.m_('FRACT',across,0,False),.5,False),0,False)
    ring=g.r(ring,.03,.5); fib=g.noise(g.map((.10,5.5,1),off=off),1.6,9,.72); pore=g.r(g.noise(g.map((.55,17,1),off=off),1,3,.6),.60,.70)
    tone=g.noise(g.map((.03,.12,1),off=off),1,4,.5)
    grain=g.m_('ADD',g.m_('MULTIPLY',ring,.20),g.m_('MULTIPLY',fib,.88))
    sh=(seed%3-1)*.10+1
    c=g.mix(g.r(grain,.28,.86),(.050*sh,.025*sh,.014*sh),(.175*sh,.095*sh,.050*sh)); c=g.mix(g.r(tone,.4,.75,0,.5),c,(.105,.052,.028)); c=g.mix(g.m_('MULTIPLY',pore,.7),c,(.018,.008,.004))
    w=g.r(g.noise(g.map((.35,.35,.35),off=off),1,6,.65),.52,.72); c=g.mix(g.m_('MULTIPLY',w,.16),c,(.30,.17,.085))
    scr=g.noise(g.map((.12,16,1),.55,off),1,2,.5); scr=g.m_('MULTIPLY',g.r(g.m_('ABSOLUTE',g.m_('SUBTRACT',scr,.5,False),0),0,.006,1,0),g.r(g.noise(g.map((.2,.2,.2),off=off),1,2),.52,.62)); c=g.mix(g.m_('MULTIPLY',scr,.35),c,(.32,.19,.10))
    g.set('Base Color',c); g.set('Roughness',g.m_('ADD',.36,g.m_('ADD',g.m_('MULTIPLY',w,.2),g.m_('MULTIPLY',fib,.18))))
    g.bump(g.m_('SUBTRACT',g.m_('MULTIPLY',grain,.03,False),g.m_('ADD',g.m_('MULTIPLY',pore,.03,False),g.m_('MULTIPLY',scr,.02,False),False),False),.9); o.data.materials.append(g.m)
ys=[-34,-22.5,-9.2,3.6,15.4,28,40]
for i,(a,b) in enumerate(zip(ys,ys[1:])): board(a,b,i+1)
under=G('dark'); under.set('Base Color',(.01,.006,.004)); bpy.ops.mesh.primitive_plane_add(size=300,location=(0,0,-2.5)); bpy.context.object.data.materials.append(under.m)
# --- the agreement: folded in three once, so it lifts at the folds ---
PW,PH=21,29.7; nx,ny=168,238
def lift(x,y):
    z=.05+.10*(noise.noise(Vector((x*.13,y*.11,1)))+.5)
    for f in (PH/6,-PH/6): d=abs(y-f); z+=.34*math.exp(-d/2.0)-.0
    d=abs(x-.3); z+=.10*math.exp(-d/1.2)
    cx=max(0,x-6.5)/4; cy=max(0,-y-10.5)/4.3; z+=1.5*(cx*cy)**1.4
    cx=max(0,-x-7)/3.5; cy=max(0,y-11.5)/3.3; z+=.7*(cx*cy)**1.4
    return max(.03,z)
bm=bmesh.new(); uv=bm.loops.layers.uv.new(); g_=[[bm.verts.new((-PW/2+PW*i/nx,-PH/2+PH*j/ny,lift(-PW/2+PW*i/nx,-PH/2+PH*j/ny))) for i in range(nx+1)] for j in range(ny+1)]
for j in range(ny):
    for i in range(nx):
        f=bm.faces.new((g_[j][i],g_[j][i+1],g_[j+1][i+1],g_[j+1][i]))
        for l,(a,b) in zip(f.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))): l[uv].uv=(a/nx,b/ny)
me=bpy.data.meshes.new('paper'); bm.to_mesh(me); paper=smooth(link(bpy.data.objects.new('paper',me))); m=paper.modifiers.new('t','SOLIDIFY'); m.thickness=.012; m.offset=1
PAPER=Matrix.Translation((7.6,-4.4,0))@Matrix.Rotation(math.radians(-7),4,'Z'); paper.matrix_world=PAPER
g=G('paper'); im=g.t.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(A+'paper.png'); uvn=g.t.nodes.new('ShaderNodeTexCoord'); g.L.new(uvn.outputs['UV'],im.inputs[0])
sep=g.t.nodes.new('ShaderNodeSeparateXYZ'); g.L.new(g.co,sep.inputs[0])
cr=None
for f in (PH/6,-PH/6):
    d=g.m_('ABSOLUTE',g.m_('SUBTRACT',g.m_('ADD',sep.outputs[1],g.m_('MULTIPLY',g.noise(g.co,2.5,3),.05,False),False),f+.025,False),0,False); q=g.r(d,0,.05,1,0); cr=q if cr is None else g.m_('ADD',cr,q)
g.set('Base Color',g.mix(g.m_('MULTIPLY',cr,.35),im.outputs[0],(.55,.50,.42))); g.set('Roughness',.88); g.set('Subsurface Weight',.0)
g.bump(g.m_('ADD',g.m_('MULTIPLY',g.noise(g.co,22,6,.7),.012,False),g.m_('ADD',g.m_('MULTIPLY',g.noise(g.co,.8,4,.55),.10,False),g.m_('MULTIPLY',cr,-.03,False),False),False),1); paper.data.materials.append(g.m)
# --- turned things ---
def lathe(pr,n=128,cap=True):
    bm=bmesh.new(); R=[[bm.verts.new((r*math.cos(a*math.tau/n),r*math.sin(a*math.tau/n),z)) for a in range(n)] for r,z in pr]
    for a,b in zip(R,R[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    if cap:
        for r in (R[0],R[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('l'); bm.to_mesh(me); o=smooth(link(bpy.data.objects.new('l',me))); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=.7; return o
# fountain pen, capped
black=G('lacquer'); black.set('Base Color',(.012,.010,.010)); black.set('Roughness',g_r:=.16); black.set('Coat Weight',1.); black.bump(black.noise(black.co,1.2,2),.01)
gold=G('gold'); gold.set('Base Color',(.72,.48,.20)); gold.set('Metallic',1.); gold.set('Roughness',gold.r(gold.noise(gold.co,3,5),.3,.7,.18,.38))
Pm=Matrix.Translation((-8.6,-10.6,.62))@Matrix.Rotation(math.radians(24),4,'Z')@Matrix.Rotation(math.pi/2,4,'Y')
for pr,mt in (([(.0,-6.9),(.22,-6.86),(.38,-6.6),(.5,-5.6),(.56,-3),(.57,-.05)],black),([(.6,-.05),(.63,0),(.63,.3),(.6,.35)],gold),([(.615,.35),(.62,3.2),(.60,5.2),(.5,6.0)],black),([(.52,6.0),(.53,6.06),(.52,6.2),(.35,6.34),(.0,6.36)],gold)):
    o=lathe(pr,cap=False); o.data.materials.append(mt.m); o.matrix_world=Pm
bpy.ops.mesh.primitive_uv_sphere_add(radius=.17,location=(0,0,0)); 
bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
for v in bm.verts: v.co=Vector((-.70+v.co.x*.09,v.co.y*(.30 if v.co.z>0 else .16),4.2+v.co.z*3.6))
bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.04,segments=3,affect='EDGES'); me=bpy.data.meshes.new('clip'); bm.to_mesh(me); o=smooth(link(bpy.data.objects.new('clip',me))); o.data.materials.append(gold.m); o.matrix_world=Pm
s=bpy.data.objects['Sphere']; s.matrix_world=Pm@Matrix.Translation((-.70,0,2.45)); s.data.materials.append(gold.m); smooth(s)
# glass of chai
glass=G('glass'); glass.set('Base Color',(.96,.98,.96)); glass.set('Roughness',.02); glass.set('Transmission Weight',1.); glass.set('IOR',1.48)
Tm=Matrix.Translation((-15.6,10.6,0))
o=lathe([(.0,0),(2.35,0),(2.5,.12),(2.62,1.2),(3.05,7.6),(3.10,8.0),(3.03,8.1),(2.93,8.0),(2.86,7.4),(2.42,1.1),(2.3,.8),(0,.75)],cap=False); o.data.materials.append(glass.m); o.matrix_world=Tm
tea=G('tea'); tea.set('Base Color',tea.mix(tea.r(tea.noise(tea.map((1,1,1)),1.1,5,.6,1.2),.4,.65),(.40,.185,.070),(.50,.26,.115))); tea.set('Roughness',.12); tea.set('Subsurface Weight',.25)
o=lathe([(0,.78),(2.28,.82),(2.41,1.1),(2.79,6.3),(2.83,6.42),(2.70,6.36),(0,6.34)],cap=False); o.data.materials.append(tea.m); o.matrix_world=Tm
# --- key at rest, on the agreement ---
rest=PAPER@Matrix.Translation((-1.9,-3.9,.78))@Matrix.Rotation(math.radians(-27),4,'Z')@Matrix.Scale(1.38,4)
key.matrix_world=rest
# --- light: low sun through a grille and leaves, soft sky from the window ---
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.30,.38,.52,1); w.node_tree.nodes['Background'].inputs[1].default_value=.22
sd=Vector((-.80,.62,.80)).normalized(); sun=bpy.data.lights.new('sun','SUN'); sun.energy=7.2; sun.color=(1,.71,.42); sun.angle=math.radians(1.5); so=link(bpy.data.objects.new('sun',sun)); so.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
lp=w.node_tree.nodes.new('ShaderNodeLightPath'); mr=w.node_tree.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=.22; mr.inputs[4].default_value=1.5
add=w.node_tree.nodes.new('ShaderNodeMath'); w.node_tree.links.new(lp.outputs['Is Transmission Ray'],add.inputs[0]); add.inputs[1].default_value=0; w.node_tree.links.new(add.outputs[0],mr.inputs[0]); w.node_tree.links.new(mr.outputs[0],w.node_tree.nodes['Background'].inputs[1])
blk=G('blk'); blk.set('Base Color',(0,0,0)); blk.set('Roughness',1.)
R=random.Random(11); q=sd.to_track_quat('Z','Y').to_matrix().to_4x4(); F=Matrix.Translation(sd*85+Vector((2,-1,0)))@q
bm=bmesh.new()
def bar(cx,cy,w_,h_,rot=0):
    M=Matrix.Translation((cx,cy,0))@Matrix.Rotation(rot,4,'Z'); bm.faces.new([bm.verts.new(M@Vector(p)) for p in ((-w_/2,-h_/2,0),(w_/2,-h_/2,0),(w_/2,h_/2,0),(-w_/2,h_/2,0))])
bar(0,95,300,140); bar(0,-92,300,140); bar(-95,0,130,300); bar(100,0,130,300)           # wall round the window
bar(1,0,2.6,120); bar(0,2,120,1.8)
for x in (-24,-16,-8,9,17,25): bar(x,0,.8,120)
for _ in range(150):                                                                       # a plant outside
    cx,cy=R.gauss(20,11),R.gauss(15,9); a=R.uniform(0,6.28); L_=R.uniform(3,6.5); M=Matrix.Translation((cx,cy,R.uniform(18,60)))@Matrix.Rotation(a,4,'Z')
    bm.faces.new([bm.verts.new(M@Vector((L_*(t/6-.5),s_*L_*.19*math.sin(math.pi*min(1,t/6+.02)),0))) for s_,ts in ((1,range(0,7)),(-1,range(5,0,-1))) for t in ts])
me=bpy.data.meshes.new('gobo'); bm.to_mesh(me); go=link(bpy.data.objects.new('gobo',me)); go.matrix_world=F; go.data.materials.append(blk.m); go.visible_camera=False; go.visible_glossy=False; go.visible_diffuse=False
def area(loc,size,e,col,to=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=size; l.energy=e; l.color=col; o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler()
area((-60,48,46),(46,60),30000,(.80,.88,1)); area((60,-30,70),(80,60),9000,(1,.80,.60))
# --- camera, straight down with a small lean ---
cam=bpy.data.cameras.new('c'); cam.sensor_fit='HORIZONTAL'; H=95; VW=54; cam.angle=2*math.atan(VW/2/H); co=link(bpy.data.objects.new('c',cam)); S.camera=co; co.location=(0,0,H)
cam.dof.use_dof=True; cam.dof.focus_distance=H-.6; cam.dof.aperture_fstop=1.1/ (H/95) *.012 if False else .55
S.render.resolution_x=W; S.render.resolution_y=W//2 if MODE=='env' else W*3//4; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=8; S.cycles.caustics_refractive=False; S.cycles.sample_clamp_indirect=6
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=-.05
if MODE=='env':                          # what the key sees around it, for its live reflections
    key.hide_render=True; go.visible_camera=True; cam.type='PANO'; cam.panorama_type='EQUIRECTANGULAR'; cam.dof.use_dof=False
    co.location=rest.translation+Vector((0,0,1.2)); co.rotation_euler=(math.pi/2,0,0); S.render.image_settings.file_format='OPEN_EXR'
if MODE=='desk': key.hide_render=True
if MODE=='detail':
    key.hide_render=True; r=S.render; r.use_border=r.use_crop_to_border=True
    r.border_min_x,r.border_max_x=(-2+27)/54,(15+27)/54; r.border_min_y,r.border_max_y=(-4+20.25)/40.5,(6+20.25)/40.5
if MODE=='shadow': key.visible_camera=False
S.render.filepath=A+f'desk_{MODE}'; print('REST',[round(x,5) for r in rest for x in r]); bpy.ops.render.render(write_still=True)
