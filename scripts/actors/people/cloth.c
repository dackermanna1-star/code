/* Small-substep XPBD cloth with triangle-mesh collider, friction, self-collision, pins and "cling" (belt) constraints.
 * gcc -O3 -march=native -ffast-math -shared -fPIC cloth.c -o cloth.so -lm */
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef float f;
typedef struct { f x, y, z; } V;
static inline V v3(f x, f y, f z) { V a = {x, y, z}; return a; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, f s) { return v3(a.x * s, a.y * s, a.z * s); }
static inline f dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline f len(V a) { return sqrtf(dot(a, a)); }

/* closest point on triangle, returns barycentrics */
static V closest(V p, V a, V b, V c, f *u, f *v, f *w) {
  V ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  f d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) { *u = 1; *v = 0; *w = 0; return a; }
  V bp = sub(p, b); f d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) { *u = 0; *v = 1; *w = 0; return b; }
  f vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { f t = d1 / (d1 - d3 + 1e-20f); *u = 1 - t; *v = t; *w = 0; return add(a, mul(ab, t)); }
  V cp = sub(p, c); f d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) { *u = 0; *v = 0; *w = 1; return c; }
  f vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { f t = d2 / (d2 - d6 + 1e-20f); *u = 1 - t; *v = 0; *w = t; return add(a, mul(ac, t)); }
  f va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { f t = (d4 - d3) / ((d4 - d3) + (d5 - d6) + 1e-20f); *u = 0; *v = 1 - t; *w = t; return add(b, mul(sub(c, b), t)); }
  f dn = 1.f / (va + vb + vc + 1e-20f); f vv = vb * dn, ww = vc * dn; *u = 1 - vv - ww; *v = vv; *w = ww;
  return add(a, add(mul(ab, vv), mul(ac, ww)));
}

#define HS (1 << 18)
static inline unsigned hsh(int x, int y, int z) { return ((unsigned)(x * 73856093) ^ (unsigned)(y * 19349663) ^ (unsigned)(z * 83492791)) & (HS - 1); }
#define MAXC 12

