// Earth-like atmosphere: transmittance + multiple-scattering tables (Hillaire 2020) computed once on the CPU, shared by JS lighting and GLSL sky.
import * as THREE from 'three';
export const Rg = 6360, Rt = 6460; const HAZE = 1.75;
const BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 3.996e-3 * HAZE, BMA = 4.4e-4 * HAZE, BO = [.65e-3, 1.881e-3, .085e-3];
const dens = h => [Math.exp(-h / 8), Math.exp(-h / 1.2), Math.max(0, 1 - Math.abs(h - 25) / 15)];
function ext(h, o) { const d = dens(h); for (let i = 0; i < 3; i++)o[i] = BR[i] * d[0] + (BM + BMA) * d[1] + BO[i] * d[2]; return d; }
const raySph = (r, mu, R) => { const D = r * r * (mu * mu - 1) + R * R; return D < 0 ? -1 : -r * mu + Math.sqrt(D); };
const rayGround = (r, mu) => { const D = r * r * (mu * mu - 1) + Rg * Rg; if (D < 0) return -1; const t = -r * mu - Math.sqrt(D); return t > 0 ? t : -1; };
export function transmittance(h, mu, out = [0, 0, 0]) { const r = Rg + h, T = raySph(r, mu, Rt), n = 32; let a = 0, b = 0, c = 0; const e = [0, 0, 0]; for (let i = 0; i < n; i++) { const t = (i + .5) / n * T, hh = Math.sqrt(r * r + t * t + 2 * r * mu * t) - Rg; ext(Math.max(0, hh), e); a += e[0]; b += e[1]; c += e[2]; } const d = T / n; out[0] = Math.exp(-a * d); out[1] = Math.exp(-b * d); out[2] = Math.exp(-c * d); return out; }
const TW = 128, TH = 32, MW = 32, MH = 16;
export function buildTables() {
  const T = new Float32Array(TW * TH * 4), tr = [0, 0, 0]; for (let j = 0; j < TH; j++)for (let i = 0; i < TW; i++) { const h = 100 * ((j + .5) / TH) ** 2, x = (i + .5) / TW * 2 - 1, mu = Math.sign(x) * x * x; const g = rayGround(Rg + h, mu); transmittance(h, mu, tr); const k = (j * TW + i) * 4, v = g > 0 ? 0 : 1; T[k] = tr[0] * v; T[k + 1] = tr[1] * v; T[k + 2] = tr[2] * v; T[k + 3] = 1; }
  const sT = (h, mu, o) => { const j = Math.min(TH - 1, Math.max(0, Math.sqrt(Math.max(0, h) / 100) * TH - .5 | 0)), i = Math.min(TW - 1, Math.max(0, (Math.sign(mu) * Math.sqrt(Math.abs(mu)) * .5 + .5) * TW | 0)), k = (j * TW + i) * 4; o[0] = T[k]; o[1] = T[k + 1]; o[2] = T[k + 2]; };
  const M = new Float32Array(MW * MH * 4), dirs = []; for (let i = 0; i < 48; i++) { const y = 1 - 2 * (i + .5) / 48, a = i * 2.399963, s = Math.sqrt(1 - y * y); dirs.push([Math.cos(a) * s, y, Math.sin(a) * s]); }
  const e = [0, 0, 0], ts = [0, 0, 0]; for (let j = 0; j < MH; j++)for (let i = 0; i < MW; i++) {
    const h = 60 * ((j + .5) / MH) ** 2, mus = (i + .5) / MW * 2 - 1, r = Rg + h, sx = Math.sqrt(1 - mus * mus); const L = [0, 0, 0], F = [0, 0, 0];
    for (const d of dirs) {
      const g = rayGround(r, d[1]), tm = g > 0 ? g : raySph(r, d[1], Rt), n = 16, dt = tm / n; const th = [1, 1, 1]; for (let s = 0; s < n; s++) {
        const t = (s + .5) * dt, py = r + d[1] * t, px = d[0] * t, pz = d[2] * t, R = Math.hypot(px, py, pz), hh = R - Rg; const dd = ext(Math.max(0, hh), e); const ms = (px * sx + py * mus) / R; sT(hh, ms, ts);
        for (let c = 0; c < 3; c++) { const sc = BR[c] * dd[0] + BM * dd[1], T1 = Math.exp(-e[c] * dt), I = (1 - T1) / Math.max(1e-9, e[c]) * th[c]; L[c] += I * sc * ts[c] / (4 * Math.PI); F[c] += I * sc; th[c] *= T1; }
      } if (g > 0) { const px = d[0] * tm, py = r + d[1] * tm, R = Rg, ms = (px * sx + py * mus) / R; sT(0, ms, ts); for (let c = 0; c < 3; c++)L[c] += th[c] * ts[c] * Math.max(0, ms) * .3 / Math.PI; }
    } const k = (j * MW + i) * 4; for (let c = 0; c < 3; c++)M[k + c] = L[c] / 48 / (1 - F[c] / 48); M[k + 3] = 1;
  }
  const half = (a, w, h) => { const u = new Uint16Array(a.length); for (let i = 0; i < a.length; i++)u[i] = THREE.DataUtils.toHalfFloat(a[i]); const t = new THREE.DataTexture(u, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return { trans: half(T, TW, TH), ms: half(M, MW, MH) };
}
export const ATM = /* glsl */`
uniform sampler2D tTrans,tMS;const float RG=6360.,RT=6460.;const vec3 BR=vec3(5.802e-3,13.558e-3,33.1e-3),BO=vec3(.65e-3,1.881e-3,.085e-3);const float BM=${BM},BMA=${BMA};
vec3 sunT(float h,float mu){return texture(tTrans,vec2(sign(mu)*sqrt(abs(mu))*.5+.5,sqrt(clamp(h,0.,100.)/100.))).rgb;}
vec3 msL(float h,float mu){return texture(tMS,vec2(mu*.5+.5,sqrt(clamp(h,0.,60.)/60.))).rgb;}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(4.*3.14159265*k*sqrt(k));}
float rs(float r,float mu,float R){float D=r*r*(mu*mu-1.)+R*R;return D<0.?-1.:-r*mu+sqrt(D);}
vec3 skyMarch(vec3 d,vec3 s1,vec3 E1,vec3 s2,vec3 E2,float h0){float r=RG+h0,D=r*r*(d.y*d.y-1.)+RG*RG,g=D>0.?-r*d.y-sqrt(D):-1.;float tm=g>0.?g:rs(r,d.y,RT);vec3 L=vec3(0.),th=vec3(1.);const int N=30;float tp=0.;
 float c1=dot(d,s1),c2=dot(d,s2);vec3 P1=vec3(3./(16.*3.14159265)*(1.+c1*c1)),P2=vec3(3./(16.*3.14159265)*(1.+c2*c2));float M1=hg(c1,.79),M2=hg(c2,.79);
 for(int i=0;i<N;i++){float f=(float(i)+1.)/float(N);float t1=tm*f*f,dt=t1-tp,t=tp+dt*.4;tp=t1;vec3 p=vec3(0.,r,0.)+d*t;float R=length(p),h=max(0.,R-RG);vec3 u=p/R;float dr=exp(-h/8.),dm=exp(-h/1.2),dz=max(0.,1.-abs(h-25.)/15.);vec3 sr=BR*dr;float sm=BM*dm;vec3 ex=sr+vec3(sm+BMA*dm)+BO*dz;
  float m1=dot(u,s1),m2=dot(u,s2);vec3 S=E1*(sunT(h,m1)*(sr*P1+sm*M1)+msL(h,m1)*(sr+sm))+E2*(sunT(h,m2)*(sr*P2+sm*M2)+msL(h,m2)*(sr+sm));vec3 T=exp(-ex*dt);L+=th*(S-S*T)/ex;th*=T;}
 if(g>0.){vec3 u=normalize(vec3(0.,r,0.)+d*g);L+=th*.32/3.14159*(E1*sunT(0.,dot(u,s1))*max(0.,dot(u,s1))+E2*sunT(0.,dot(u,s2))*max(0.,dot(u,s2)));}
 return L;}
`;
