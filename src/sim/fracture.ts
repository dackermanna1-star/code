import { Flag, Pattern, Shape, subStones, type ElementInit, type ElementStore } from '../shared/elements';
import { patternsOf } from '../shared/fraglib';
import { Mat, MATERIALS } from '../shared/materials';
import { props } from '../shared/props';
import type { Rng } from '../shared/rng';
import { axisAngle, qmul, qrotv, type Quat, type Vec3 } from '../shared/vec';

const CHUNK = patternsOf('chunk'),
  RUBBLE = patternsOf('rubble');

/** Result of breaking one element: new solid parts plus the volume that turned to dust and grit. */
export interface Broken {
  parts: ElementInit[];
  dust: number;
}

/**
 * Break an element apart. Positions are in the frame the element lives in (world for the
 * static castle, body-local otherwise). `at` is the hit point in element space and
 * `force` 1 = just broken, above ~3 = smashed.
 */
export function fracture(e: ElementStore, i: number, at: Vec3, force: number, rng: Rng, minVolume: number): Broken {
  let h: Vec3 = [e.half[i * 3]!, e.half[i * 3 + 1]!, e.half[i * 3 + 2]!];
  const def = MATERIALS[e.mat[i]!]!,
    q: Quat = [e.quat[i * 4]!, e.quat[i * 4 + 1]!, e.quat[i * 4 + 2]!, e.quat[i * 4 + 3]!],
    p: Vec3 = [e.pos[i * 3]!, e.pos[i * 3 + 1]!, e.pos[i * 3 + 2]!];
  const S = e.shp,
    s = [S[i * 4]!, S[i * 4 + 1]!, S[i * 4 + 2]!, S[i * 4 + 3]!] as const,
    mat = e.mat[i]!,
    seed = e.seed[i]!,
    tone = e.tone[i]!,
    keep = e.flags[i]! & ~(Flag.Anchor | Flag.Ghost | Flag.Fixture);
  const world = (l: Vec3): Vec3 => {
    const r = qrotv(q, l);
    return [p[0] + r[0], p[1] + r[1], p[2] + r[2]];
  };
  const out: Broken = { parts: [], dust: 0 };
  let solid = false;
  switch (e.shape[i]) {
    case Shape.Prop: {
      const k = e.sub[i]!,
        table = props(),
        by = h[0] / table.list[k]!.half[0];
      table.list[k]!.pieces.forEach((c, j) => {
        out.parts.push({
          pos: world([c.c[0] * by, c.c[1] * by, c.c[2] * by]),
          quat: q,
          half: [c.half[0] * by, c.half[1] * by, c.half[2] * by],
          shape: Shape.Piece,
          sub: table.base[k]! + j,
          mat,
          tone,
          seed: rng.int(65536),
          flags: Flag.NoVoxel,
        });
      });
      out.dust = out.parts.length ? 0.004 : 0;
      return out;
    }
    case Shape.Cyl:
      if (def.fracture === 'wood')
        return splitTimber(
          [h[1], h[0] * 0.86, h[0] * 0.86],
          qmul(q, axisAngle(0, 0, 1, Math.PI / 2)),
          world,
          [at[1], -at[0], at[2]],
          (l) => [-l[1], l[0], l[2]],
          0,
          mat,
          tone,
          keep,
          force,
          rng,
          minVolume,
        );
      break;
    case Shape.Frag:
    case Shape.Piece:
    case Shape.Shard:
      out.dust = 8 * h[0] * h[1] * h[2] * 0.1;
      return out;
    case Shape.Gen:
      // Small things shatter; bigger ones leave lumps that fill most of their outline.
      if (Math.max(...h) < 0.1 || mat === Mat.Leaf || mat === Mat.Crystal) {
        out.dust = 8 * h[0] * h[1] * h[2] * 0.1;
        return out;
      }
      solid = true;
      h = [h[0] * 0.8, h[1] * 0.8, h[2] * 0.8];
  }
  if (def.fracture === 'none') {
    out.dust = 0;
    return out;
  }
  if (def.fracture === 'wood') {
    // Work along the longest axis; the grain follows it.
    const L = h[0] >= h[1] && h[0] >= h[2] ? 0 : h[1] >= h[2] ? 1 : 2;
    if (L === 0)
      return splitTimber(
        h,
        q,
        world,
        at,
        (l) => l,
        e.shape[i] === Shape.Wood ? e.flags[i]! & (Flag.JagL | Flag.JagR) : 0,
        mat,
        tone,
        keep,
        force,
        rng,
        minVolume,
      );
    if (L === 1)
      return splitTimber(
        [h[1], h[0], h[2]],
        qmul(q, axisAngle(0, 0, 1, Math.PI / 2)),
        world,
        [at[1], -at[0], at[2]],
        (l) => [-l[1], l[0], l[2]],
        0,
        mat,
        tone,
        keep,
        force,
        rng,
        minVolume,
      );
    return splitTimber(
      [h[2], h[1], h[0]],
      qmul(q, axisAngle(0, 1, 0, -Math.PI / 2)),
      world,
      [at[2], at[1], -at[0]],
      (l) => [-l[2], l[1], l[0]],
      0,
      mat,
      tone,
      keep,
      force,
      rng,
      minVolume,
    );
  }
  if (def.fracture === 'shards' && !solid) {
    out.dust = 8 * h[0] * h[1] * h[2];
    return out;
  }

  // Stone: first along the joints of the smaller stones it is built from.
  const subs = subStones(e.pattern[i]!, seed);
  if (subs.length && force < 2.2) {
    for (const [cx, cy, hx, hy] of subs) {
      const H: Vec3 = [h[0] * hx, h[1] * hy, h[2]],
        left = cx - hx < -0.99,
        right = cx + hx > 0.99,
        sl = ((s[2] * (1 - cx) + s[3] * (1 + cx)) / 2) * cy;
      out.parts.push({
        pos: world([h[0] * cx + sl, h[1] * cy, 0]),
        quat: q,
        half: H,
        taperL: left ? (s[0] * h[0]) / H[0] : 0,
        taperR: right ? (s[1] * h[0]) / H[0] : 0,
        slantL: left ? s[2] * hy : 0,
        slantR: right ? s[3] * hy : 0,
        mat,
        tone,
        seed: rng.int(65536),
        pattern: Pattern.Single,
        flags: keep | Flag.NoVoxel,
      });
    }
    return out;
  }
  const vol = 8 * h[0] * h[1] * h[2],
    cells = rng.pick(force > 1.7 && vol > 0.03 ? RUBBLE : CHUNK).cells;
  for (const c of cells) {
    const v = vol * c.vol;
    if (v < minVolume) {
      out.dust += v;
      continue;
    }
    out.parts.push({
      pos: world([
        c.c[0] * h[0] * (1 + ((s[0] + s[1]) / 2) * c.c[2]) + ((s[2] + s[3]) / 2) * c.c[1],
        c.c[1] * h[1],
        c.c[2] * h[2],
      ]),
      quat: q,
      half: h,
      shape: Shape.Frag,
      sub: c.id,
      mat,
      tone,
      seed,
      flags: Flag.NoVoxel,
    });
  }
  return out;
}

