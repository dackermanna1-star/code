// Photographic HDR skies (sun disc removed offline, re-added analytically) + image based lighting.
import { THREE, shared, texture, fetchJson } from './core.js';
import { NOISE } from './materials.js';
export class Sky {
  static async create(world, name, o = {}) {
    const s = new Sky();
    await s.init(world, name, o);
    return s;
  }
  async init(world, name, o) {
    const meta = (this.meta = name ? await fetchJson(`sky/${name}.json`) : { range: 1, vmax: 1, sun_dir: [0, 1, 0], sun_e: [0, 0, 0] });
    const tex = name ? texture(`sky/${name}.webp`, { srgb: false, mip: false, owner: world, aniso: 1 }) : null;
    if (tex) {
      tex.wrapT = THREE.ClampToEdgeWrapping;
      await world.waitTextures();
    }
    const rot = o.rot || 0,
      d = new THREE.Vector3(...meta.sun_dir);
    d.applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    if (o.sunDir) d.set(...o.sunDir).normalize();
    if (o.sunEl != null) {
      const h = Math.hypot(d.x, d.z),
        c = Math.cos(o.sunEl),
        sn = Math.sin(o.sunEl);
      d.set((d.x / h) * c, sn, (d.z / h) * c);
    }
    this.sunDir = d;
    this.sunE = new THREE.Vector3(...(o.sunE || meta.sun_e));
    world.u.uSunDir.value.copy(d);
    world.u.uSunE.value.copy(this.sunE);
    const u = (this.u = {
      uSky: { value: tex },
      uRot: { value: rot },
      uVmax: { value: meta.vmax },
      uRange: { value: meta.range },
      uGain: { value: o.gain ?? 1 },
      uGround: { value: new THREE.Vector3(...(o.ground || [0.2, 0.2, 0.18])) },
      uEnv: { value: 0 },
      uDisc: { value: o.disc ?? 1 },
      uFlow: { value: o.flow ?? 0.0016 },
      ...o.u,
    });
    const mat = (this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: { ...world.u, ...u },
      vertexShader:
        'varying vec3 vD; void main(){ vD = (modelMatrix*vec4(position,0.)).xyz; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*vD, 1.); gl_Position = vec4(p.xy, p.w*.9999999, p.w); }',
      fragmentShader: `varying vec3 vD; uniform sampler2D uSky; uniform float uRot,uVmax,uRange,uGain,uEnv,uDisc,uFlow,uTime,uPre; uniform vec3 uSunDir,uSunE,uGround,uFogC,uFogS,uFogB; ${NOISE}
      ${
        tex
          ? `vec3 pano(vec2 uv){ vec3 c = texture2D(uSky, uv).rgb; return c*c*uRange; }
      vec2 dirUV(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, acos(clamp(d.y,-1.,1.))*.31830989/uVmax); }
      vec3 skyMap(vec3 d){ float c=cos(uRot), s=sin(uRot); vec3 q = vec3(d.x*c-d.z*s, d.y, d.x*s+d.z*c); q.y = max(q.y, -.08); vec2 uv = dirUV(normalize(q)); float t = uTime*.012, a = fract(t), b = fract(t+.5); float k = uFlow*(1.-uEnv)*smoothstep(0.,.25,d.y); vec2 fl = vec2(1.,.12)*k*6.; vec3 A = pano(uv + fl*(a-.5)), B = pano(uv + fl*(b-.5)); return mix(A, B, abs(a*2.-1.))*uGain; }`
          : 'vec3 skyMap(vec3 d){ return vec3(0.); }'
      }
      ${o.pars || ''}
      void main(){ vec3 d = normalize(vD), c = skyMap(d); float mu = dot(d, uSunDir); if (uEnv < .5) { c += uSunE*uDisc*(smoothstep(.99994,.99999,mu)*900. + pow(max(mu,0.),900.)*.35 + pow(max(mu,0.),60.)*.012); }
        ${o.glsl || ''}
        if (uEnv > .5) c = mix(c, uGround, smoothstep(.02,-.10,d.y)); else { float f = 1.-exp(-uFogB.x*exp(uFogB.y*uFogB.z)*${o.fogDist || '2600.'}*exp(-max(d.y,0.)*${o.fogFall || '14.'})); ${o.nofog ? '' : 'c = mix(c, uFogC + uFogS*pow(max(mu,0.),6.), f*smoothstep(.35,-.02,d.y));'} }
        gl_FragColor = vec4(min(uEnv > .5 ? c : c*uPre, vec3(60.)), 1.); }`,
    }));
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
    this.mesh.matrixAutoUpdate = false;
    world.scene.add(this.mesh);
    this.envSize = o.envSize || 256;
    if (!o.noEnv) this.bakeEnv(world);
  }
  bakeEnv(world) {
    // prefiltered radiance for reflections and ambient
    const r = shared.renderer,
      pm = (shared.pmrem ||= new THREE.PMREMGenerator(r)),
      sc = new THREE.Scene();
    this.u.uEnv.value = 1;
    sc.add(this.mesh);
    const rt = pm.fromScene(sc, 0, 0.1, 10, { size: this.envSize });
    this.u.uEnv.value = 0;
    world.scene.add(this.mesh);
    world.disposables.push(rt);
    this.env = rt.texture;
    world.env = rt.texture;
    world.scene.environment = rt.texture;
  }
}
