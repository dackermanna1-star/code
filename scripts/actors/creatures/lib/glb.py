"""Minimal GLB writer: one skinned mesh, one material, WebP/JPEG textures, quantised attributes, compact clips."""
import json, struct, numpy as np

def write(path, V, N, UV, F, JI, JW, rig, rest, clips, images, name, extras=None, mat=None, prims=None):
    """images: list of (mime, bytes) [baseColor, normal, orm]. rest: default local pose {'rot','pos'}.
    prims: optional [(faces, material overrides)] instead of F (e.g. transparent wings as a second primitive)."""
    from .rig import quat
    bin_ = bytearray(); views = []; acc = []
    def view(b, target=None, stride=None):
        while len(bin_) % 4: bin_.append(0)
        v = dict(buffer=0, byteOffset=len(bin_), byteLength=len(b)); 
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        bin_.extend(b); views.append(v); return len(views)-1
    def A(arr, ct, ty, target=None, norm=False, mm=False, stride=None):
        v = view(arr.tobytes(), target, stride); a = dict(bufferView=v, componentType=ct, count=len(arr), type=ty)
        if norm: a['normalized'] = True
        if mm: a['min'] = np.min(arr.reshape(len(arr), -1), 0).astype(float).tolist(); a['max'] = np.max(arr.reshape(len(arr), -1), 0).astype(float).tolist()
        acc.append(a); return len(acc)-1
    n4 = np.zeros((len(N), 4), np.int16); n4[:, :3] = np.round(np.clip(N, -1, 1)*32767)
    uv = np.round(np.clip(UV, 0, 1)*65535).astype(np.uint16)
    w = np.floor(JW*255+.5).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255-w.sum(1); w = w.astype(np.uint8)
    attrs = dict(POSITION=A(V.astype(np.float32), 5126, 'VEC3', 34962, mm=True), NORMAL=A(n4, 5122, 'VEC3', 34962, norm=True, stride=8), TEXCOORD_0=A(uv, 5123, 'VEC2', 34962, norm=True),
                 JOINTS_0=A(JI.astype(np.uint8), 5121, 'VEC4', 34962), WEIGHTS_0=A(w, 5121, 'VEC4', 34962, norm=True))
    prims = prims or [(F, mat or {})]; ind = [A(f.astype(np.uint16).ravel(), 5123, 'SCALAR', 34963) for f, _ in prims]
    nb = len(rig.names); nodes = []
    for i, nm in enumerate(rig.names):
        nd = dict(name=nm, translation=(rig.local(i)+rest.get('pos', {}).get(nm, 0)).round(5).tolist())
        if nm in rest['rot']: nd['rotation'] = quat(rest['rot'][nm]).round(6).tolist()
        c = [j for j in range(nb) if rig.parent[j] == i]
        if c: nd['children'] = c
        nodes.append(nd)
    ibm = np.tile(np.eye(4, dtype=np.float32), (nb, 1, 1)); 
    for i in range(nb): ibm[i, 3, :3] = -rig.pos[i]      # column-major storage
    ib = A(ibm.reshape(nb, 16), 5126, 'MAT4')
    nodes.append(dict(name=name, mesh=0, skin=0)); roots = [i for i in range(nb) if rig.parent[i] < 0]
    imgs = [dict(bufferView=view(b), mimeType=m) for m, b in images]; webp = any(m == 'image/webp' for m, _ in images)
    tex = [({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} if m == 'image/webp' else {'sampler': 0, 'source': i}) for i, (m, _) in enumerate(images)]
    anims = []
    for cn, c in clips.items():
        ti = A(c['times'].astype(np.float32), 5126, 'SCALAR', mm=True); t2 = A(c['times'][[0, -1]].astype(np.float32), 5126, 'SCALAR', mm=True); ch = []; sa = []
        for node, pth, q in c['ch']:
            const = np.abs(q-q[0]).max() < (2e-4 if pth != 'translation' else 2e-4)
            qq = q[[0, -1]] if const else q
            if pth == 'rotation': out = A(np.round(np.clip(qq, -1, 1)*32767).astype(np.int16), 5122, 'VEC4', norm=True)
            else: out = A(qq.astype(np.float32), 5126, 'VEC3')
            sa.append(dict(input=t2 if const else ti, output=out, interpolation='LINEAR')); ch.append(dict(sampler=len(sa)-1, target=dict(node=node, path=pth)))
        anims.append(dict(name=cn, channels=ch, samplers=sa))
    m = dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2), metallicFactor=0.0, roughnessFactor=1.0), normalTexture=dict(index=1), occlusionTexture=dict(index=2, strength=0.8))
    ms = [{**m, **mm, 'name': name+('' if i == 0 else f'_{i}')} for i, (_, mm) in enumerate(prims)]
    g = dict(asset=dict(version='2.0', generator='time-travel-museum scripts/actors/creatures', copyright='CC0 1.0', extras=extras or {}), scene=0, scenes=[dict(name=name, nodes=roots+[nb])], nodes=nodes,
             meshes=[dict(name=name, primitives=[dict(attributes=attrs, indices=q, material=i, mode=4) for i, q in enumerate(ind)])], skins=[dict(name=name, joints=list(range(nb)), inverseBindMatrices=ib, skeleton=roots[0])],
             materials=ms, textures=tex, images=imgs, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], animations=anims, accessors=acc, bufferViews=views, buffers=[dict(byteLength=0)],
             extensionsUsed=['KHR_mesh_quantization']+(['EXT_texture_webp'] if webp else []), extensionsRequired=['KHR_mesh_quantization']+(['EXT_texture_webp'] if webp else []))
    while len(bin_) % 4: bin_.append(0)
    g['buffers'][0]['byteLength'] = len(bin_); js = json.dumps(g, separators=(',', ':')).encode(); js += b' '*(-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12+8+len(js)+8+len(bin_))); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack('<II', len(bin_), 0x004E4942)); f.write(bin_)
    return 12+16+len(js)+len(bin_)
