// Glass-door reach-ins with sprung hinges, plus window glazing and the plastic dust sheets over closed registers.
import * as THREE from 'three';
import { COMMON, LIGHTING } from '../render/glsl.js';
import { GB } from './geom.js';
import { clamp } from '../util.js';
import { layerOf } from '../render/textures.js';
const GV = /* glsl */ `precision highp float; in vec3 position,normal; in vec2 uv; in vec4 iA,iQ,iD,iS; uniform mat4 viewMatrix,projectionMatrix; out vec3 vP,vN,vL; out vec4 vS; out vec2 vU; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); } void main(){ vec3 p=position*iD.xyz; vL=p; vP=qr(iQ,p)+iA.xyz; vN=qr(iQ,normal); vS=vec4(iS.xyz,iA.w); vU=uv; gl_Position=iD.x>0.?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(2.,2.,2.,1.); }`;
const GF =
  COMMON +
  LIGHTING +
  /* glsl */ `in vec3 vP,vN,vL; in vec4 vS; in vec2 vU; layout(location=0) out vec4 oC; void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.) N=-N; vec3 n=texture(uNoise,vP*.7).xyz-.5; float kind=vS.w; vec4 air=airAt(vP+N*.3); float soot=air.b; vec3 R=reflect(-V,normalize(N+n*(kind>1.5?.7:.012))); float nv=max(dot(N,V),0.); float F=.04+.96*pow(clamp(1.-nv,0.,1.),5.); float g=texture(uGI,volUV(vP+N*.6)).x; vec3 spec=(lampSpec(vP,R,kind>1.5?.22:.05)*uLamp*1.3+vec3(.5)*g*(.5+.5*max(R.y,0.)))*F; float a=.03; vec3 c=vec3(0.);
  for(int i=0;i<8;i++){ if(i>=uNFL) break; vec3 L=uFL[i].xyz-vP; float d2=dot(L,L); vec3 H=normalize(L*inversesqrt(d2)+V); spec+=uFC[i]/(d2+1.)*ggx(max(dot(N,H),0.),.14)*F*2.; }
  if(kind<.5){ float fog=vS.x; float e=smoothstep(.42,.05,min(.36-abs(vL.x),.93-abs(vL.y))*2.6); float fr=clamp(fog*(.55+n.x*1.6)+e*.16*(.6+fog),0.,.85); vec3 lt=vec3(.85,.92,1.)*(g*.8+.30); c=lt*fr*.55; a=max(a,fr); }
  else if(kind>1.5){ float w=.13+.20*pow(clamp(1.-nv,0.,1.),2.)+.25*abs(n.y); vec3 lt=WHITE*(g*1.05); for(int i=0;i<8;i++){ if(i>=uNFL) break; vec3 L=uFL[i].xyz-vP; lt+=uFC[i]/(dot(L,L)+1.)*.4; } c=lt*w; a=w; spec*=2.2; a*=1.-vS.y; c*=1.-vS.y; spec*=1.-vS.y; }
  c*=1.-soot*.8; a=mix(a,.94,clamp(soot*1.1,0.,1.)); c+=vec3(.012)*soot; oC=vec4(c+spec*(1.-soot*.8),a); }`;
