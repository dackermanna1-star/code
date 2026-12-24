// Planar reflection for damp and flooded asphalt: the block mirrored about the lot's mean height, blurred by its mip chain.
const SKIP = new Set(['ground', 'grit', 'litter', 'grass', 'webs', 'back', 'backlit', 'restlit', 'bay', 'baylit', 'cone', 'rear']);
export function init(g) {
  const { T, U, q } = g; if (!q.mirror) return; const PLANE = -.02, r = g.renderer; let rt = null; const cam = new T.PerspectiveCamera(), hid = [], M = new T.Matrix4(); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
  const size = (w, h) => { rt?.dispose(); rt = new T.WebGLRenderTarget(Math.max(64, Math.round(w * q.mirror)), Math.max(64, Math.round(h * q.mirror)), { type: T.HalfFloatType, format: T.RGBAFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: true }); U.uMirror.value = rt.texture; }; const old = g.onsize; g.onsize = (w, h) => { old?.(w, h); size(w, h); };
  g.pre = () => {
    const c = g.cam, z = g.world.zones; const see = c.position.y > PLANE + .1 && (!g.inside || (g.envName === 'shop' || g.rearOpen)) && z.ground.visible; U.uMirK.value = see ? 1 : 0; if (!see) return;
    const e = c.matrixWorld.elements, m = cam.matrixWorld.elements; for (let k = 0; k < 16; k++) m[k] = e[k]; m[1] = -e[1]; m[4] = -e[4]; m[6] = -e[6]; m[9] = -e[9]; m[13] = 2 * PLANE - e[13];   // x' = Mx, y' = -My, z' = Mz keeps a proper rotation, image flipped in y
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.projectionMatrix.copy(c.projectionMatrix); cam.projectionMatrixInverse.copy(c.projectionMatrixInverse); hid.length = 0; for (const n in z) if (SKIP.has(n) && z[n].visible) { z[n].visible = false; hid.push(z[n]); } if (g.noMirror) for (const o of g.noMirror) if (o.visible) { o.visible = false; hid.push(o); }
    const cl = U.uClip.value; U.uClip.value = PLANE - .015; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); g.sky?.(cam); r.render(g.scene, cam); g.sky?.(c); U.uClip.value = cl; for (const o of hid) o.visible = true;
  };
}