/* frames: nf body frames; the cloth starts at frame 0 and is integrated to frame nf-1. */
int cloth_sim(int n, f *X, f *Vv, const f *im, int ne, const int *E, const f *L0, const f *L1, f growT, const f *ec,
              int nb, int nt, const int *T, int nf, const f *B, int npin, const int *pin, const f *P, const f *pinc,
              const f *thick, const f *cling, const f *clingk, f dt, int nsub, f grav, f damp, f mu, f selfr, int selfon, const f *fric, f gy, f *out) {
  V *x = (V *)X, *vel = (V *)Vv, *xp = malloc(n * sizeof(V));
  f h = dt / nsub; int *cand = malloc((size_t)n * MAXC * sizeof(int)), *nc = malloc(n * sizeof(int));
  V *bt = malloc(nb * sizeof(V)), *bv = malloc(nb * sizeof(V)), *bn = malloc(nb * sizeof(V));
  int *head = malloc(HS * sizeof(int)), *shead = malloc(HS * sizeof(int)), *snext = malloc(n * sizeof(int));
  int capN = nt * 12 + 1000, *nxt = malloc(capN * sizeof(int)), *cel = malloc(capN * sizeof(int));
  int capP = n * 24, *pa = malloc(capP * 2 * sizeof(int)), np = 0;
  f kd = expf(-damp * h);
  const f CS = .035f;
  if (out) memcpy(out, X, n * 12);
  for (int fr = 0; fr < nf - 1; fr++) {
    const V *b0 = (const V *)(B + (size_t)fr * nb * 3), *b1 = (const V *)(B + (size_t)(fr + 1) * nb * 3);
    f maxmv = 0; for (int i = 0; i < nb; i++) { bv[i] = mul(sub(b1[i], b0[i]), 1.f / dt); f m = len(sub(b1[i], b0[i])); if (m > maxmv) maxmv = m; }
    /* broadphase: hash body triangles at mid position */
    memset(head, -1, HS * sizeof(int)); int nn = 0;
    for (int t = 0; t < nt; t++) {
      V a = mul(add(b0[T[3 * t]], b1[T[3 * t]]), .5f), b = mul(add(b0[T[3 * t + 1]], b1[T[3 * t + 1]]), .5f), c = mul(add(b0[T[3 * t + 2]], b1[T[3 * t + 2]]), .5f);
      int x0 = floorf(fminf(a.x, fminf(b.x, c.x)) / CS), x1 = floorf(fmaxf(a.x, fmaxf(b.x, c.x)) / CS);
      int y0 = floorf(fminf(a.y, fminf(b.y, c.y)) / CS), y1 = floorf(fmaxf(a.y, fmaxf(b.y, c.y)) / CS);
      int z0 = floorf(fminf(a.z, fminf(b.z, c.z)) / CS), z1 = floorf(fmaxf(a.z, fmaxf(b.z, c.z)) / CS);
      for (int i = x0; i <= x1; i++) for (int j = y0; j <= y1; j++) for (int k = z0; k <= z1; k++) {
        if (nn >= capN) { capN *= 2; nxt = realloc(nxt, capN * sizeof(int)); cel = realloc(cel, capN * sizeof(int)); }
        unsigned q = hsh(i, j, k); cel[nn] = t; nxt[nn] = head[q]; head[q] = nn++;
      }
    }
    #pragma omp parallel for num_threads(2) schedule(dynamic, 256)
    for (int i = 0; i < n; i++) {
      nc[i] = 0; if (im[i] == 0) continue;
      f R = .032f + maxmv * .5f; if (R > .06f) R = .06f; if (cling[i] < 1) { f r2 = cling[i] + .09f; if (r2 > R) R = r2; }
      V p = x[i]; f bd[MAXC]; int *c = cand + (size_t)i * MAXC, m = 0;
      int r = (int)ceilf(R / CS), cx = floorf(p.x / CS), cy = floorf(p.y / CS), cz = floorf(p.z / CS);
      for (int a = -r; a <= r; a++) for (int b = -r; b <= r; b++) for (int d = -r; d <= r; d++)
        for (int q = head[hsh(cx + a, cy + b, cz + d)]; q >= 0; q = nxt[q]) {
          int t = cel[q], dup = 0; for (int k = 0; k < m; k++) if (c[k] == t) { dup = 1; break; }
          if (dup) continue;
          V A = mul(add(b0[T[3 * t]], b1[T[3 * t]]), .5f), Bp = mul(add(b0[T[3 * t + 1]], b1[T[3 * t + 1]]), .5f), C = mul(add(b0[T[3 * t + 2]], b1[T[3 * t + 2]]), .5f);
          f u, v, w; f ds = len(sub(p, closest(p, A, Bp, C, &u, &v, &w))); if (ds > R) continue;
          if (m < MAXC) { c[m] = t; bd[m++] = ds; }
          else { int wk = 0; for (int k = 1; k < m; k++) if (bd[k] > bd[wk]) wk = k; if (ds < bd[wk]) { bd[wk] = ds; c[wk] = t; } }
        }
      nc[i] = m;
    }
    /* body vertex normals at mid-frame */
    memset(bn, 0, nb * sizeof(V));
    for (int t = 0; t < nt; t++) { V a = b1[T[3 * t]], N = cross(sub(b1[T[3 * t + 1]], a), sub(b1[T[3 * t + 2]], a)); for (int k = 0; k < 3; k++) bn[T[3 * t + k]] = add(bn[T[3 * t + k]], N); }
    for (int i = 0; i < nb; i++) { f l = len(bn[i]) + 1e-12f; bn[i] = mul(bn[i], 1 / l); }
    for (int s = 0; s < nsub; s++) {
      f tt = (s + 1.f) / nsub, time = fr + tt, g = growT > 0 ? time / growT : 1; if (g > 1) g = 1; g = g * g * (3 - 2 * g);
      for (int i = 0; i < nb; i++) bt[i] = add(b0[i], mul(sub(b1[i], b0[i]), tt));
      if (selfon && (s % 4) == 0) {
        np = 0; f SC = selfr * 1.6f; memset(shead, -1, HS * sizeof(int));
        for (int i = 0; i < n; i++) { unsigned q = hsh(floorf(x[i].x / SC), floorf(x[i].y / SC), floorf(x[i].z / SC)); snext[i] = shead[q]; shead[q] = i; }
        for (int i = 0; i < n && np < capP - 64; i++) { int a = floorf(x[i].x / SC), b = floorf(x[i].y / SC), c = floorf(x[i].z / SC);
          for (int u = -1; u <= 1; u++) for (int v = -1; v <= 1; v++) for (int w = -1; w <= 1; w++)
            for (int q = shead[hsh(a + u, b + v, c + w)]; q >= 0; q = snext[q]) if (q > i) { V d = sub(x[i], x[q]); if (dot(d, d) < SC * SC && np < capP) { pa[2 * np] = i; pa[2 * np + 1] = q; np++; } } }
      }
      for (int i = 0; i < n; i++) { if (im[i] == 0) { xp[i] = x[i]; continue; } vel[i].y -= grav * h; vel[i] = mul(vel[i], kd); xp[i] = x[i]; x[i] = add(x[i], mul(vel[i], h)); }
      f ih2 = 1.f / (h * h);
      for (int k = 0; k < npin; k++) { int i = pin[k]; V a = *(V *)(P + ((size_t)fr * npin + k) * 3), b = *(V *)(P + ((size_t)(fr + 1) * npin + k) * 3), t = add(a, mul(sub(b, a), tt));
        if (im[i] == 0) { x[i] = t; continue; } f al = pinc[k] * ih2; V d = sub(t, x[i]); x[i] = add(x[i], mul(d, im[i] / (im[i] + al))); }
      for (int e = 0; e < ne; e++) { int i = E[2 * e], j = E[2 * e + 1]; f w = im[i] + im[j]; if (w == 0) continue;
        V d = sub(x[i], x[j]); f l = len(d); if (l < 1e-9f) continue; f r = L0[e] + (L1[e] - L0[e]) * g, C = l - r;
        int bend = ec[2 * e + 1] > 0; if (bend && C > 0) continue;
        f al = ec[2 * e] * ih2, lam = -C / (w + al) / l; x[i] = add(x[i], mul(d, lam * im[i])); x[j] = sub(x[j], mul(d, lam * im[j])); }
      if (selfon) for (int k = 0; k < np; k++) { int i = pa[2 * k], j = pa[2 * k + 1]; V d = sub(x[i], x[j]); f l2 = dot(d, d); if (l2 >= selfr * selfr || l2 < 1e-12f) continue;
          f l = sqrtf(l2), w = im[i] + im[j]; if (w == 0) continue; f C = (selfr - l) / (w * l) * .5f; V c = mul(d, C);
          /* friction between layers */
          V rv = sub(sub(x[i], xp[i]), sub(x[j], xp[j])); V nrm = mul(d, 1 / l); V tv = sub(rv, mul(nrm, dot(rv, nrm))); f fr2 = .15f / w; 
          x[i] = add(x[i], sub(mul(c, im[i]), mul(tv, fr2 * im[i]))); x[j] = sub(x[j], sub(mul(c, im[j]), mul(tv, fr2 * im[j]))); }
      for (int i = 0; i < n; i++) if (im[i] > 0 && x[i].y < gy) { x[i].y = gy; x[i].x = xp[i].x + .5f * (x[i].x - xp[i].x); x[i].z = xp[i].z + .5f * (x[i].z - xp[i].z); }
      #pragma omp parallel for num_threads(2) schedule(static)
      for (int i = 0; i < n; i++) { if (!nc[i] || im[i] == 0) continue; int *c = cand + (size_t)i * MAXC; f best = 1e9f; int bk = -1; V bp, bnn, bvv; 
        for (int k = 0; k < nc[i]; k++) { int t = c[k]; f u, v, w; V a = bt[T[3 * t]], b = bt[T[3 * t + 1]], cc = bt[T[3 * t + 2]]; V q = closest(x[i], a, b, cc, &u, &v, &w);
          V d = sub(x[i], q); f l = dot(d, d); if (l < best) { best = l; bk = t; bp = q; 
            bnn = add(add(mul(bn[T[3 * t]], u), mul(bn[T[3 * t + 1]], v)), mul(bn[T[3 * t + 2]], w)); bvv = add(add(mul(bv[T[3 * t]], u), mul(bv[T[3 * t + 1]], v)), mul(bv[T[3 * t + 2]], w)); } }
        if (bk < 0) continue; f bl = len(bnn) + 1e-9f; bnn = mul(bnn, 1 / bl); V d = sub(x[i], bp); f dist = sqrtf(best), sg = dot(d, bnn); V nr;
        if (sg < 0 && -sg < .55f * dist) continue;   /* beside an open hem, not behind the surface */
        if (sg >= 0) { nr = dist > 1e-6f ? mul(d, 1 / dist) : bnn; } else { dist = -dist; nr = dist < -1e-6f ? mul(d, 1 / dist) : bnn; }
        f pen = thick[i] - dist;
        if (pen > 0) { if (pen > .05f) continue; f mp = pen > .004f ? .004f + (pen - .004f) * .3f : pen; x[i] = add(x[i], mul(nr, mp));
          V rv = sub(sub(x[i], xp[i]), mul(bvv, h)); V tv = sub(rv, mul(nr, dot(rv, nr))); f tl = len(tv), m = mu * fric[i] * (pen + 2e-5f); f k = tl > m ? m / tl : 1; x[i] = sub(x[i], mul(tv, k)); }
        else if (dist > cling[i] && dist < cling[i] + .09f) { f c2 = (dist - cling[i]) * clingk[i]; x[i] = sub(x[i], mul(nr, c2)); } }
      for (int i = 0; i < n; i++) { if (im[i] == 0) continue; V d = mul(sub(x[i], xp[i]), 1 / h); f l = len(d); if (l > 6) d = mul(d, 6 / l); vel[i] = d; if (!(l < 1e6f)) return fr + 1; }
    }
    if (out) memcpy(out + (size_t)(fr + 1) * n * 3, X, n * 12);
  }
  free(xp); free(cand); free(nc); free(bt); free(bv); free(bn); free(head); free(shead); free(snext); free(nxt); free(cel); free(pa); return 0;
}

