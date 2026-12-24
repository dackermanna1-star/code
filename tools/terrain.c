/* Terrain synthesis: composed macro relief -> droplet hydraulic erosion -> thermal relaxation -> cliffs.
 * gcc -O3 -march=native -ffast-math -o terrain terrain.c -lm -lpthread ; ./terrain <out_dir>
 * Writes float32 rasters: near (2048^2 @ 2 m), mid (1024^2 @ 32 m), far (1024^2 @ 256 m) and flow maps.
 * World frame: +x east, -z north (the way the player faces at the start), metres.               */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
#define F float
static inline F clampf(F x, F a, F b) { return x < a ? a : x > b ? b : x; }
static inline F mixf(F a, F b, F t) { return a + (b - a) * t; }
static inline F sstep(F a, F b, F x) { F t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static unsigned hash2(int x, int y, int s) {
  unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)s * 2246822519u;
  h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2654435769u; return h ^ (h >> 15);
}
static F grad(int ix, int iy, int s, F dx, F dy) {
  F a = hash2(ix, iy, s) * (6.2831853f / 4294967296.0f); return cosf(a) * dx + sinf(a) * dy;
}
static F noise(F x, F y, int s) { /* gradient noise ~[-1,1] */
  int ix = floorf(x), iy = floorf(y); F fx = x - ix, fy = y - iy;
  F u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return 1.5f * mixf(mixf(grad(ix, iy, s, fx, fy), grad(ix + 1, iy, s, fx - 1, fy), u),
                     mixf(grad(ix, iy + 1, s, fx, fy - 1), grad(ix + 1, iy + 1, s, fx - 1, fy - 1), u), v);
}
static F CELL = 2; /* octaves finer than the raster are skipped, so coarse maps do not alias */
static F fbmL(F x, F y, F L, int o, int s) {
  F a = .5f, r = 0; x /= L; y /= L;
  for (int i = 0; i < o; i++) { F k = sstep(1.8f, 4.f, L / CELL); if (k <= 0) break; r += a * k * noise(x, y, s + i); a *= .5f; L *= .5f; F t = x * 1.6f - y * 1.2f; y = x * 1.2f + y * 1.6f; x = t; } return r;
}
static F fbm(F x, F y, int o, int s) {
  F a = .5f, r = 0; for (int i = 0; i < o; i++) { r += a * noise(x, y, s + i); a *= .5f; F t = x * 1.6f - y * 1.2f; y = x * 1.2f + y * 1.6f; x = t; } return r;
}
static F ridged(F x, F y, int o, int s) {
  F a = .5f, r = 0, w = 1; for (int i = 0; i < o; i++) { F n = 1 - fabsf(noise(x, y, s + i)); n *= n * w; w = clampf(n * 1.6f, 0, 1); r += a * n; a *= .5f;
    F t = x * 1.6f - y * 1.2f; y = x * 1.2f + y * 1.6f; x = t; } return r;
}
static F ridgedL(F x, F y, F L, int o, int s) {
  F a = .5f, r = 0, w = 1; x /= L; y /= L; for (int i = 0; i < o; i++) { F k = sstep(1.8f, 4.f, L / CELL); L *= .5f; if (k <= 0) break; a *= k; F n = 1 - fabsf(noise(x, y, s + i)); n *= n * w; w = clampf(n * 1.6f, 0, 1); r += a * n; a *= .5f;
    F t = x * 1.6f - y * 1.2f; y = x * 1.2f + y * 1.6f; x = t; } return r;
}
/* distance to a polyline, returning interpolated crest height and width */
typedef struct { F x, z, h, w; } P;
static F crest(const P *p, int n, F x, F z, F sharp) {
  F best = 0;
  for (int i = 0; i + 1 < n; i++) {
    F ax = p[i].x, az = p[i].z, bx = p[i + 1].x - ax, bz = p[i + 1].z - az;
    F t = clampf(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    F dx = x - ax - bx * t, dz = z - az - bz * t, d = sqrtf(dx * dx + dz * dz);
    F h = mixf(p[i].h, p[i + 1].h, t), w = mixf(p[i].w, p[i + 1].w, t);
    F q = d / w; F v = h * powf(1 / (1 + q * q), sharp);
    /* smooth max */
    F k = 26; F m = fmaxf(best, v), e = fmaxf(k - fabsf(best - v), 0) / k; best = m + e * e * k * .25f;
  }
  return best;
}
static const P MAIN[] = {{1500, -500, 250, 420}, {980, -760, 335, 360}, {720, -900, 402, 300}, {470, -1060, 330, 290}, {150, -1330, 232, 300}, {-260, -1700, 172, 330}, {-700, -2150, 150, 380}, {-1300, -2650, 175, 420}, {-1900, -3300, 230, 520}};
static const P SPUR1[] = {{760, -880, 330, 220}, {520, -560, 150, 210}, {330, -380, 60, 200}};
static const P SPUR2[] = {{980, -760, 300, 240}, {1080, -330, 170, 240}, {900, 120, 105, 280}, {600, 520, 85, 330}};
static const P BACK[] = {{-2000, 1700, 160, 500}, {-900, 1500, 120, 460}, {200, 1300, 140, 420}, {1300, 1500, 240, 600}};

static F macro(F x, F z) {
  /* domain warp keeps the ridges from looking ruled */
  F wx = x + 90 * fbmL(x, z, 520, 4, 11), wz = z + 90 * fbmL(x, z, 520, 4, 47);
  F r = sqrtf(x * x + z * z);
  F local = 1 - sstep(3500, 7500, r);
  F h = 0;
  /* hillside meadow tilting up to the right, valley falling away to the left */
  F tilt = x * .062f - z * .020f; tilt = tilt / (1 + fabsf(tilt) / 130);
  F valley = -78 * sstep(-120, -1500, x + z * .25f);
  h += (tilt + valley) * local;
  F c1 = crest(MAIN, 9, wx, wz, 1.25f), c2 = .95f * crest(SPUR1, 3, wx, wz, 1.3f), c3 = .95f * crest(SPUR2, 4, wx, wz, 1.3f), c4 = crest(BACK, 4, wx, wz, 1.3f) * .8f;
  h += powf(powf(c1, 4) + powf(c2, 4) + powf(c3, 4) + powf(c4, 4), .25f) * local;
  /* regional relief: rolling hills that become real ranges with distance */
  F far = sstep(1800, 9000, r);
  F q = 6200;
  F rg = ridgedL(wx + 23000, wz - 8000, q, 8, 101);
  F low = fbm(x / 15000, z / 15000, 4, 71);
  F range = clampf(.55f + low * 1.5f, .1f, 1.5f);
  h += far * (rg * 760 * range - 230 + low * 160);
  /* the corridor towards the impact site stays lower so the horizon there is open */
  F az = atan2f(x, -z) * 57.29578f; F corr = expf(-powf((az + 21) / 17, 2)) * sstep(3000, 9000, r) * (1 - .55f * sstep(26000, 42000, r));
  h = mixf(h, h * .34f - 45, corr * .82f);
  /* higher ranges far out */
  h += sstep(24000, 60000, r) * ridgedL(x + 189000, z + 42000, 21000, 9, 211) * 1700 * clampf(.35f + low * 1.4f, 0.02f, 1.2f);
  /* small scale */
  F rough = sstep(60, 260, h) + far * .6f;
  h += fbmL(x, z, 340, 6, 281) * (6 + 60 * rough) + fbmL(x, z, 170, 6, 301) * (5 + 26 * rough) + fbmL(x, z, 60, 4, 341) * (1.1f + 5 * rough);
  return h;
}
/* the player's meadow: smooth it so it is pleasant to walk on */
static F meadow(F x, F z) {
  F n = fbm(x / 140, z / 140, 4, 501) * .55f;
  F a = (x - 60) * .94f + (z + 70) * .34f, b = -(x - 60) * .34f + (z + 70) * .94f;
  F d1 = sqrtf(a * a / (300.f * 300) + b * b / (125.f * 125)) + n;
  F a2 = x + 1010, b2 = z + 760; F d2 = sqrtf(a2 * a2 / (430.f * 430) + b2 * b2 / (250.f * 250)) + n;
  F a3 = x + 780, b3 = z - 420; F d3 = sqrtf(a3 * a3 / (210.f * 210) + b3 * b3 / (160.f * 160)) + n;
  F a4 = x - 420, b4 = z - 640; F d4 = sqrtf(a4 * a4 / (190.f * 190) + b4 * b4 / (120.f * 120)) + n;
  F d = fminf(fminf(d1, d2), fminf(d3, d4));
  return 1 - sstep(.86f, 1.12f, d);
}

typedef struct { F *h, *flow, *hard; int n; F cell; int drops, seed, life; F strength; } Job;
static void erode(Job *j) {
  int n = j->n; F *h = j->h; unsigned st = j->seed * 7919u + 13;
#define RND() ((st = st * 1664525u + 1013904223u, (st >> 8) / 16777216.0f))
  const int R = 3; F bw[49], bs = 0; int bi = 0;
  for (int y = -R; y <= R; y++) for (int x = -R; x <= R; x++) { F w = fmaxf(0, R - sqrtf(x * x + y * y)); bw[bi++] = w; bs += w; }
  for (int i = 0; i < 49; i++) bw[i] /= bs;
  for (int d = 0; d < j->drops; d++) {
    F px = 4 + RND() * (n - 9), py = 4 + RND() * (n - 9), dx = 0, dy = 0, v = 1, w = 1, sed = 0;
    for (int l = 0; l < j->life; l++) {
      int ix = px, iy = py; F u = px - ix, t = py - iy; int k = iy * n + ix;
      F a = h[k], b = h[k + 1], c = h[k + n], e = h[k + n + 1];
      F gx = (b - a) * (1 - t) + (e - c) * t, gy = (c - a) * (1 - u) + (e - b) * u;
      F ho = a * (1 - u) * (1 - t) + b * u * (1 - t) + c * (1 - u) * t + e * u * t;
      gx /= j->cell; gy /= j->cell;
      dx = dx * .08f - gx * .92f; dy = dy * .08f - gy * .92f; F len = sqrtf(dx * dx + dy * dy);
      if (len < 1e-5f) { F an = RND() * 6.283f; dx = cosf(an); dy = sinf(an); } else { dx /= len; dy /= len; }
      F nx = px + dx, ny = py + dy; if (nx < 4 || ny < 4 || nx > n - 5 || ny > n - 5) break;
      int jx = nx, jy = ny; F uu = nx - jx, tt = ny - jy; int kk = jy * n + jx;
      F hn = h[kk] * (1 - uu) * (1 - tt) + h[kk + 1] * uu * (1 - tt) + h[kk + n] * (1 - uu) * tt + h[kk + n + 1] * uu * tt;
      F dh = hn - ho, slope = -dh / j->cell;
      j->flow[k] += w;
      F cap = fmaxf(slope, .004f) * v * w * 6.f * j->cell * j->strength;
      if (sed > cap || dh > 0) {
        F dep = dh > 0 ? fminf(fminf(dh, sed), j->cell * .05f) : (sed - cap) * .28f; sed -= dep;
        h[k] += dep * (1 - u) * (1 - t); h[k + 1] += dep * u * (1 - t); h[k + n] += dep * (1 - u) * t; h[k + n + 1] += dep * u * t;
      } else {
        F er = fminf(fminf((cap - sed) * .30f, -dh * .5f), j->cell * .012f); int q = 0;
        for (int y = -R; y <= R; y++) for (int x = -R; x <= R; x++, q++) { F z = er * bw[q] * j->hard[(iy + y) * n + ix + x]; h[(iy + y) * n + ix + x] -= z; sed += z; }
      }
      v = sqrtf(fmaxf(0, v * v + slope * 4.f)); v = fminf(v, 5); w *= .985f; px = nx; py = ny;
    }
  }
}
static void *worker(void *a) { erode((Job *)a); return 0; }
static void thermal(F *h, int n, F cell, F *talus, int it) {
  F *d = malloc(sizeof(F) * n * n);
  for (int k = 0; k < it; k++) { memset(d, 0, sizeof(F) * n * n);
    for (int y = 1; y < n - 1; y++) for (int x = 1; x < n - 1; x++) { int i = y * n + x; int o[4] = {-1, 1, -n, n};
      for (int q = 0; q < 4; q++) { F df = h[i] - h[i + o[q]], lim = talus[i] * cell; if (df > lim) { F m = (df - lim) * .2f; d[i] -= m; d[i + o[q]] += m; } } }
    for (int i = 0; i < n * n; i++) h[i] += d[i]; } free(d);
}
static void dump(const char *dir, const char *nm, F *a, int n) { char p[512]; snprintf(p, 512, "%s/%s.f32", dir, nm); FILE *f = fopen(p, "wb"); fwrite(a, 4, n * n, f); fclose(f); }

static void build(const char *dir, const char *nm, int n, F cell, int drops, F strength, int cliffs) {
  CELL = cell;
  F *h = malloc(4 * n * n), *fl = calloc(n * n, 4), *hard = malloc(4 * n * n), *tal = malloc(4 * n * n), *cl = calloc(n * n, 4), *md = calloc(n * n, 4);
  F half = n * cell / 2;
#pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { F wx = (x + .5f) * cell - half, wz = (y + .5f) * cell - half; int i = y * n + x;
    h[i] = macro(wx, wz); F m = cliffs ? meadow(wx, wz) : 0; md[i] = m;
    hard[i] = (1 - .93f * m) * clampf(.75f + fbm(wx / (cell * 60), wz / (cell * 60), 3, 700) * 1.2f, .15f, 1.2f); tal[i] = .85f + .5f * fbm(wx / (cell * 90), wz / (cell * 90), 3, 720); }
  if (cliffs) { /* flatten meadows a little */
    F *t = malloc(4 * n * n);
    for (int it = 0; it < 60; it++) { memcpy(t, h, 4 * n * n);
#pragma omp parallel for
      for (int y = 1; y < n - 1; y++) for (int x = 1; x < n - 1; x++) { int i = y * n + x; F a = (t[i - 1] + t[i + 1] + t[i - n] + t[i + n]) * .25f; h[i] = mixf(t[i], a, md[i]); } }
    free(t); }
  Job j[4]; pthread_t th[4];
  for (int pass = 0; pass < 5; pass++) {
    for (int i = 0; i < 4; i++) { j[i] = (Job){h, fl, hard, n, cell, drops / 20, 97 * pass + i + 1, 110, strength}; pthread_create(&th[i], 0, worker, &j[i]); }
    for (int i = 0; i < 4; i++) pthread_join(th[i], 0);
    thermal(h, n, cell, tal, 6);
  }
  if (cliffs) { /* resistant strata break out as cliffs on the upper slopes */
#pragma omp parallel for schedule(dynamic, 8)
    for (int y = 2; y < n - 2; y++) for (int x = 2; x < n - 2; x++) { int i = y * n + x; F wx = (x + .5f) * cell - half, wz = (y + .5f) * cell - half;
      F e = h[i];
      F sel = fbm(wx / 260 + 5, wz / 260, 5, 800) + .13f * sstep(170, 380, e); F m = sstep(.17f, .27f, sel) * sstep(60, 140, e) * (1 - fmaxf(0, md[i]));
      F S = 62, q = (e + 34 * fbm(wx / 130, wz / 130, 4, 820) + 60 * noise(wx / 300, wz / 300, 821)) / S, fr = q - floorf(q);
      F brk = sstep(-.12f, .16f, fbm(wx / 75, wz / 75, 4, 840)); m *= brk;
      F st = sstep(.34f, .58f, fr); F d = (st - fr) * S * .62f; cl[i] = m * d; F rk = m * sstep(.26f, .40f, fr) * (1 - sstep(.54f, .70f, fr)); if (md[i] <= 0) md[i] = -rk; }
    for (int i = 0; i < n * n; i++) h[i] += cl[i];
#pragma omp parallel for
    for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { int i = y * n + x; F wx = (x + .5f) * cell - half, wz = (y + .5f) * cell - half; F rk = md[i] < 0 ? -md[i] : 0;
      h[i] += rk * (ridged(wx / 13, wz / 13, 4, 860) - .45f) * 7; }
  }
  dump(dir, nm, h, n); char b[64]; snprintf(b, 64, "%s_flow", nm); dump(dir, b, fl, n); snprintf(b, 64, "%s_mask", nm); dump(dir, b, md, n);
  F lo = 1e9, hi = -1e9; for (int i = 0; i < n * n; i++) { lo = fminf(lo, h[i]); hi = fmaxf(hi, h[i]); } printf("%s %d @%gm  h=[%.1f, %.1f]  start=%.1f\n", nm, n, cell, lo, hi, h[(n / 2) * n + n / 2]);
}
int main(int c, char **v) {
  build(v[1], "near", 2048, 2, 1600000, .55f, 1);
  build(v[1], "mid", 1024, 32, 900000, .30f, 0);
  build(v[1], "far", 1024, 256, 700000, .10f, 0);
  return 0;
}
