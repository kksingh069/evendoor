import bpy
A='/home/claude/evendoor-art/'; bpy.ops.wm.open_mainfile(filepath=A+'key.blend'); S=bpy.context.scene; k=bpy.data.objects['key']; T=k.active_material.node_tree
bpy.ops.object.select_all(action='DESELECT'); k.select_set(True); bpy.context.view_layer.objects.active=k
bs=next(n for n in T.nodes if n.type=='BSDF_PRINCIPLED'); out=next(n for n in T.nodes if n.type=='OUTPUT_MATERIAL')
tex=T.nodes.new('ShaderNodeTexImage'); em=T.nodes.new('ShaderNodeEmission'); S.render.bake.margin=8; S.cycles.use_denoising=False
def go(name,kind,spp,src=None):
    im=bpy.data.images.new(name,(1024 if name=='ao' else 2048),(1024 if name=='ao' else 2048),float_buffer=False); im.colorspace_settings.name='Non-Color' if name!='col' else 'sRGB'; tex.image=im; T.nodes.active=tex; S.cycles.samples=spp
    if src is not None:
        T.links.new(src,em.inputs[0]); T.links.new(em.outputs[0],out.inputs[0])
    else: T.links.new(bs.outputs[0],out.inputs[0])
    bpy.ops.object.bake(type=kind); im.filepath_raw=A+f'key_{name}.png'; im.file_format='PNG'; im.save(); print('baked',name,flush=True)
import os
if not os.path.exists(A+'key_col.png'):go('col','EMIT',24,bs.inputs['Base Color'].links[0].from_socket)
import os
if not os.path.exists(A+'key_rgh.png'):go('rgh','EMIT',16,bs.inputs['Roughness'].links[0].from_socket)
import os
if not os.path.exists(A+'key_nor.png'):go('nor','NORMAL',8)
S.world=S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance=1.2; bpy.context.scene.render.bake.target='IMAGE_TEXTURES'; go('ao','AO',40)
k.data.materials.clear(); k.data.materials.append(bpy.data.materials.new('plain'))
bpy.ops.export_scene.gltf(filepath=A+'key.glb',use_selection=True,export_yup=False,export_tangents=False,export_materials='NONE',export_apply=True); print('glb')