/* ambient occlusion by depth maps from nd directions: for each query point/normal, fraction of cos-weighted sky visible. */
void ao(int nv, const f *VV, int nt, const int *T, int nq, const f *Q, const f *N, int nd, const f *D, int res, f bias, f *outp) {
  f *zb = malloc(res * res * sizeof(f)), *ws = calloc(nq, sizeof(f)); memset(outp, 0, nq * sizeof(f)); const V *v = (const V *)VV;
  V lo = v[0], hi = v[0]; for (int i = 0; i < nv; i++) { lo.x = fminf(lo.x, v[i].x); lo.y = fminf(lo.y, v[i].y); lo.z = fminf(lo.z, v[i].z); hi.x = fmaxf(hi.x, v[i].x); hi.y = fmaxf(hi.y, v[i].y); hi.z = fmaxf(hi.z, v[i].z); }
  V ce = mul(add(lo, hi), .5f); f R = len(sub(hi, lo)) * .5f + 1e-3f, sc = res / (2 * R); V *p = malloc(nv * sizeof(V));
  for (int d = 0; d < nd; d++) { V w = *(const V *)(D + 3 * d); V up = fabsf(w.y) < .9f ? v3(0, 1, 0) : v3(1, 0, 0); V a = cross(up, w); a = mul(a, 1 / len(a)); V b = cross(w, a);
    for (int i = 0; i < res * res; i++) zb[i] = -1e9f;
    for (int i = 0; i < nv; i++) { V q = sub(v[i], ce); p[i] = v3((dot(q, a) + R) * sc, (dot(q, b) + R) * sc, dot(q, w)); }
    for (int t = 0; t < nt; t++) { V A = p[T[3 * t]], B = p[T[3 * t + 1]], C = p[T[3 * t + 2]]; f ar = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y); if (fabsf(ar) < 1e-9f) continue;
      int x0 = fmaxf(0, ceilf(fminf(A.x, fminf(B.x, C.x)) - .5f)), x1 = fminf(res - 1, floorf(fmaxf(A.x, fmaxf(B.x, C.x)) - .5f)), y0 = fmaxf(0, ceilf(fminf(A.y, fminf(B.y, C.y)) - .5f)), y1 = fminf(res - 1, floorf(fmaxf(A.y, fmaxf(B.y, C.y)) - .5f));
      for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { f px = x + .5f, py = y + .5f; f u = ((B.x - px) * (C.y - py) - (C.x - px) * (B.y - py)) / ar, vv = ((C.x - px) * (A.y - py) - (A.x - px) * (C.y - py)) / ar, ww = 1 - u - vv;
        if (u < 0 || vv < 0 || ww < 0) continue; f z = u * A.z + vv * B.z + ww * C.z; if (z > zb[y * res + x]) zb[y * res + x] = z; } }
    for (int i = 0; i < nq; i++) { V nn = *(const V *)(N + 3 * i); f c = dot(nn, w); if (c <= .02f) continue; V q = sub(add(*(const V *)(Q + 3 * i), mul(nn, bias)), ce); f px = (dot(q, a) + R) * sc - .5f, py = (dot(q, b) + R) * sc - .5f, z = dot(q, w);
      int ix = floorf(px), iy = floorf(py); f fx = px - ix, fy = py - iy, vis = 0; for (int k = 0; k < 4; k++) { int xx = ix + (k & 1), yy = iy + (k >> 1); f wt = ((k & 1) ? fx : 1 - fx) * ((k >> 1) ? fy : 1 - fy); if (xx < 0 || yy < 0 || xx >= res || yy >= res || zb[yy * res + xx] < z + bias * .5f) vis += wt; }
      outp[i] += c * vis; ws[i] += c; } }
  for (int i = 0; i < nq; i++) outp[i] = ws[i] > 0 ? outp[i] / ws[i] : 1;
  free(zb); free(ws); free(p);
}

