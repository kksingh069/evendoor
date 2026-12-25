# The old door. usage: door.py <leaf|frame|lock|full> <pixels per cm> <samples>
# The keyhole is at 0,0. The door leaf runs from x=-70 (hinges) to x=9.
import common as K
from common import *
MODE,PPC,SPP=sys.argv[1],float(sys.argv[2]),int(sys.argv[3])
S=K.start(); key=bpy.data.objects['key']; brass=bpy.data.materials['brass']; bpy.data.objects.remove(key)
def paint(name,seed,wear=0.):
    g=G(name); off=(seed*13.1,seed*7.3,seed*3.7)
    # corners rub bare first: compare the true direction of the surface with a rounded-off one
    bv=g.t.nodes.new('ShaderNodeBevel'); bv.samples=6; bv.inputs['Radius'].default_value=.55; ge=g.t.nodes.new('ShaderNodeNewGeometry'); dt=g.t.nodes.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; g.L.new(bv.outputs[0],dt.inputs[0]); g.L.new(ge.outputs['True Normal'],dt.inputs[1])
    edge=g.r(dt.outputs['Value'],.90,.995,1,0)
    big=g.noise(g.map((.045,.03,.045),off=off),1,5,.62); mid=g.noise(g.map((.5,.17,.5),off=off),1,9,.72,.5); fine=g.noise(g.co,3.2,7,.7)
    f=g.m_('ADD',g.m_('ADD',g.m_('MULTIPLY',big,.55,False),g.m_('MULTIPLY',mid,.62,False),False),g.m_('ADD',g.m_('MULTIPLY',edge,.10,False),wear-.028,False),False)
    chip=g.r(f,.715,.727); under=g.r(f,.692,.702)                       # bare wood, and the older coat round it
    # crackle in the top coat
    v=g.t.nodes.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; g.L.new(g.map((.55,.16,.55),off=off),v.inputs['Vector']); v.inputs['Scale'].default_value=1.6
    crack=g.m_('MULTIPLY',g.r(v.outputs[0],0,.022,1,0),g.r(g.noise(g.co,.09,4),.46,.62))
    fib=g.noise(g.map((6,.16,6),off=off),1.2,8,.7)
    wood=g.mix(g.r(fib,.3,.72),(.055,.030,.017),(.235,.145,.080))
    top=g.mix(g.r(mid,.3,.75),(.030,.105,.108),(.058,.165,.160)); top=g.mix(g.r(big,.42,.7,0,.6),top,(.095,.205,.185))
    dirt=g.r(g.noise(g.map((.22,.06,.22),off=off),1,6,.65),.5,.74); top=g.mix(g.m_('MULTIPLY',dirt,.55),top,(.030,.042,.036))
    c=g.mix(crack,top,(.018,.026,.022)); c=g.mix(under,c,(.44,.40,.29)); c=g.mix(chip,c,wood)
    ao=g.t.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=2.2; ao.samples=8; c=g.mix(g.r(ao.outputs['AO'],.35,.95,.62,0),c,(.012,.012,.010))
    g.set('Base Color',c); g.set('Roughness',g.m_('ADD',.40,g.m_('ADD',g.m_('MULTIPLY',chip,.38),g.m_('MULTIPLY',fine,.16))))
    brush=g.noise(g.map((3.6,.07,3.6),off=off),1.5,5,.6)
    h=g.m_('ADD',g.m_('ADD',g.m_('MULTIPLY',chip,-.045,False),g.m_('MULTIPLY',under,-.018,False),False),g.m_('ADD',g.m_('MULTIPLY',crack,-.02,False),g.m_('ADD',g.m_('MULTIPLY',brush,.026,False),g.m_('MULTIPLY',g.m_('MULTIPLY',fib,chip),.05,False),False),False),False)
    g.bump(h,1); return g.m
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def cut(o,cs):
    act(o)
    for c in cs:
        m=o.modifiers.new('c','BOOLEAN'); m.object=c; m.operation='DIFFERENCE'; m.solver='EXACT'; bpy.ops.object.modifier_apply(modifier='c')
leaf=[]; fr=[]
p=[paint('p%d'%i,i+2,w) for i,w in enumerate((.035,.0,-.01,.02,.0,.03))]
leaf+=[box(-7,9,-130,130,-3.6,0,p[0],.4),box(-70,-56,-130,130,-3.6,0,p[1],.4)]
leaf+=[box(-56.05,-6.95,-46,-26,-3.55,-.06,p[2],.4),box(-56.05,-6.95,62,130,-3.55,-.06,p[2],.4)]
for y0,y1 in ((-130,-46),(-26,62)):
    leaf.append(box(-57,-6,y0-1,y1+1,-3.2,-2.2,p[3],0))
    leaf.append(box(-51,-12,y0+5,y1-5,-2.95,-1.55,p[3],.65,3))                     # raised field
    for b in (box(-56,-54.4,y0,y1,-3,-.75,p[4],.5),box(-8.6,-7,y0,y1,-3,-.75,p[4],.5),box(-56,-7,y0,y0+1.6,-3,-.75,p[4],.5),box(-56,-7,y1-1.6,y1,-3,-.75,p[4],.5)): leaf.append(b)
