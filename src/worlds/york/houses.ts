/** Houses along Goodramgate that cannot be entered: real timber frames on the vicars' model, two storeys, ridge along the street. */
import type { Stage } from '../../core/Stage.ts';
import { rng } from '../../kit/noise.ts';
import { H, RAD } from './site.ts';
import { boardDoor, framedWall, gable, joists, louvre, pegRoof, shopShutter, shutWindow, FIN, type Finish, type Open } from './timber.ts';
import { wares, type Ware } from './wares.ts';

export interface Spec {
  id: string; x: number; z: number; /** degrees: local +Z towards the street */ ry: number; w: number; d: number; fin: Finish; /** jetty depth; 0 = flush */ jetty?: number; gh?: number; uh?: number; /** roof rise */ rise?: number;
  /** ground-floor openings, left to right as seen from the street */ g: Open[]; u?: Open[]; louvre?: number[]; hood?: number; porch?: number; seed: number; lean?: number; sides?: boolean; roofTint?: string; posts?: number; pellet?: boolean; ware?: Ware[]; ev?: 'A' | 'B' | 'C' | 'D'; storeys?: 1 | 2; back?: boolean;
}
export const shop = (x: number, w = 1.7, open = 1): Open => ({ x, w, h: 1.08, sill: 0.62, kind: 'shop', open });
export const door = (x: number, w = 0.9): Open => ({ x, w, h: 1.92, kind: 'door' });
export const win = (x: number, w = 0.66, h = 0.8, sill = 0.62, open = 1): Open => ({ x, w, h, sill, kind: 'win', open });