/* rasterise per-corner attributes into a texture; uv in [0,1], v down. mask receives triangle id + 1 */
void raster(int nt, const f *UV, const f *A, int na, int res, f *img, int *mask) {
  for (int t = 0; t < nt; t++) { const f *u = UV + 6 * t; f ax = u[0] * res, ay = u[1] * res, bx = u[2] * res, by = u[3] * res, cx = u[4] * res, cy = u[5] * res; f ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (fabsf(ar) < 1e-12f) continue;
    int x0 = fmaxf(0, floorf(fminf(ax, fminf(bx, cx)) - 1)), x1 = fminf(res - 1, ceilf(fmaxf(ax, fmaxf(bx, cx)) + 1)), y0 = fmaxf(0, floorf(fminf(ay, fminf(by, cy)) - 1)), y1 = fminf(res - 1, ceilf(fmaxf(ay, fmaxf(by, cy)) + 1));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { f px = x + .5f, py = y + .5f; f a = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / ar, b = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / ar, c = 1 - a - b; const f e = -1e-4f;
      if (a < e || b < e || c < e) continue; mask[y * res + x] = t + 1; for (int k = 0; k < na; k++) img[(y * res + x) * na + k] = a * A[(3 * t) * na + k] + b * A[(3 * t + 1) * na + k] + c * A[(3 * t + 2) * na + k]; } }
}
