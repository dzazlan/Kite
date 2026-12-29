# The rider in Blender: how he is made, changed and exported

The rider in the game is `world/data/rider.glb` (1.1 MB). It comes from Blender in two ways:

- **By script**: `tools/blender/build_rider.py` builds him from the free MakeHuman body, bakes the textures and saves `rider.blend` and `rider.glb`. Takes about a minute.
- **By hand**: open `rider.blend`, change what you like, run `tools/blender/export_rider.py`.

Use Blender 4.2 or later.

## The man in the game now

`rider.glb` is made from a downloaded man ([Man Player](https://sketchfab.com/3d-models/man-player-4c7133dbb06e4136891d59231372d818) by RiverofCreative, CC BY 4.0, GLB download). Feet and harness come from a rider built by `build_rider.py` (section B):

    python tools/blender/import_man.py -- man-player.glb mpfb-rider.glb out
    cp out/rider.glb world/data/

`mpfb-rider.glb` must be the script-built one, not the current file (it is in git at commit f912c79). Colours, tan and triangles stand at the top of `import_man.py`. Sections A to C describe the script-built rider.

## A. Change him by hand (start here)

1. Open `rider.blend`. It has three objects: `Armature`, `Rider` (body, T-shirt, shorts, hair) and `Harness` (belt and spreader bar, hidden on the jet ski).
2. **Colours and logo**: in Texture Paint, paint the picture `rider_colour`. Save it with Image, Save.
3. **Shape**: Sculpt Mode, Grab brush, symmetry X. Keep the soles of the feet and the hands where they are, because the straps and the bar are placed by them.
4. **Weights**: pose the elbows and knees to 90 degrees, look for dents, correct with Weight Paint, Smooth. Afterwards clear the pose (Alt R, Alt G in Pose Mode).
5. Open the Scripting tab, open `export_rider.py`, press Run. `rider.glb` and `rider-draco.glb` appear next to the .blend.
6. Copy `rider.glb` to `world/data/` and reload the page.
7. Run `node --test tests/*.test.mjs`. It checks the bones, his height, the triangles and that elbows and knees cannot tear.

## B. Build him anew with the script

    npm pack ara3d-data@1.4.0 && mkdir ara && tar xzf ara3d-data-1.4.0.tgz -C ara      # MakeHuman body and pictures, CC0
    blender -b -P tools/blender/build_rider.py -- ara/package/assets out
    # or without Blender: pip install bpy numpy scipy pillow
    python tools/blender/build_rider.py -- ara/package/assets out
    cp out/rider.glb world/data/

Blender's own Python needs scipy and pillow for this. What you may want to change stands at the top of the script: colours, roughness, triangles of each part, size of the textures, skin tone, and `LOGO`.

**Your own logo**: set `LOGO='my-logo.png'` (white on transparent). It goes on the left chest, the back and the left leg. Without one the script draws our wave and the word KITE. The Rip Curl logo is a registered mark and is not in this public repository; use it only if you have the right to.

## C. Model a new rider from nothing

1. **Base**: MakeHuman or MPFB, male, about 25 years, athletic, 1.80 m. Export with the default topology. Units: metres; he stands on 0 and faces -Y in Blender.
2. **Pose**: arms 40 to 45 degrees down, elbows and knees slightly bent, fingers closed round a rod of 26 mm.
3. **Clothes**: copy the body's faces for the T-shirt and push them out 6 to 10 mm. Do the same for the shorts with 12 to 20 mm at the hem. Add folds by hand in Sculpt Mode or with one short Cloth simulation, then apply it. Give hems a thickness of 3 mm. Delete skin that is always covered.
4. **Harness**: a band 11 cm high round the waist, webbing with buckles, a steel spreader bar 25 cm wide with a hook in the middle.
5. **Light mesh**: keep the detailed one as `high_...`. Reduce a copy with Decimate: skin 7,000, shirt 3,000, shorts 1,500, harness 1,900, hair 3,000. Together under 26,000 triangles. Keep at least three rings of points round each elbow and knee.
6. **UV**: one atlas for all; face and hands get more room than the rest. Island margin at least 8 pixels at 2048.
7. **Bake** (Cycles, Selected to Active, cage extrusion 1 to 2 cm): normal at 1024, ambient occlusion at 1024. Paint the colour at 2048. Pack occlusion in red, roughness in green, metal in blue.
8. **Material**: one Principled BSDF. Roughness: T-shirt .82, shorts .72, skin .56, webbing .80, steel .28 with metal 1.
9. **Armature**: names exactly as below. Weights: at most four bones for each point, normalized.

10. **Loose cloth**: a point attribute `_CLOTH` (float) on `Rider`, from 0 (tight: belt, shoulders, skin) to 1 (free: sleeves, legs of the shorts). The game moves these places in the wind. The script sets it (`LOOSE` at its top); by hand, change it in the Attribute panel of Edit Mode. In the export settings, Mesh, Attributes has to be on.

### Bones

| Part | Names |
|---|---|
| Trunk | `Hips` `Spine_01` `Spine_02` `Spine_03` `Chest` `Neck` `Head` |
| Arms, `_L` and `_R` | `UpperArm` `LowerArm` `Hand` |
| Legs, `_L` and `_R` | `UpperLeg` `LowerLeg` `Foot` |
| Corrective, `_L` and `_R` | `Elbow` `Knee` |
| Marks | `Hook` at the harness hook, `Grip_L` `Grip_R` in the closed hands, pointing along the bar |

The corrective bones turn half as far as the joint they belong to, which keeps elbows and knees thick. The game works them out; do not animate them. `Spine_01` and `Spine_03` do the same for the back.

There is no animation in the file. The game places hands and feet first (bar and straps) and finds elbows and knees with two-bone inverse kinematics in every picture.

## Export settings

Apply rotation and scale first (Ctrl A). Then File, Export, glTF 2.0:

- Format: glTF Binary (.glb). Include: Selected Objects. Transform: +Y Up.
- Mesh: UVs, Normals, Attributes; no Tangents. Apply Modifiers off, because it would freeze the pose.
- Images: WebP, quality 86.
- Skinning on, 4 bone influences. Animation and Shape Keys off.
- Compression: off for `rider.glb`. For Draco: level 6, position 14, normal 10, texture coordinates 12.

**With or without Draco?** The game reads both. Most of the file is textures, which Draco does not make smaller, and a Draco file needs a decoder first. So the plain file is the default.

## What can be tuned in the game

| What | Where |
|---|---|
| Roughness, folds, sky light, tint of the rider, `flutter` of his clothes in the wind | `RIDER` in `world/player/rider.js` |
| Size, rocker, colours of the board | `BOARD` in `world/player/board.js` |
| Colours of the bar; colour and thickness of the lines | `BAR`, `LINES` in `world/player/bar.js` |
| Span, sweep, struts, bridles, colours of the kite | `WING` in `world/player/kite.js` |
| Sun, sky and water light, darkness of shadows | top of `world/player/light.js` |
| Lean, hips, back knee, free arm, time of the change of sides | `STANCE` in `world/kitesurfers.js` |
| Height of the spray in a hard slide | `SLIDE` in `world/kitesurfers.js` |