/** Snap timber across at the hit point and, when hit hard, rip it lengthwise into splinters. */
function splitTimber(
  h: Vec3,
  q: Quat,
  world: (l: Vec3) => Vec3,
  at: Vec3,
  back: (l: Vec3) => Vec3,
  jag: number,
  mat: number,
  tone: number,
  keep: number,
  force: number,
  rng: Rng,
  minVolume: number,
): Broken {
  const out: Broken = { parts: [], dust: 8 * h[0] * h[1] * h[2] * 0.05 },
    thick = Math.max(h[1], h[2]);
  const cuts = [-h[0], h[0]],
    n = h[0] < thick * 1.5 ? 0 : force > 2.4 && h[0] > thick * 6 ? 3 : force > 1.5 && h[0] > thick * 4 ? 2 : 1;
  for (let k = 0; k < n; k++)
    cuts.push(
      Math.max(-h[0] * 0.86, Math.min(h[0] * 0.86, k === 0 ? at[0] + rng.jitter(thick) : rng.jitter(h[0] * 0.85))),
    );
  cuts.sort((a, b) => a - b);
  const wide = h[1] >= h[2] ? 1 : 2;
  for (let k = 0; k + 1 < cuts.length; k++) {
    const x0 = cuts[k]!,
      x1 = cuts[k + 1]!,
      hx = (x1 - x0) / 2;
    if (hx < thick * 0.35) {
      out.dust += 8 * hx * h[1] * h[2];
      continue;
    }
    const ends = (k === 0 ? jag & Flag.JagL : Flag.JagL) | (k + 2 === cuts.length ? jag & Flag.JagR : Flag.JagR),
      near = Math.abs((x0 + x1) / 2 - at[0]) < h[0] * 0.7;
    // Lengthwise splits near the hit.
    const strips = h[wide]! > 0.05 && near && force > 1.3 ? (force > 2 && h[wide]! > 0.1 ? 3 : 2) : 1;
    let a = -1;
    for (let j = 0; j < strips; j++) {
      const b = j === strips - 1 ? 1 : a + (2 / strips) * rng.range(0.7, 1.3),
        half: Vec3 = [hx - 0.01, h[1], h[2]],
        c: Vec3 = [(x0 + x1) / 2, 0, 0],
        w = (b - a) / 2;
      half[wide] = h[wide]! * w * 0.97;
      c[wide] = (h[wide]! * (a + b)) / 2;
      a = b;
      const v = 8 * half[0] * half[1] * half[2];
      if (v < minVolume * 0.25) {
        out.dust += v;
        continue;
      }
      out.parts.push({
        pos: world(back(c)),
        quat: q,
        half,
        shape: Shape.Wood,
        mat,
        tone,
        seed: rng.int(65536),
        flags: (keep & ~(Flag.JagL | Flag.JagR)) | ends | Flag.NoVoxel,
      });
    }
  }
  return out;
}
