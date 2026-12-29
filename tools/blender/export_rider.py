"""Writes the rider out of Blender for the game. Open rider.blend, change what you like, open this file in the Scripting tab, press Run: rider.glb and rider-draco.glb appear next to the .blend.
The game reads world/data/rider.glb. It needs the meshes 'Rider' and 'Harness' and the bones by their names; everything else is free."""
import bpy,os
LIMIT=26000   # triangles
def export(path,draco=False):
    o=[bpy.data.objects[n] for n in('Armature','Rider','Harness')];n=sum(len(p.vertices)-2 for m in o[1:] for p in m.data.polygons)
    if n>LIMIT:print(f'Careful: {n} triangles, the aim is under {LIMIT}')
    if bpy.context.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.hide_set(False);x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
    bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_skins=True,export_animations=False,export_morph=False,export_tangents=False,export_attributes=True,export_image_format='WEBP',export_image_quality=86,
        export_draco_mesh_compression_enable=draco,export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=12)
if __name__=='__main__':
    d=os.path.dirname(bpy.data.filepath) or '.';export(d+'/rider.glb');export(d+'/rider-draco.glb',draco=True);print('written to',d)