export function streetHouse(s: Stage, o: Spec) {
  const b = s.b, r = rng(o.seed * 31 + 7); const w = o.w, d = o.d, j = o.jetty ?? 0.45, gh = (o.gh ?? 2.45) + (r() - 0.5) * 0.14, uh = o.storeys === 1 ? 0 : (o.uh ?? 2.35) + (r() - 0.5) * 0.14, D = d + (uh ? j : 0), rise = o.rise ?? D * 0.66; const pl = 0.24; const F = FIN[o.fin]; const nb = o.posts ?? Math.max(2, Math.round(w / 3.15)); const posts = Array.from({ length: nb + 1 }, (_, i) => -w / 2 + 0.14 + (w - 0.28) * i / nb);
  const y = Math.min(...[[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, d / 2]].map(([X, Z]) => { const a = o.ry * RAD; return H(o.x + X * Math.cos(a) + Z * Math.sin(a), o.z - X * Math.sin(a) + Z * Math.cos(a)); }));
  const top = pl + gh + uh; const fin = o.fin, zf = d / 2 - 0.085, zu = d / 2 + j - 0.085;
  b.at({ x: o.x, y: y + 0.02, z: o.z, ry: o.ry * RAD, rz: (o.lean ?? (r() - 0.5) * 0.016), rx: (r() - 0.45) * 0.01 }, () => b.with({ ev: o.ev ?? 'C' }, () => {
    // dwarf wall of rubble under the sills, broken by doors
    b.with({ s: 'rubble', bevel: 0.02, wobble: 0.02, seg: 0.4 }, () => { let a = -w / 2 - 0.03; for (const p of o.g.filter(q => q.kind === 'door').sort((p, q) => p.x - q.x)) { if (p.x - p.w / 2 - a > 0.1) b.box(p.x - p.w / 2 - a, pl + 0.5, 0.3, { x: (a + p.x - p.w / 2) / 2, y: -0.5, z: zf }); b.box(p.w + 0.1, 0.62, 0.42, { x: p.x, y: -0.5, z: zf + 0.06 }); a = p.x + p.w / 2; } b.box(w / 2 + 0.03 - a, pl + 0.5, 0.3, { x: (a + w / 2 + 0.03) / 2, y: -0.5, z: zf }); b.box(w + 0.06, pl + 0.5, 0.3, { y: -0.5, z: -d / 2 + 0.085 }); for (const q of [-1, 1]) b.box(0.3, pl + 0.5, d - 0.4, { x: q * (w / 2 - 0.085), y: -0.5 }); });
    framedWall(b, -w / 2, w / 2, pl, gh, zf, { fin, posts, open: o.g, seed: o.seed, braces: 'none', plate: 0.2 });
    if (uh) { // jetty: joist ends, bressummer, upper wall
      joists(b, -w / 2 + 0.12, w / 2 - 0.12, d / 2 - 1.5, d / 2 + j - 0.02, pl + gh + 0.12, { s: F.wood, tint: fin === 'white' || fin === 'buff' ? '#cfc4b0' : F.dt, seed: o.seed, pellet: o.pellet }); b.with({ s: 'boards', bevel: 0 }, () => b.box(w - 0.1, 0.05, D - 0.1, { y: pl + gh + 0.12, z: j / 2 }));
      framedWall(b, -w / 2, w / 2, pl + gh + 0.14, uh - 0.14, zu, { fin, posts, open: o.u ?? [], seed: o.seed + 3, braces: r() < 0.6 ? 'down' : 'up', sill: 0.22 }); }
    // ends and back
    const ends = (sd: number) => b.at({ x: sd * (w / 2 - 0.085), z: 0, ry: sd * Math.PI / 2 }, () => { if (o.sides === false) b.with({ s: F.wall, tint: F.wt, wobble: 0.014, seg: 0.9, bevel: 0.004 }, () => { b.wall([-d / 2, 0], [d / 2, 0], { h: gh + 0.1, t: 0.17, y: pl }); if (uh) b.wall(sd > 0 ? [-d / 2 - j, 0] : [-d / 2, 0], sd > 0 ? [d / 2, 0] : [d / 2 + j, 0], { h: uh, t: 0.17, y: pl + gh + 0.1 }); }); else { const m = [-d / 2 + 0.14, 0, d / 2 - 0.14]; framedWall(b, -d / 2, d / 2, pl, gh + 0.12, 0, { fin, posts: m, seed: o.seed + 9, stud: 0.9, braces: 'none', jowl: 0, bevel: 0 }); if (uh) { const a = sd > 0 ? -d / 2 - j : -d / 2, c = a + D; framedWall(b, a, c, pl + gh + 0.12, uh - 0.12, 0, { fin, posts: [a + 0.14, (a + c) / 2, c - 0.14], seed: o.seed + 11, stud: 0.95, braces: 'down', jowl: 0, bevel: 0 }); } } });
    ends(1); ends(-1);
    b.with({ s: F.wall === 'limeW' ? 'limeW' : 'lime', tint: F.wt, wobble: 0.016, seg: 0.9, bevel: 0.004 }, () => b.wall([-w / 2, -d / 2 + 0.085], [w / 2, -d / 2 + 0.085], { h: gh + uh, t: 0.17, y: pl }));
    b.with({ s: 'oak', bevel: 0, collide: false }, () => { for (const p of posts) b.box(0.25, gh + uh, 0.05, { x: p, y: pl, z: -d / 2 - 0.02, rnd: true }); b.box(w, 0.2, 0.05, { y: pl + gh, z: -d / 2 - 0.02 }); const X = posts[0] + 1.1; b.box(1.06, 2.05, 0.05, { x: X, y: 0.1, z: -d / 2 - 0.02 }); b.with({ s: 'boards' }, () => { b.box(0.86, 1.9, 0.06, { x: X, y: 0.14, z: -d / 2 - 0.025, rnd: true }); if (uh) for (let i = 0; i < nb; i++) b.box(0.7, 0.75, 0.06, { x: (posts[i] + posts[i + 1]) / 2 + 0.3, y: pl + gh + 0.85, z: -d / 2 - 0.025, rnd: true }); }); });
    // gables and roof
    for (const q of [-1, 1]) gable(b, q * (w / 2 - 0.085), D, top, rise, fin, q, { z0: uh ? j / 2 : 0 });
    b.at({ z: uh ? j / 2 : 0 }, () => { pegRoof(b, w, D, { y: top, rise, seed: o.seed, bays: nb, sag: 0.035 + r() * 0.04, tintF: o.roofTint ?? ['#ffffff', '#f2e2d6', '#e3d3c8', '#fff1e4'][o.seed % 4], tintB: ['#e6dccf', '#d9d2c2', '#e0cfc2'][o.seed % 3] }); for (const X of o.louvre ?? []) louvre(b, X, top + rise - 0.12); });
    if (o.hood !== undefined) b.at({ x: o.hood, y: top + rise * 0.55, z: (uh ? j / 2 : 0) - D * 0.1 }, () => b.with({ s: 'limeW', tint: '#d9cfbd', wobble: 0.015, seg: 0.4 }, () => { b.box(0.85, rise * 0.45 + 0.85, 0.75, { taper: 0.82 }); b.with({ s: 'soot' }, () => b.box(0.5, 0.05, 0.42, { y: rise * 0.45 + 0.83 })); }));
    // openings
    const dr = boardDoor(b, 0.9, 1.9, { seed: o.seed }); for (const p of o.g) { if (p.kind === 'door') { b.stamp(dr, { x: p.x - p.w / 2 + 0.01, y: pl - 0.1, z: zf - 0.02, sx: (p.w - 0.02) / 0.9 }); b.blocker(p.w, 2, 0.1, { x: p.x, z: zf }); } else if (p.kind === 'shop') { shopShutter(b, p.x, pl + p.sill, p.w, p.h, d / 2 + 0.03, { open: !!p.open, seed: o.seed + Math.round(p.x * 3) }); b.blocker(p.w, p.h, 0.12, { x: p.x, y: pl + p.sill, z: zf }); } else shutWindow(b, p.x, pl + p.sill, p.w, p.h, zf, { shut: p.open ? (r() < 0.3 ? 'half' : 'open') : 'closed', side: r() < 0.5 ? 1 : -1 }); }
    for (const p of o.u ?? []) shutWindow(b, p.x, pl + gh + 0.14 + p.sill, p.w, p.h, zu, { shut: p.kind === 'glass' ? 'open' : p.open === 0 ? 'closed' : r() < 0.35 ? 'half' : 'open', side: r() < 0.5 ? 1 : -1, glass: p.kind === 'glass' });
    // what can be seen through an open shop window: back wall, floor, wares
    b.with({ s: 'clay', bevel: 0 }, () => b.box(w - 0.3, 0.1, d - 0.3, { y: 0.04 })); const sh = o.g.filter(p => p.kind !== 'door' && p.open); if (sh.length) { b.with({ s: 'lime', tint: '#cfc2a8', bevel: 0 }, () => b.wall([-w / 2 + 0.1, d / 2 - 2.5], [w / 2 - 0.1, d / 2 - 2.5], { h: gh, t: 0.12, y: pl })); for (let i = 1; i < nb; i++) b.with({ s: 'lime', tint: '#c6b89c', bevel: 0 }, () => b.wall([posts[i], d / 2 - 2.5], [posts[i], d / 2 - 0.15], { h: gh, t: 0.12, y: pl })); }
    o.g.filter(p => p.kind === 'shop' && p.open).forEach((p, i) => b.at({ x: p.x, y: pl, z: d / 2 }, () => wares(b, o.ware?.[i] ?? 'plain', p, o.seed + i)));
    if (o.porch !== undefined) b.at({ x: o.porch, z: d / 2 }, () => { b.with({ s: 'rubble', wobble: 0.02, seg: 0.4 }, () => { for (const q of [-0.95, 0.95]) b.box(0.28, 0.65, 1.05, { x: q, y: -0.3, z: 0.52 }); }); b.with({ s: 'oak', bevel: 0.01 }, () => { for (const q of [-0.95, 0.95]) { b.box(0.2, 1.75, 0.2, { x: q, y: 0.33, z: 0.95, rnd: true }); b.beam([q, 2.1, 0], [q, 2.1, 1.05], 0.18, 0.18); b.box(0.08, 0.1, 0.8, { x: q, y: 1.1, z: 0.45 }); } b.box(2.1, 0.2, 0.18, { y: 2.05, z: 0.95 }); }); b.at({ z: 0.5, ry: Math.PI / 2, y: 0 }, () => { gable(b, -0.42, 2.1, 2.24, 1.0, 'frame', -1); pegRoof(b, 1.1, 2.1, { y: 2.24, rise: 1.02, over: 0.16, overEnd: 0.12, seed: 91 }); }); });
  }));
  return y;
}
