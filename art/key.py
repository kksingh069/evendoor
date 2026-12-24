# Models the old brass key: rough shapes -> fused into one casting -> worn -> painted by baking.
import bpy, bmesh, math, sys
from mathutils import Vector, noise
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=bpy.context
def act(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active=o
def lathe(prof,name):           # prof: (x, radius) along X
    n=96; bm=bmesh.new(); rings=[]
    for x,r in prof: rings.append([bm.verts.new((x,r*math.cos(a*math.tau/n),r*math.sin(a*math.tau/n))) for a in range(n)])
    for a,b in zip(rings,rings[1:]):
        for i in range(n): bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
def ring(cx,rx,ry,w,t):         # oval bow, section w (in plane) by t (thick), fatter at the shoulder
    N,M=160,40; bm=bmesh.new(); vs=[]
    for i in range(N):
        a=i*math.tau/N; c,s=math.cos(a),math.sin(a)
        fat=1+0.38*max(0,c)**4
        nx,ny=c/rx,s/ry; l=math.hypot(nx,ny); nx/=l; ny/=l
        row=[]
        for j in range(M):
            b=j*math.tau/M; cb,sb=math.cos(b),math.sin(b)
            e=0.72; u=math.copysign(abs(cb)**e,cb)*w*fat; v=math.copysign(abs(sb)**e,sb)*t*(1+.1*max(0,c)**4)
            row.append(bm.verts.new((cx+rx*c+nx*u, ry*s+ny*u, v)))
        vs.append(row)
    for i in range(N):
        for j in range(M): bm.faces.new((vs[i][j],vs[(i+1)%N][j],vs[(i+1)%N][(j+1)%M],vs[i][(j+1)%M]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('bow'); bm.to_mesh(me); o=bpy.data.objects.new('bow',me); S.collection.objects.link(o); return o
def box(x0,x1,y0,y1,z0,z1):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=C.object; o.scale=(x1-x0,y1-y0,z1-z0)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return o
bow=ring(-3.05,1.02,1.27,.235,.2)
shaft=lathe([(-2.05,.2),(-1.86,.31),(-1.72,.33),(-1.62,.27),(-1.55,.27),(-1.49,.42),(-1.4,.47),(-1.3,.47),(-1.21,.42),(-1.15,.3),(-1.08,.3),(-1.03,.36),(-.96,.36),(-.9,.3),(-.8,.262),(.6,.245),(2.2,.245),(3.55,.245),(3.62,.225),(3.66,.17),(3.95,.16),(4.02,.12)],'shaft')
bit=box(2.25,3.42,-1.42,-.12,-.13,.13)
cuts=[box(2.55,2.72,-1.6,-.98,-.3,.3),box(2.98,3.12,-1.6,-1.06,-.3,.3),box(2.1,2.42,-.86,-.68,-.3,.3),box(3.27,3.6,-.8,-.62,-.3,.3),box(2.72,2.98,-1.6,-1.3,-.3,.3)]
for c in cuts:
    m=bit.modifiers.new('c','BOOLEAN'); m.object=c; m.operation='DIFFERENCE'; m.solver='EXACT'
act(bit)
for m in list(bit.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
for c in cuts: bpy.data.objects.remove(c)
bpy.ops.object.select_all(action='DESELECT')
for o in (bow,shaft,bit): o.select_set(True)
C.view_layer.objects.active=shaft; bpy.ops.object.join(); k=C.object; k.name='key'
m=k.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.021; bpy.ops.object.modifier_apply(modifier='r')
m=k.modifiers.new('s','SMOOTH'); m.factor=.5; m.iterations=9; bpy.ops.object.modifier_apply(modifier='s')
# Years in a pocket: slightly bent, soft dents, uneven casting.
for v in k.data.vertices:
    p=v.co.copy(); n=v.normal
    d=noise.noise(p*1.3)*.009+noise.noise(p*4.2+Vector((9,2,5)))*.006
    dent=noise.noise(p*3.1+Vector((3,7,1))); d-=max(0,dent-.42)*.035
    v.co=p+n*d; v.co.z+=.012*math.sin(p.x*.8)
hi=k.copy(); hi.data=k.data.copy()
act(k); m=k.modifiers.new('d','DECIMATE'); m.ratio=45000/len(k.data.polygons); bpy.ops.object.modifier_apply(modifier='d')
for p in k.data.polygons: p.use_smooth=True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
print('tris',sum(len(p.vertices)-2 for p in k.data.polygons), 'dims',tuple(round(x,2) for x in k.dimensions))

# ---- brass ----
mat=bpy.data.materials.new('brass'); mat.use_nodes=True; k.data.materials.clear(); k.data.materials.append(mat)
T=mat.node_tree; N=T.nodes; L=T.links; N.clear()
def nd(t,**kw):
    n=N.new(t)
    for a,b in kw.items():
        if a in n.inputs: n.inputs[a].default_value=b
        else: setattr(n,a,b)
    return n
def math_(op,a,b=None,c=False):
    n=N.new('ShaderNodeMath'); n.operation=op; n.use_clamp=c
    for i,x in enumerate((a,b)):
        if x is None: continue
        if isinstance(x,(int,float)): n.inputs[i].default_value=x
        else: L.new(x,n.inputs[i])
    return n.outputs[0]
def rampf(x,a,b,lo=0.,hi=1.):
    n=N.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; L.new(x,n.inputs[0])
    for i,v in ((1,a),(2,b),(3,lo),(4,hi)): n.inputs[i].default_value=v
    return n.outputs[0]
co=N.new('ShaderNodeTexCoord').outputs['Object']
def scaled(sx,sy,sz,rot=(0,0,0)):
    m=N.new('ShaderNodeMapping'); L.new(co,m.inputs[0]); m.inputs['Scale'].default_value=(sx,sy,sz); m.inputs['Rotation'].default_value=rot; return m.outputs[0]
def ntex(vec,scale,detail=6,rough=.6,dist=0):
    n=N.new('ShaderNodeTexNoise'); L.new(vec,n.inputs['Vector']); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; n.inputs['Distortion'].default_value=dist; return n.outputs[0]
ao=N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.45; ao.samples=16
cav=rampf(ao.outputs['AO'],.35,.92,1,0)                         # 1 in corners, where polish never reaches
geo=N.new('ShaderNodeNewGeometry'); edge=rampf(geo.outputs['Pointiness'],.5,.56)
big=ntex(co,.9,5,.62); mid=ntex(co,3.2,8,.68,.3); fine=ntex(co,26,5,.7)
tarn=math_('ADD',math_('MULTIPLY',cav,.95),rampf(math_('ADD',math_('MULTIPLY',big,.6),math_('MULTIPLY',mid,.4)),.42,.6,0,.8),True)
tarn=math_('SUBTRACT',tarn,math_('MULTIPLY',edge,.75),True)
def scratches(rot,sc,th):
    a=ntex(scaled(*sc,rot=rot),1,2,.5); return rampf(math_('ABSOLUTE',math_('SUBTRACT',a,.5)),0,th,1,0)
mask=rampf(ntex(co,1.7,3,.5),.45,.6)
scr=[scratches((0,0,.35),(1.2,70,70),.012),scratches((.3,.2,-.9),(1.5,60,60),.010),scratches((0,.4,1.35),(1.4,85,85),.009)]
sc=math_('MULTIPLY',math_('ADD',math_('ADD',scr[0],scr[1]),scr[2],True),math_('ADD',math_('MULTIPLY',mask,.8),.2))
pits=rampf(ntex(co,15,3,.5),.68,.76)
def mix(f,a,b):
    m=N.new('ShaderNodeMix'); m.data_type='RGBA'; L.new(f,m.inputs[0]) if not isinstance(f,float) else None
    for i,x in ((6,a),(7,b)):
        if isinstance(x,tuple): m.inputs[i].default_value=(*x,1)
        else: L.new(x,m.inputs[i])
    return m.outputs[2]
col=mix(rampf(mid,.35,.7),(.80,.545,.235),(.70,.43,.165))
col=mix(math_('MULTIPLY',tarn,.93),col,mix(rampf(fine,.4,.65),(.085,.05,.025),(.21,.125,.055)))
col=mix(math_('MULTIPLY',pits,.75),col,(.05,.032,.02)); col=mix(math_('MULTIPLY',sc,.38),col,(.93,.71,.38))
rgh=math_('ADD',math_('ADD',.23,math_('MULTIPLY',tarn,.36)),math_('ADD',math_('MULTIPLY',rampf(mid,.35,.7),.13),math_('ADD',math_('MULTIPLY',sc,.12),math_('MULTIPLY',pits,.25))),True)
h=math_('ADD',math_('ADD',math_('MULTIPLY',mid,.012),math_('MULTIPLY',fine,.0035)),math_('ADD',math_('MULTIPLY',sc,-.0028),math_('MULTIPLY',pits,-.012)))
bump=N.new('ShaderNodeBump'); bump.inputs['Distance'].default_value=1; bump.inputs['Strength'].default_value=1; L.new(h,bump.inputs['Height'])
bs=N.new('ShaderNodeBsdfPrincipled'); bs.inputs['Metallic'].default_value=1; L.new(col,bs.inputs['Base Color']); L.new(rgh,bs.inputs['Roughness']); L.new(bump.outputs[0],bs.inputs['Normal'])
out=N.new('ShaderNodeOutputMaterial'); L.new(bs.outputs[0],out.inputs[0])
S.render.engine='CYCLES'; S.cycles.device='CPU'
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/evendoor-art/key.blend')