pl=G('plate'); n1=pl.noise(pl.co,.55,5,.6); n2=pl.noise(pl.co,2.6,7,.66); n3=pl.noise(pl.map((1,14,1),.5),1.2,3,.5)
ln=pl.t.nodes.new('ShaderNodeVectorMath'); ln.operation='LENGTH'; pl.L.new(pl.map((1,.75,0),0,(0,.5,0)),ln.inputs[0]); near=pl.r(ln.outputs['Value'],.5,2.6,1,0)
ao=pl.t.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.5; ao.samples=12; corner=pl.r(ao.outputs['AO'],.4,.97,1,0)
sc=pl.r(pl.m_('ABSOLUTE',pl.m_('SUBTRACT',n3,.5,False),0),0,.012,1,0); sc=pl.m_('MULTIPLY',sc,pl.m_('ADD',pl.m_('MULTIPLY',near,.8),.12))
tar=pl.m_('ADD',pl.m_('ADD',pl.m_('MULTIPLY',pl.r(n1,.38,.7),.42),pl.m_('MULTIPLY',pl.r(n2,.5,.74),.22)),pl.m_('MULTIPLY',corner,.7)); tar=pl.m_('SUBTRACT',tar,pl.m_('MULTIPLY',near,.22))
c=pl.mix(tar,(.70,.45,.165),(.10,.060,.028)); c=pl.mix(pl.m_('MULTIPLY',sc,.5),c,(.92,.70,.36))
pl.set('Base Color',c); pl.set('Metallic',1.); pl.set('Roughness',pl.m_('ADD',.27,pl.m_('ADD',pl.m_('MULTIPLY',tar,.30),pl.m_('MULTIPLY',n2,.10)))); pl.bump(pl.m_('ADD',pl.m_('MULTIPLY',n2,.022,False),pl.m_('ADD',pl.m_('MULTIPLY',sc,-.006,False),pl.m_('MULTIPLY',n1,.05,False),False),False))
# lock plate with a real keyhole, big enough for the key at 1.25
def hole(z0,z1,grow=0):
    bpy.ops.mesh.primitive_cylinder_add(radius=.50+grow,depth=z1-z0,vertices=64,location=(0,0,(z0+z1)/2)); a=bpy.context.object
    b=box(-.235-grow,.235+grow,-1.98-grow,0,z0,z1,p[0],0); return [a,b]
hs=hole(-3,3); 
bpy.ops.mesh.primitive_cylinder_add(radius=2.7,depth=.34,vertices=128,location=(0,4.6,.17)); t=bpy.context.object
bpy.ops.mesh.primitive_cylinder_add(radius=2.7,depth=.34,vertices=128,location=(0,-5.0,.17)); u=bpy.context.object
plate=box(-2.7,2.7,-5.0,4.6,0,.34,brass,0)
act(plate)
for o in (t,u): m=plate.modifiers.new('u','BOOLEAN'); m.object=o; m.operation='UNION'; m.solver='EXACT'; bpy.ops.object.modifier_apply(modifier='u'); bpy.data.objects.remove(o)
cut(plate,hs)
m=plate.modifiers.new('b','BEVEL'); m.width=.11; m.segments=4; m.limit_method='ANGLE'; m.angle_limit=.7; bpy.ops.object.modifier_apply(modifier='b')
plate.data.materials.clear(); plate.data.materials.append(pl.m)
for f in plate.data.polygons: f.use_smooth=False
cut(leaf[0],hs)
for f in leaf[0].data.polygons: f.use_smooth=f.area<2
for h in hs: bpy.data.objects.remove(h)
dark=G('dark'); dark.set('Base Color',(.004,.003,.003)); leaf.append(box(-3,3,-4,3,-3.5,-2.4,dark.m,0))
for y,a in ((5.6,.5),(-6.0,-.9)):
    o=lathe([(0,.62),(.22,.60),(.42,.50),(.52,.36),(.53,.3)],cap=False); o.data.materials.append(brass); o.location=(0,y,0)
    s_=box(-.5,.5,-.055,.055,.5,.8,dark.m,0); s_.rotation_euler=(0,0,a); s_.location=(0,y,0); leaf+=[o,s_]
leaf.append(plate)
# frame and wall round it
fp=[paint('f%d'%i,i+21,.01) for i in range(2)]
fr+=[box(9.35,19,-140,140,-9,1.6,fp[0],.5),box(-80,-70.35,-140,140,-9,1.6,fp[1],.5),box(17.5,20.5,-140,140,0,2.6,fp[0],.6),box(-81.5,-78.5,-140,140,0,2.6,fp[1],.6)]
wl=G('plaster'); n1=wl.noise(wl.co,.06,6,.62); n2=wl.noise(wl.co,.9,8,.68)
wl.set('Base Color',wl.mix(wl.r(wl.m_('ADD',wl.m_('MULTIPLY',n1,.6),wl.m_('MULTIPLY',n2,.4)),.36,.64),(.36,.29,.20),(.62,.53,.39))); wl.set('Roughness',.93); wl.bump(wl.m_('ADD',wl.m_('MULTIPLY',n2,.16,False),wl.m_('MULTIPLY',wl.noise(wl.co,7,4),.03,False),False))
fr+=[box(20,120,-140,140,-9,0,wl.m,0),box(-180,-81,-140,140,-9,0,wl.m,0)]
# evening light from a stairwell lamp, up and to the left; cool fill from below
world((.20,.27,.36),.16)
area((-95,95,75),(26,26),105000,(1,.70,.42),(-5,0,0)); area((70,-60,130),(90,70),42000,(.60,.76,1),(0,0,0)); area((26,10,60),(5,40),6500,(1,.86,.68),(0,0,0))
if MODE=='leaf':
    for o in fr: o.visible_camera=False
if MODE=='frame':
    for o in leaf: o.hide_render=True
S.render.film_transparent=MODE in('leaf','frame'); S.render.image_settings.color_mode='RGBA' if S.render.film_transparent else 'RGB'
crop={'leaf':(-70,9,-50,50),'lock':(-7,9,-11,11)}.get(MODE)
camera(-90,40,-50,50,230,crop,PPC,SPP); shoot('door_'+MODE)