export class Doors {
  constructor(pipe, store, items, sound) {
    this.items = items;
    this.sound = sound;
    this.layer = layerOf('_plain');
    this.list = store.doors.map((d) => ({ ...d, a: 0, v: 0, target: 0, t: 0, fog: 0, broken: false, hx: 0, hz: 0 }));
    const n = this.list.length,
      W = 0.39,
      H = 0.94;
    const fr = new GB();
    fr.mat('#26292c', 0.35, 0.5);
    for (const s of [-1, 1]) {
      fr.box(s * (W - 0.018), 0, 0, 0.018, H, 0.018);
      fr.box(0, s * (H - 0.022), 0, W, 0.022, 0.018);
    }
    fr.mat('#c9cdd0', 0.22, 0.9);
    fr.box(W - 0.06, 0, 0.045, 0.011, 0.28, 0.011);
    for (const s of [-1, 1]) fr.box(W - 0.06, s * 0.25, 0.03, 0.009, 0.012, 0.02);
    this.fr = this.inst(fr.build(), n);
    this.frM = {
      arch: { name: 'door' },
      near: this.fr.g,
      far: this.fr.g,
      count: n,
      isLoose: false,
      sphere: new THREE.Sphere(new THREE.Vector3(-34, 1.2, -18), 22),
      box: new THREE.Box3(new THREE.Vector3(-48, 0, -28), new THREE.Vector3(-25, 2.4, -8)),
    };
    pipe.addItems(this.frM, { noShadow: true });
    const pl = (nx, ny) => new THREE.PlaneGeometry(2, 2, nx, ny);
    const mk = (pg, cnt) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = pg.index;
      for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, pg.getAttribute(k));
      return this.inst(g, cnt);
    };
    this.gl = mk(pl(1, 1), n + store.glass.length);
    store.glass.forEach(([x, y, z, a, b], i) => {
      const o = (n + i) * 4;
      this.gl.A.set([x, y, z, 1], o);
      this.gl.Q.set([0, 0, 0, 1], o);
      this.gl.D.set([a, b, 1, 0], o);
    });
    const mat = pipe.mat(
      GV,
      GF,
      {},
      {},
      {
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      },
    );
    const add = (g, o) => {
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      m.renderOrder = o;
      pipe.main.add(m);
      return m;
    };
    add(this.gl.g, 1500);
    // draped polyethylene
    const sp = new THREE.PlaneGeometry(2, 2, 14, 40);
    sp.rotateX(-Math.PI / 2);
    const P = sp.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) * 1.5,
        z = P.getZ(i) * 1.12;
      const over = Math.max(0, Math.abs(x) - 0.78) + Math.max(0, Math.abs(z) - 0.98) * 1.2;
      const bump = z < -0.15 && z > -0.45 ? 0.34 * (1 - (Math.abs(z + 0.3) / 0.15) * 0.6) * clamp(1.3 - Math.abs(x)) : 0;
      const f = Math.sin(x * 17 + z * 9) * 0.018 + Math.sin(z * 31 + x * 5) * 0.014;
      P.setXYZ(
        i,
        Math.sign(x) * Math.min(Math.abs(x), 0.8 + over * 0.14) + f,
        bump - 0.42 - over * 1.18 + f,
        Math.sign(z) * Math.min(Math.abs(z), 1.02),
      );
    }
    sp.computeVertexNormals();
    this.sheets = store.sheets.map(([x, y, z, a, b]) => ({ x, y, z, a, b, gone: 0 }));
    this.sh = mk(sp, this.sheets.length);
    this.sheets.forEach((s, i) => {
      this.sh.A.set([s.x, s.y, s.z, 2], i * 4);
      this.sh.Q.set([0, 0, 0, 1], i * 4);
      this.sh.D.set([s.a, 1, s.b, 0], i * 4);
    });
    add(this.sh.g, 1501);
    this.sh.up();
    this.list.forEach((d, i) => this.write(d, i));
    this.fr.up();
    this.gl.up();
  }
  inst(g, n) {
    const o = { g, A: new Float32Array(n * 4), Q: new Float32Array(n * 4), D: new Float32Array(n * 4), S: new Float32Array(n * 4) };
    const at = {};
    for (const [k, v] of [
      ['iA', o.A],
      ['iQ', o.Q],
      ['iD', o.D],
      ['iS', o.S],
    ]) {
      at[k] = new THREE.InstancedBufferAttribute(v, 4);
      at[k].setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, at[k]);
    }
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    o.up = () => {
      for (const k in at) at[k].needsUpdate = true;
    };
    return o;
  }
  write(d, i) {
    // hinge sits on the edge away from the handle
    const base = d.face > 0 ? Math.PI / 2 : -Math.PI / 2,
      s = -1,
      yaw = base + s * d.a,
      W = 0.39;
    const hx = d.x + Math.cos(base) * s * W,
      hz = d.z - Math.sin(base) * s * W;
    const cx = hx - Math.cos(yaw) * s * W,
      cz = hz + Math.sin(yaw) * s * W;
    d.cx = cx;
    d.cz = cz;
    d.yaw = yaw;
    const q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)],
      o = i * 4;
    this.fr.A.set([cx, d.y, cz, this.layer], o);
    this.fr.Q.set(q, o);
    this.fr.D.set([1, 1, 1, 0.5], o);
    this.gl.A.set([cx, d.y, cz, 0], o);
    this.gl.Q.set(q, o);
    this.gl.D.set(d.broken ? [0, 0, 0, 0] : [0.375, 0.92, 1, 0], o);
    this.gl.S[o] = d.fog;
    if (d.col) {
      d.col.setTranslation({ x: cx, y: d.y, z: cz });
      d.col.setRotation({ x: 0, y: q[1], z: 0, w: q[3] });
    }
  }
  bind(R, world) {
    for (const d of this.list) {
      const c = R.ColliderDesc.cuboid(0.39, 0.94, 0.02)
        .setTranslation(d.cx, d.y, d.cz)
        .setRotation({ x: 0, y: Math.sin(d.yaw / 2), z: 0, w: Math.cos(d.yaw / 2) });
      d.col = world.createCollider(c);
    }
  }
  pick(o, dir, max) {
    let best = null;
    for (const d of this.list) {
      if ((d.cx - o.x) ** 2 + (d.cz - o.z) ** 2 > 9) continue;
      const nx = Math.sin(d.yaw),
        nz = Math.cos(d.yaw),
        dn = dir.x * nx + dir.z * nz;
      if (Math.abs(dn) < 1e-3) continue;
      const t = ((d.cx - o.x) * nx + (d.cz - o.z) * nz) / dn;
      if (t < 0.05 || t > max) continue;
      const x = o.x + dir.x * t - d.cx,
        y = o.y + dir.y * t - d.y,
        z = o.z + dir.z * t - d.cz;
      if (Math.abs(x * nz - z * nx) < 0.39 && Math.abs(y) < 0.94 && (!best || t < best.t)) best = { d, t };
    }
    return best;
  }
  toggle(d) {
    d.target = d.target > 0.1 ? 0 : 1.55;
    d.v += d.target ? 1.6 : -1.2;
    d.t = 0;
    this.sound(d.target ? 'dooropen' : 'doorclose', d.x, d.y, d.z, 0.8);
  }
  update(dt, fire) {
    let dirty = false;
    for (let i = 0; i < this.list.length; i++) {
      const d = this.list[i];
      d.t += dt;
      if (d.target > 0 && d.t > 7) {
        d.target = 0;
      }
      const mv = d.a > 0.001 || d.target > 0 || Math.abs(d.v) > 0.001;
      if (mv) {
        d.v += ((d.target - d.a) * (d.target ? 14 : 5) - d.v * (d.target ? 5 : 2.4)) * dt;
        d.a += d.v * dt;
        if (d.a < 0) {
          if (d.v < -0.35) this.sound('doorshut', d.x, d.y, d.z, clamp(-d.v * 0.5));
          d.a = 0;
          d.v = d.v < -0.6 ? -d.v * 0.18 : 0;
        }
        if (d.a > 1.9) {
          d.a = 1.9;
          d.v *= -0.3;
        }
        d.fog = clamp(d.fog + (d.a > 0.15 ? dt * 0.16 : 0));
        this.write(d, i);
        dirty = true;
      } else if (d.fog > 0) {
        d.fog = Math.max(0, d.fog - dt * 0.05);
        this.write(d, i);
        dirty = true;
      }
      if (!d.broken && (i + (this.f || 0)) % 20 === 0 && fire && fire.gasAt(d.cx, d.y + 0.6, d.cz) > 0.42) {
        d.broken = true;
        this.sound('glass', d.cx, d.y, d.cz, 1);
        this.write(d, i);
        dirty = true;
        fire.note('Freezer door glass shattered');
      }
    }
    this.f = (this.f || 0) + 1;
    if (dirty) {
      this.fr.up();
      this.gl.up();
    }
    if (fire && this.f % 15 === 0) {
      let sd = false;
      this.sheets.forEach((s, i) => {
        if (s.gone >= 1) return;
        const hot =
          fire.gasAt(s.x, 1.6, s.z) > 0.2 ||
          fire.pools.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 2.4) ||
          (fire.lit || []).some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 1.4 + c.r);
        if (hot || s.gone > 0) {
          s.gone = Math.min(1, s.gone + 0.12);
          this.sh.S[i * 4 + 1] = s.gone;
          this.sh.D[i * 4 + 1] = 1 - s.gone * 0.6;
          if (s.gone >= 1) this.sh.D[i * 4] = 0;
          sd = true;
        }
      });
      if (sd) this.sh.up();
    }
  }
}
