# Blender headless asset generator for "喵星最後防線 / Meow Last Stand"
# Run: blender -b -P tools/make_assets.py
# Generates stylized low-poly GLB models into assets/models/
import bpy, math, os, random, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(sys.argv[-1] if len(sys.argv) > 1 else ".")), "..", "assets", "models")
OUT = "/Users/danny/playground/1226-1/assets/models"
os.makedirs(OUT, exist_ok=True)

random.seed(42)

# ---------- helpers ----------
def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.lights, bpy.data.cameras):
        for b in list(block):
            if b.users == 0:
                block.remove(b)
    # NOTE: keep materials — M dict references them across models

def mat(name, color, rough=0.6, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    if alpha < 1.0:
        # glTF 匯出需要 BLEND 混合模式才會正確輸出透明
        try:
            m.blend_method = 'BLEND'
            m.show_transparent_back = False
        except Exception:
            pass
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        try:
            bsdf.inputs["Alpha"].default_value = alpha
        except Exception:
            pass
        if emit is not None:
            try:
                bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
                bsdf.inputs["Emission Strength"].default_value = emit_strength
            except Exception:
                bsdf.inputs["Emission"].default_value = (*emit, 1.0)
                try:
                    bsdf.inputs["Emission Strength"].default_value = emit_strength
                except Exception:
                    pass
    return m

def new_obj(name):
    return bpy.context.object

def sphere(name, loc, scale=(1,1,1), seg=24, ring=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=0.5, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    smooth(o)
    return o

def capsule(name, loc, radius=0.5, depth=1.0, scale=(1,1,1), rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    # round caps: add UV sphere halves illusion via subsurf-lite -> use icosphere caps
    o.scale = scale
    return o

def box(name, loc, scale=(1,1,1), rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale
    return o

def cone(name, loc, r=0.5, depth=1.0, verts=16, rot=(0,0,0), scale=(1,1,1)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0.0, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale
    return o

def torus(name, loc, major=0.5, minor=0.08, rot=(0,0,0), scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=loc, rotation=rot,
                                     major_segments=24, minor_segments=8)
    o = bpy.context.object; o.name = name; o.scale = scale
    smooth(o)
    return o

def smooth(o, angle=0.7):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    try:
        bpy.ops.object.shade_auto_smooth(angle=angle)
    except Exception:
        try:
            bpy.ops.object.shade_smooth_by_angle(angle=angle)
        except Exception:
            bpy.ops.object.shade_smooth()

def setmat(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)

def parent(child, root):
    child.parent = root
    child.matrix_parent_inverse = root.matrix_world.inverted()

def root_empty(name):
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0,0,0))
    e = bpy.context.object; e.name = name
    return e

def export(root_obj, fname):
    bpy.ops.object.select_all(action='DESELECT')
    def sel(o):
        o.select_set(True)
        for c in o.children: sel(c)
    sel(root_obj)
    path = os.path.join(OUT, fname)
    try:
        bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB',
                                 export_apply=True, export_yup=True)
    except Exception as ex:
        print("EXPORT FAIL", fname, ex)
    print("EXPORTED", path)

# ---------- materials ----------
M = {}
M['fur_orange'] = mat("fur_orange", (0.85, 0.42, 0.13), rough=0.85)
M['fur_cream']  = mat("fur_cream",  (0.95, 0.87, 0.72), rough=0.85)
M['fur_dark']   = mat("fur_dark",   (0.45, 0.20, 0.06), rough=0.85)
M['pink']       = mat("pink",       (0.95, 0.55, 0.60), rough=0.6)
M['eye_green']  = mat("eye_green",  (0.35, 0.9, 0.35), rough=0.2, emit=(0.3,0.9,0.25), emit_strength=1.6)
M['eye_black']  = mat("eye_black",  (0.02, 0.02, 0.02), rough=0.1)
M['white_glint']= mat("white_glint",(1,1,1), rough=0.1, emit=(1,1,1), emit_strength=2.5)
M['collar_red'] = mat("collar_red", (0.75, 0.08, 0.10), rough=0.5)
M['gold']       = mat("gold",       (0.95, 0.75, 0.15), rough=0.25, metal=1.0)
M['whisker']    = mat("whisker",    (0.95, 0.95, 0.92), rough=0.4)

M['skin_walker']= mat("skin_walker",(0.45, 0.62, 0.35), rough=0.9)
M['skin_runner']= mat("skin_runner",(0.50, 0.60, 0.55), rough=0.9)
M['skin_brute'] = mat("skin_brute", (0.35, 0.45, 0.25), rough=0.95)
M['cloth_dark'] = mat("cloth_dark", (0.18, 0.20, 0.24), rough=0.95)
M['cloth_rag']  = mat("cloth_rag",  (0.30, 0.22, 0.18), rough=0.95)
M['zeye']       = mat("zeye",       (1.0, 0.85, 0.2), rough=0.2, emit=(1.0,0.75,0.1), emit_strength=3.0)
M['wound']      = mat("wound",      (0.25, 0.10, 0.08), rough=0.9)
M['mouth_dark'] = mat("mouth_dark", (0.10, 0.05, 0.05), rough=0.9)

M['bark']   = mat("bark", (0.28, 0.20, 0.14), rough=0.95)
M['rock']   = mat("rock", (0.42, 0.42, 0.46), rough=0.95)
M['grass']  = mat("grass", (0.20, 0.45, 0.18), rough=0.95)
M['wood']   = mat("wood", (0.45, 0.32, 0.18), rough=0.9)
M['metal']  = mat("metal", (0.35, 0.36, 0.40), rough=0.45, metal=0.9)
M['lampglow']=mat("lampglow", (1.0, 0.75, 0.40), rough=0.3, emit=(1.0,0.7,0.35), emit_strength=8.0)

M['ghost_body']  = mat("ghost_body",  (0.55, 0.80, 0.85), rough=0.4,
                       emit=(0.35, 0.70, 0.80), emit_strength=0.35, alpha=0.55)
M['ghost_dog_eye']=mat("ghost_dog_eye",(1.0, 0.08, 0.08), rough=0.2, emit=(1.0, 0.10, 0.08), emit_strength=3.0)
M['vamp_cape']   = mat("vamp_cape",   (0.10, 0.06, 0.12), rough=0.9)
M['vamp_cape_in']= mat("vamp_cape_in",(0.45, 0.04, 0.07), rough=0.8)
M['vamp_skin']   = mat("vamp_skin",   (0.85, 0.82, 0.90), rough=0.5)
M['vamp_eye']    = mat("vamp_eye",    (1.0, 0.05, 0.05), rough=0.2, emit=(1.0, 0.05, 0.05), emit_strength=3.0)
M['fang']        = mat("fang",        (0.98, 0.98, 0.95), rough=0.3)
M['hair_black']  = mat("hair_black",  (0.05, 0.04, 0.08), rough=0.7)
M['ghand']       = mat("ghost_hand_mat", (0.62, 0.52, 0.72), rough=0.6,
                       emit=(0.45, 0.35, 0.60), emit_strength=0.25, alpha=0.7)
M['hand_tip']    = mat("hand_tip",    (0.90, 0.92, 1.0), rough=0.2, emit=(0.90, 0.95, 1.0), emit_strength=2.5)

# ============================================================
# CAT HERO  (faces +Y)
# ============================================================
def make_cat():
    clear_scene()
    R = root_empty("CatRoot")

    body = sphere("body", (0, 0.05, 0.62), scale=(0.62, 0.85, 0.60))
    setmat(body, M['fur_orange']); parent(body, R)

    belly = sphere("belly", (0, -0.22, 0.55), scale=(0.45, 0.55, 0.42))
    setmat(belly, M['fur_cream']); parent(belly, R)

    # head
    head = sphere("head", (0, 0.42, 1.18), scale=(0.78, 0.72, 0.68))
    setmat(head, M['fur_orange']); parent(head, R)

    # muzzle
    muzzle = sphere("muzzle", (0, 0.72, 1.05), scale=(0.34, 0.26, 0.22))
    setmat(muzzle, M['fur_cream']); parent(muzzle, R)

    nose = sphere("nose", (0, 0.86, 1.10), scale=(0.09, 0.06, 0.06))
    setmat(nose, M['pink']); parent(nose, R)

    # eyes
    for sx, nm in ((-1, "eye_l"), (1, "eye_r")):
        e = sphere(nm, (0.24*sx, 0.70, 1.22), scale=(0.16, 0.10, 0.20))
        setmat(e, M['eye_green']); parent(e, R)
        p = sphere(nm+"_pupil", (0.24*sx, 0.77, 1.22), scale=(0.07, 0.06, 0.15))
        setmat(p, M['eye_black']); parent(p, R)
        g = sphere(nm+"_glint", (0.28*sx, 0.80, 1.28), scale=(0.04, 0.03, 0.04))
        setmat(g, M['white_glint']); parent(g, R)

    # ears
    for sx, nm in ((-1, "ear_l"), (1, "ear_r")):
        ear = cone(nm, (0.34*sx, 0.30, 1.62), r=0.20, depth=0.42, verts=4,
                   rot=(math.radians(-12), math.radians(18*sx), math.radians(45)))
        setmat(ear, M['fur_orange']); parent(ear, R)
        inn = cone(nm+"_in", (0.33*sx, 0.34, 1.60), r=0.11, depth=0.28, verts=4,
                   rot=(math.radians(-12), math.radians(18*sx), math.radians(45)))
        setmat(inn, M['pink']); parent(inn, R)

    # tabby stripes on head
    for i, sy in enumerate((0.30, 0.42)):
        xs = (-0.16, 0.16) if i else (0.0,)
        for j, sx in enumerate(xs):
            s = box(f"stripe_h{i}{j}", (sx, sy, 1.52 - 0.06*i), scale=(0.05, 0.16, 0.05),
                    rot=(math.radians(-30), 0, 0))
            setmat(s, M['fur_dark']); parent(s, R)

    # back stripes
    for i in range(3):
        s = box(f"stripe_b{i}", (0, 0.10 - 0.22*i, 0.92 - 0.02*i), scale=(0.42 - 0.06*i, 0.09, 0.06),
                rot=(math.radians(15), 0, 0))
        setmat(s, M['fur_dark']); parent(s, R)

    # collar + bell
    collar = torus("collar", (0, 0.30, 0.92), major=0.30, minor=0.045, rot=(math.radians(12), 0, 0))
    setmat(collar, M['collar_red']); parent(collar, R)
    bell = sphere("bell", (0, 0.52, 0.84), scale=(0.11, 0.11, 0.11))
    setmat(bell, M['gold']); parent(bell, R)

    # legs
    leg_data = ((-0.28, 0.30, "leg_fl"), (0.28, 0.30, "leg_fr"),
                (-0.30, -0.30, "leg_bl"), (0.30, -0.30, "leg_br"))
    for lx, ly, nm in leg_data:
        leg = capsule(nm, (lx, ly, 0.26), radius=0.12, depth=0.30)
        setmat(leg, M['fur_orange']); parent(leg, R)
        paw = sphere(nm+"_paw", (lx, ly - 0.02, 0.08), scale=(0.15, 0.18, 0.10))
        setmat(paw, M['fur_cream']); parent(paw, R)

    # tail: chain of spheres parented to a "tail" empty (animatable in game)
    tail = root_empty("tail")
    parent(tail, R); tail.location = (0, -0.42, 0.75)
    seg = tail
    for i in range(6):
        t = sphere(f"tail_{i}", (0, 0, 0),
                   scale=(0.095 - 0.007*i, 0.095 - 0.007*i, 0.095 - 0.007*i), seg=12, ring=8)
        setmat(t, M['fur_orange'] if i < 4 else M['fur_cream'])
        parent(t, seg)
        t.location = (0, -0.02 - 0.03*i, 0.20 - 0.02*i)
        seg = t
    export(R, "cat.glb")

# ============================================================
# ZOMBIES  (face +Y, arms forward)
# ============================================================
def make_zombie(kind, skin_key, out):
    clear_scene()
    R = root_empty("ZombieRoot")
    skin = M[skin_key]
    if kind == "brute":
        S = 1.35; arm = 0.34; leglen = 0.85
    elif kind == "runner":
        S = 0.92; arm = 0.20; leglen = 1.05
    else:
        S = 1.0; arm = 0.24; leglen = 0.95

    hip = box("hips", (0, 0, 1.05*S), scale=(0.55*S, 0.35*S, 0.3*S))
    setmat(hip, M['cloth_dark']); parent(hip, R)

    torso = box("torso", (0, 0.03*S, 1.5*S), scale=(0.62*S, 0.40*S, 0.7*S),
                rot=(math.radians(-8 if kind != "runner" else -22), 0, 0))
    setmat(torso, M['cloth_dark']); parent(torso, R)
    # torn shirt patch
    patch = box("shirt_tear", (0.12*S, -0.19*S, 1.35*S), scale=(0.22*S, 0.05*S, 0.28*S),
                rot=(math.radians(-8), 0, math.radians(12)))
    setmat(patch, M['cloth_rag']); parent(patch, R)

    head = sphere("head", (0, 0.10*S, 2.05*S), scale=(0.42*S, 0.44*S, 0.46*S))
    setmat(head, skin); parent(head, R)
    jaw = box("jaw", (0, 0.24*S, 1.92*S), scale=(0.22*S, 0.14*S, 0.10*S))
    setmat(jaw, M['mouth_dark']); parent(jaw, R)
    for sx, nm in ((-1, "eye_l"), (1, "eye_r")):
        e = sphere(nm, (0.14*S*sx, 0.30*S, 2.10*S), scale=(0.07*S, 0.05*S, 0.07*S))
        setmat(e, M['zeye']); parent(e, R)
    # wound patches
    for i in range(2):
        w = sphere(f"wound{i}", (random.uniform(-0.2,0.2)*S, -0.21*S, random.uniform(1.2,1.7)*S),
                   scale=(0.10*S, 0.04*S, 0.14*S))
        setmat(w, M['wound']); parent(w, R)

    # arms stretched forward
    for sx, nm in ((-1, "arm_l"), (1, "arm_r")):
        sh = sphere(nm+"_sh", (0.40*S*sx, 0.05*S, 1.75*S), scale=(0.22*S, 0.22*S, 0.22*S))
        setmat(sh, skin); parent(sh, R)
        up = capsule(nm, (0.42*S*sx, 0.30*S, 1.72*S), radius=arm*0.5*S, depth=0.5*S,
                     rot=(math.radians(80), 0, math.radians(6*sx)))
        setmat(up, skin); parent(up, R)
        fo = capsule(nm+"_fo", (0.40*S*sx, 0.72*S, 1.68*S), radius=arm*0.42*S, depth=0.45*S,
                     rot=(math.radians(88), 0, math.radians(4*sx)))
        setmat(fo, skin); parent(fo, R)
        hnd = sphere(nm+"_hand", (0.38*S*sx, 0.95*S, 1.66*S), scale=(0.13*S,0.15*S,0.10*S))
        setmat(hnd, skin); parent(hnd, R)

    # legs
    for sx, nm in ((-1, "leg_l"), (1, "leg_r")):
        th = capsule(nm, (0.18*S*sx, 0, 0.62*S), radius=0.16*S, depth=leglen*0.5*S)
        setmat(th, M['cloth_dark']); parent(th, R)
        sh_ft = box(nm+"_foot", (0.18*S*sx, 0.08*S, 0.05*S), scale=(0.16*S, 0.30*S, 0.10*S))
        setmat(sh_ft, M['cloth_rag']); parent(sh_ft, R)
    export(R, out)

# ============================================================
# PROPS
# ============================================================
def make_tree():
    clear_scene()
    R = root_empty("TreeRoot")
    tr = cone("trunk", (0, 0, 1.4), r=0.28, depth=2.8, verts=10)
    tr.scale = (1, 1, 1); setmat(tr, M['bark']); parent(tr, R)
    random.seed(7)
    for i in range(5):
        a = random.uniform(0, 2*math.pi)
        br = cone(f"branch{i}", (math.cos(a)*0.5, math.sin(a)*0.5, 2.2 + random.uniform(0,0.7)),
                  r=0.09, depth=random.uniform(0.9, 1.5), verts=8,
                  rot=(random.uniform(-0.9, 0.9), random.uniform(-0.9, 0.9), a))
        setmat(br, M['bark']); parent(br, R)
    export(R, "tree.glb")

def make_rock():
    clear_scene()
    R = root_empty("RockRoot")
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.8, location=(0,0,0.45))
    o = bpy.context.object; o.name = "rock"
    o.scale = (1.0, 0.85, 0.7)
    for v in o.data.vertices:
        v.co += v.co.normalized() * random.uniform(-0.08, 0.10)
    setmat(o, M['rock']); smooth(o, 1.2); parent(o, R)
    small = sphere("chip", (0.7, 0.3, 0.18), scale=(0.3, 0.28, 0.22), seg=8, ring=6)
    setmat(small, M['rock']); parent(small, R)
    export(R, "rock.glb")

def make_grass():
    clear_scene()
    R = root_empty("GrassRoot")
    random.seed(3)
    for i in range(7):
        a = random.uniform(0, 2*math.pi); d = random.uniform(0.05, 0.3)
        b = box(f"blade{i}", (math.cos(a)*d, math.sin(a)*d, 0.22),
                scale=(0.035, 0.06, 0.45 + random.uniform(0, 0.25)),
                rot=(random.uniform(-0.25, 0.25), random.uniform(-0.25, 0.25), a))
        setmat(b, M['grass']); parent(b, R)
    export(R, "grass.glb")

def make_fence():
    clear_scene()
    R = root_empty("FenceRoot")
    for px in (-1.2, 1.2):
        post = box(f"post{px}", (px, 0, 0.55), scale=(0.14, 0.14, 1.1))
        setmat(post, M['wood']); parent(post, R)
        top = cone(f"posttop{px}", (px, 0, 1.16), r=0.10, depth=0.16, verts=4)
        setmat(top, M['wood']); parent(top, R)
    for i, h in enumerate((0.78, 0.42)):
        plank = box(f"plank{i}", (0, 0, h), scale=(2.5, 0.06, 0.16))
        setmat(plank, M['wood']); parent(plank, R)
        # broken gap detail
        brk = box(f"brk{i}", (0.4, 0, h), scale=(0.35, 0.07, 0.15), rot=(0, math.radians(8*i), 0))
        setmat(brk, M['wood']); parent(brk, R)
    export(R, "fence.glb")

def make_lamp():
    clear_scene()
    R = root_empty("LampRoot")
    base = cone("base", (0, 0, 0.12), r=0.28, depth=0.24, verts=12)
    setmat(base, M['metal']); parent(base, R)
    pole = capsule("pole", (0, 0, 2.1), radius=0.07, depth=4.0)
    setmat(pole, M['metal']); parent(pole, R)
    arm = capsule("arm", (0.3, 0, 4.1), radius=0.055, depth=0.7, rot=(0, math.radians(80), 0))
    setmat(arm, M['metal']); parent(arm, R)
    shade = cone("shade", (0.62, 0, 4.02), r=0.28, depth=0.3, verts=12, rot=(math.radians(180), 0, 0))
    setmat(shade, M['metal']); parent(shade, R)
    bulb = sphere("bulb", (0.62, 0, 3.88), scale=(0.16, 0.16, 0.14))
    setmat(bulb, M['lampglow']); parent(bulb, R)
    export(R, "lamp.glb")

def make_crate():
    clear_scene()
    R = root_empty("CrateRoot")
    c = box("crate", (0, 0, 0.45), scale=(0.9, 0.9, 0.9))
    setmat(c, M['wood']); parent(c, R)
    for i in range(2):
        slat = box(f"slat{i}", (0, 0, 0.45), scale=(0.94, 0.06, 0.88), rot=(0, 0, math.radians(45 - 90*i)))
        setmat(slat, M['cloth_rag']); parent(slat, R)
    rim = box("rim", (0, 0, 0.9), scale=(0.94, 0.94, 0.05))
    setmat(rim, M['wood']); parent(rim, R)
    export(R, "crate.glb")

# ============================================================
# GHOST DOG  鬼狗 (faces +Y)
# ============================================================
def make_ghost_dog():
    clear_scene()
    R = root_empty("GhostDogRoot")
    body = sphere("body", (0, -0.05, 0.72), scale=(0.48, 1.05, 0.52))
    setmat(body, M['ghost_body']); parent(body, R)
    chest = sphere("chest", (0, 0.42, 0.78), scale=(0.46, 0.45, 0.46))
    setmat(chest, M['ghost_body']); parent(chest, R)
    head = sphere("head", (0, 0.82, 1.06), scale=(0.36, 0.36, 0.32))
    setmat(head, M['ghost_body']); parent(head, R)
    snout = cone("snout", (0, 1.12, 1.00), r=0.14, depth=0.42, verts=12,
                 rot=(math.radians(-90), 0, 0))
    setmat(snout, M['ghost_body']); parent(snout, R)
    nose = sphere("nose", (0, 1.32, 1.02), scale=(0.06, 0.05, 0.05))
    setmat(nose, M['eye_black']); parent(nose, R)
    for sx, nm in ((-1, "ear_l"), (1, "ear_r")):
        ear = cone(nm, (0.20*sx, 0.72, 1.38), r=0.12, depth=0.34, verts=4,
                   rot=(math.radians(-8), math.radians(14*sx), math.radians(40)))
        setmat(ear, M['ghost_body']); parent(ear, R)
    for sx, nm in ((-1, "eye_l"), (1, "eye_r")):
        e = sphere(nm, (0.15*sx, 1.08, 1.12), scale=(0.07, 0.05, 0.08))
        setmat(e, M['ghost_dog_eye']); parent(e, R)
    # 翹尾
    tail = cone("tail", (0, -0.72, 1.05), r=0.09, depth=0.75, verts=8,
                rot=(math.radians(28), 0, 0))
    setmat(tail, M['ghost_body']); parent(tail, R)
    tt = sphere("tail_tip", (0, -0.88, 1.38), scale=(0.10, 0.10, 0.12))
    setmat(tt, M['ghost_body']); parent(tt, R)
    # 四短腿
    for lx, ly, nm in ((-0.24, 0.38, "leg_fl"), (0.24, 0.38, "leg_fr"),
                       (-0.24, -0.42, "leg_bl"), (0.24, -0.42, "leg_br")):
        leg = capsule(nm, (lx, ly, 0.30), radius=0.09, depth=0.42)
        setmat(leg, M['ghost_body']); parent(leg, R)
    export(R, "ghost_dog.glb")

# ============================================================
# VAMPIRE  吸血鬼 (faces +Y)
# ============================================================
def make_vampire():
    clear_scene()
    R = root_empty("VampireRoot")
    cape = cone("cape", (0, -0.06, 1.00), r=0.92, depth=2.0, verts=20)
    setmat(cape, M['vamp_cape']); parent(cape, R)
    inner = box("cape_in", (0, 0.28, 1.15), scale=(0.5, 0.06, 1.3))
    setmat(inner, M['vamp_cape_in']); parent(inner, R)
    # 高領圓盤（立在頭後）
    collar = capsule("collar", (0, -0.30, 1.95), radius=0.52, depth=0.07,
                     rot=(math.radians(90), 0, 0))
    setmat(collar, M['vamp_cape_in']); parent(collar, R)
    head = sphere("head", (0, 0.12, 2.02), scale=(0.34, 0.36, 0.40))
    setmat(head, M['vamp_skin']); parent(head, R)
    peak = cone("peak", (0, 0.02, 2.36), r=0.14, depth=0.22, verts=4,
                rot=(math.radians(180), 0, 0))
    setmat(peak, M['hair_black']); parent(peak, R)
    for sx, nm in ((-1, "eye_l"), (1, "eye_r")):
        e = sphere(nm, (0.12*sx, 0.40, 2.06), scale=(0.06, 0.04, 0.06))
        setmat(e, M['vamp_eye']); parent(e, R)
    # 尖牙兩顆（向下）
    for fx, nm in ((-0.09, "fang_l"), (0.09, "fang_r")):
        f = cone(nm, (fx, 0.42, 1.86), r=0.035, depth=0.14, verts=8,
                 rot=(math.radians(180), 0, 0))
        setmat(f, M['fang']); parent(f, R)
    # 細長手臂
    for sx, nm in ((-1, "arm_l"), (1, "arm_r")):
        up = capsule(nm, (0.42*sx, 0.28, 1.55), radius=0.055, depth=0.6,
                     rot=(math.radians(70), 0, math.radians(10*sx)))
        setmat(up, M['vamp_skin']); parent(up, R)
        hnd = sphere(nm+"_hand", (0.46*sx, 0.62, 1.30), scale=(0.08, 0.10, 0.07))
        setmat(hnd, M['vamp_skin']); parent(hnd, R)
    export(R, "vampire.glb")

# ============================================================
# GHOST HAND  鬼手 (從土裡伸出的爪手, faces +Y)
# ============================================================
def make_ghost_hand():
    clear_scene()
    R = root_empty("HandRoot")
    wrist = capsule("wrist", (0, 0, 0.28), radius=0.17, depth=0.55)
    setmat(wrist, M['ghand']); parent(wrist, R)
    palm = sphere("palm", (0, 0.02, 0.62), scale=(0.30, 0.26, 0.22))
    setmat(palm, M['ghand']); parent(palm, R)
    # 4 根彎曲手指（兩段微彎）+ 發白指尖
    for i, fx in enumerate((-0.18, -0.06, 0.06, 0.18)):
        s1 = capsule(f"f{i}_a", (fx, 0.04, 0.85), radius=0.05, depth=0.32,
                     rot=(math.radians(12), 0, 0))
        setmat(s1, M['ghand']); parent(s1, R)
        s2 = capsule(f"f{i}_b", (fx, 0.16, 1.02), radius=0.042, depth=0.26,
                     rot=(math.radians(60), 0, 0))
        setmat(s2, M['ghand']); parent(s2, R)
        tc = sphere(f"f{i}_tip", (fx, 0.27, 1.10), scale=(0.05, 0.05, 0.05))
        setmat(tc, M['hand_tip']); parent(tc, R)
    # 拇指
    th = capsule("thumb", (0.28, 0.10, 0.66), radius=0.055, depth=0.30,
                 rot=(math.radians(30), 0, math.radians(-50)))
    setmat(th, M['ghand']); parent(th, R)
    tth = sphere("thumb_tip", (0.36, 0.20, 0.80), scale=(0.05, 0.05, 0.05))
    setmat(tth, M['hand_tip']); parent(tth, R)
    export(R, "ghost_hand.glb")

# ============================================================
make_cat()
make_zombie("walker", 'skin_walker', "zombie_walker.glb")
make_zombie("runner", 'skin_runner', "zombie_runner.glb")
make_zombie("brute",  'skin_brute',  "zombie_brute.glb")
make_ghost_dog()
make_vampire()
make_ghost_hand()
make_tree(); make_rock(); make_grass(); make_fence(); make_lamp(); make_crate()
print("ALL DONE")
