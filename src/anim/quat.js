// Flat-array quaternion kernels, order (w,x,y,z).
export function qmul(o, oi, a, ai, b, bi) {
  const aw = a[ai],
    ax = a[ai + 1],
    ay = a[ai + 2],
    az = a[ai + 3],
    bw = b[bi],
    bx = b[bi + 1],
    by = b[bi + 2],
    bz = b[bi + 3];
  o[oi] = aw * bw - ax * bx - ay * by - az * bz;
  o[oi + 1] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 2] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 3] = aw * bz + ax * by - ay * bx + az * bw;
}
export function qmulInvA(o, oi, a, ai, b, bi) {
  const aw = a[ai],
    ax = -a[ai + 1],
    ay = -a[ai + 2],
    az = -a[ai + 3],
    bw = b[bi],
    bx = b[bi + 1],
    by = b[bi + 2],
    bz = b[bi + 3];
  o[oi] = aw * bw - ax * bx - ay * by - az * bz;
  o[oi + 1] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 2] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 3] = aw * bz + ax * by - ay * bx + az * bw;
}
export function qrot(o, oi, q, qi, x, y, z) {
  const w = q[qi],
    a = q[qi + 1],
    b = q[qi + 2],
    c = q[qi + 3],
    tx = 2 * (b * z - c * y),
    ty = 2 * (c * x - a * z),
    tz = 2 * (a * y - b * x);
  o[oi] = x + w * tx + b * tz - c * ty;
  o[oi + 1] = y + w * ty + c * tx - a * tz;
  o[oi + 2] = z + w * tz + a * ty - b * tx;
}
export function qirot(o, oi, q, qi, x, y, z) {
  const w = q[qi],
    a = -q[qi + 1],
    b = -q[qi + 2],
    c = -q[qi + 3],
    tx = 2 * (b * z - c * y),
    ty = 2 * (c * x - a * z),
    tz = 2 * (a * y - b * x);
  o[oi] = x + w * tx + b * tz - c * ty;
  o[oi + 1] = y + w * ty + c * tx - a * tz;
  o[oi + 2] = z + w * tz + a * ty - b * tx;
}
export function qnorm(o, i) {
  const l = 1 / Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3]);
  o[i] *= l;
  o[i + 1] *= l;
  o[i + 2] *= l;
  o[i + 3] *= l;
}
export function qnlerp(o, oi, a, ai, b, bi, t) {
  let d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3];
  const s = d < 0 ? -t : t,
    r = 1 - t;
  const w = a[ai] * r + b[bi] * s,
    x = a[ai + 1] * r + b[bi + 1] * s,
    y = a[ai + 2] * r + b[bi + 2] * s,
    z = a[ai + 3] * r + b[bi + 3] * s,
    l = 1 / Math.sqrt(w * w + x * x + y * y + z * z);
  o[oi] = w * l;
  o[oi + 1] = x * l;
  o[oi + 2] = y * l;
  o[oi + 3] = z * l;
}
export function toSAA(o, oi, w, x, y, z) {
  if (w < 0) {
    w = -w;
    x = -x;
    y = -y;
    z = -z;
  }
  const l = Math.sqrt(x * x + y * y + z * z);
  if (l < 1e-8) {
    o[oi] = 2 * x;
    o[oi + 1] = 2 * y;
    o[oi + 2] = 2 * z;
    return;
  }
  const a = (2 * Math.atan2(l, w)) / l;
  o[oi] = x * a;
  o[oi + 1] = y * a;
  o[oi + 2] = z * a;
}
export function fromSAA(o, oi, x, y, z) {
  const a = Math.sqrt(x * x + y * y + z * z) * 0.5;
  if (a < 1e-8) {
    o[oi] = 1;
    o[oi + 1] = x * 0.5;
    o[oi + 2] = y * 0.5;
    o[oi + 3] = z * 0.5;
    qnorm(o, oi);
    return;
  }
  const s = (Math.sin(a) / a) * 0.5;
  o[oi] = Math.cos(a);
  o[oi + 1] = x * s;
  o[oi + 2] = y * s;
  o[oi + 3] = z * s;
}
export const axis = (x, y, z, a) => {
  const s = Math.sin(a / 2);
  return [Math.cos(a / 2), x * s, y * s, z * s];
};
export const euler = (x, y, z) => {
  const o = [0, 0, 0, 0],
    t = [0, 0, 0, 0];
  qmul(t, 0, axis(0, 1, 0, y), 0, axis(1, 0, 0, x), 0);
  qmul(o, 0, t, 0, axis(0, 0, 1, z), 0);
  return o;
};
// rotation taking unit vector a to unit vector b
export function qbetween(o, oi, ax, ay, az, bx, by, bz) {
  const d = ax * bx + ay * by + az * bz;
  if (d < -0.99999) {
    let x = 0,
      y = -az,
      z = ay;
    if (y * y + z * z < 1e-6) {
      x = az;
      y = 0;
      z = -ax;
    }
    const l = 1 / Math.hypot(x, y, z);
    o[oi] = 0;
    o[oi + 1] = x * l;
    o[oi + 2] = y * l;
    o[oi + 3] = z * l;
    return;
  }
  o[oi] = 1 + d;
  o[oi + 1] = ay * bz - az * by;
  o[oi + 2] = az * bx - ax * bz;
  o[oi + 3] = ax * by - ay * bx;
  qnorm(o, oi);
}
// quaternion from orthonormal basis columns (x,y,z axes)
export function qbasis(xx, xy, xz, yx, yy, yz, zx, zy, zz) {
  const t = xx + yy + zz;
  let w, x, y, z;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    w = s / 4;
    x = (yz - zy) / s;
    y = (zx - xz) / s;
    z = (xy - yx) / s;
  } else if (xx > yy && xx > zz) {
    const s = Math.sqrt(1 + xx - yy - zz) * 2;
    w = (yz - zy) / s;
    x = s / 4;
    y = (yx + xy) / s;
    z = (zx + xz) / s;
  } else if (yy > zz) {
    const s = Math.sqrt(1 + yy - xx - zz) * 2;
    w = (zx - xz) / s;
    x = (yx + xy) / s;
    y = s / 4;
    z = (zy + yz) / s;
  } else {
    const s = Math.sqrt(1 + zz - xx - yy) * 2;
    w = (xy - yx) / s;
    x = (zx + xz) / s;
    y = (zy + yz) / s;
    z = s / 4;
  }
  const q = [w, x, y, z];
  qnorm(q, 0);
  return q;
}
