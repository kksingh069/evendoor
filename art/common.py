# Helpers shared by the Blender scenes: materials, turned shapes, lamps, camera, output.
import bpy,bmesh,math,sys,random
from mathutils import Vector,noise,Matrix
A='/home/claude/evendoor-art/'
S=None
def start():
    global S
    bpy.ops.wm.open_mainfile(filepath=A+'key.blend'); S=bpy.context.scene; return S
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
def lathe(pr,n=128,cap=True):
    bm=bmesh.new(); R=[[bm.verts.new((r*math.cos(a*math.tau/n),r*math.sin(a*math.tau/n),z)) for a in range(n)] for r,z in pr]
    for a,b in zip(R,R[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    if cap:
        for r in (R[0],R[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('l'); bm.to_mesh(me); o=smooth(link(bpy.data.objects.new('l',me))); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=.7; return o
def area(loc,size,e,col,to=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=size; l.energy=e; l.color=col; o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler()

def world(col,e):
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=e
def camera(x0,x1,y0,y1,H,crop=None,ppc=40,spp=32,dof=None):
    """Looks straight at the picture x0..x1, y0..y1 from distance H. crop = smaller box to render at ppc pixels per cm."""
    c=bpy.data.cameras.new('c'); c.sensor_fit='HORIZONTAL'; c.angle=2*math.atan((x1-x0)/2/H); c.clip_end=2000; o=link(bpy.data.objects.new('c',c)); S.camera=o; o.location=((x0+x1)/2,(y0+y1)/2,H)
    r=S.render; r.resolution_x=round((x1-x0)*ppc); r.resolution_y=round((y1-y0)*ppc)
    if crop:
        a,b,d,e=crop; r.use_border=r.use_crop_to_border=True; r.border_min_x,r.border_max_x=(a-x0)/(x1-x0),(b-x0)/(x1-x0); r.border_min_y,r.border_max_y=(d-y0)/(y1-y0),(e-y0)/(y1-y0)
    if dof: c.dof.use_dof=True; c.dof.focus_distance=H; c.dof.aperture_fstop=dof
    S.cycles.samples=spp; S.cycles.use_denoising=True; S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=6
    S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
def shoot(name): S.render.filepath=A+name; bpy.ops.render.render(write_still=True)
def box(x0,x1,y0,y1,z0,z1,mat,bev=.35,seg=4,name='box'):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector(((x0+x1)/2+v.co.x*(x1-x0),(y0+y1)/2+v.co.y*(y1-y0),(z0+z1)/2+v.co.z*(z1-z0)))
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,affect='EDGES')
    me=bpy.data.meshes.new(name); bm.to_mesh(me); o=smooth(link(bpy.data.objects.new(name,me))); o.data.materials.append(mat); return o
