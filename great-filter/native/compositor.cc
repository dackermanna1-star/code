// Linear-light float compositor.
//
// Every sub-frame is built up in F (RGBA float, gamma 2.0 linear), summed into A for
// motion blur, then graded once per output frame: bloom, chromatic split, vignette,
// highlight shoulder, grain, 8-bit.
#include <node_api.h>
#include <immintrin.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <random>
#include <vector>

static int W = 0, H = 0;
static float *F = nullptr, *A = nullptr;
static const int NT = 512;
static std::vector<float> noiseTile;

struct Level { int w, h; std::vector<float> p, q; };
static std::vector<Level> levels;

static float *alloc(size_t n) { return (float *)aligned_alloc(64, (n * 4 + 63) / 64 * 64); }

// ---------- argument helpers
static double num(napi_env e, napi_value v) { double d = 0; napi_get_value_double(e, v, &d); return d; }
#define ARGS(n) size_t argc = n; napi_value a[n]; napi_get_cb_info(env, info, &argc, a, nullptr, nullptr)
static napi_value undef(napi_env e) { napi_value v; napi_get_undefined(e, &v); return v; }
static uint8_t *bytes(napi_env e, napi_value v) { void *p; size_t n; napi_get_buffer_info(e, v, &p, &n); return (uint8_t *)p; }
static float *floats(napi_env e, napi_value v, size_t *n) {
  napi_typedarray_type t; void *p; napi_value ab; size_t off;
  napi_get_typedarray_info(e, v, &t, n, &p, &ab, &off); return (float *)p;
}

static napi_value Init(napi_env env, napi_callback_info info) {
  ARGS(2);
  W = (int)num(env, a[0]); H = (int)num(env, a[1]);
  F = alloc((size_t)W * H * 4); A = alloc((size_t)W * H * 4);
  memset(A, 0, (size_t)W * H * 16);
  std::mt19937 rng(7); std::normal_distribution<float> nd(0, 1);
  std::vector<float> raw(NT * NT); noiseTile.resize(NT * NT);
  for (auto &x : raw) x = nd(rng);
  // a touch of blur gives the grain a photographic size instead of single-pixel fizz
  for (int y = 0; y < NT; y++) for (int x = 0; x < NT; x++) {
    auto g = [&](int i, int j) { return raw[((y + j) & (NT - 1)) * NT + ((x + i) & (NT - 1))]; };
    noiseTile[y * NT + x] = 0.62f * g(0, 0) + 0.24f * (g(1, 0) + g(-1, 0) + g(0, 1) + g(0, -1)) + 0.1f * (g(1, 1) + g(-1, 1) + g(1, -1) + g(-1, -1));
  }
  levels.clear();
  int w = W / 4, h = H / 4;
  for (int i = 0; i < 5; i++) { levels.push_back({w, h, std::vector<float>(w * h * 3), std::vector<float>(w * h * 3)}); w = std::max(2, w / 2); h = std::max(2, h / 2); }
  return undef(env);
}

// clear(r0,g0,b0, r1,g1,b1, cx,cy, radius, curve): radial gradient, colour 0 in the middle
static napi_value Clear(napi_env env, napi_callback_info info) {
  ARGS(10);
  float c[10]; for (int i = 0; i < 10; i++) c[i] = (float)num(env, a[i]);
  float inv = 1.f / (c[8] * c[8]);
  bool flat = c[0] == c[3] && c[1] == c[4] && c[2] == c[5];
  static float lut[1025];
  for (int i = 0; i <= 1024; i++) { float d = std::sqrt(i / 1024.f); d = std::pow(d, c[9]); lut[i] = d * d * (3 - 2 * d); }
  for (int y = 0; y < H; y++) {
    float *p = F + (size_t)y * W * 4; float dy = y - c[7];
    for (int x = 0; x < W; x++) {
      float k = 0;
      if (!flat) { float dx = x - c[6]; float d = std::min(1.f, (dx * dx + dy * dy) * inv) * 1023.f; int i = (int)d; k = lut[i] + (lut[i + 1] - lut[i]) * (d - i); }
      p[x * 4] = c[0] + (c[3] - c[0]) * k; p[x * 4 + 1] = c[1] + (c[4] - c[1]) * k; p[x * 4 + 2] = c[2] + (c[5] - c[2]) * k; p[x * 4 + 3] = 0;
    }
  }
  return undef(env);
}

// over(premultiplied rgba8, opacity, gain)
static napi_value Over(napi_env env, napi_callback_info info) {
  ARGS(3);
  const uint8_t *s = bytes(env, a[0]);
  const __m512 op = _mm512_set1_ps((float)num(env, a[1])), gain = _mm512_set1_ps((float)num(env, a[2]));
  const __m512 k = _mm512_set1_ps(1 / 255.f), one = _mm512_set1_ps(1), eps = _mm512_set1_ps(1e-4f);
  size_t n = (size_t)W * H * 4;
  for (size_t i = 0; i + 64 <= n; i += 64) {
    __m512i raw = _mm512_loadu_si512(s + i);
    if (_mm512_test_epi32_mask(raw, raw) == 0) continue;
    for (int j = 0; j < 4; j++) {
      __m128i q = _mm_loadu_si128((const __m128i *)(s + i + j * 16));
      __m512 c = _mm512_mul_ps(_mm512_cvtepi32_ps(_mm512_cvtepu8_epi32(q)), k);
      __m512 al = _mm512_permute_ps(c, 0xFF);
      __m512 lin = _mm512_div_ps(_mm512_mul_ps(c, c), _mm512_max_ps(al, eps));
      __m512 d = _mm512_load_ps(F + i + j * 16);
      d = _mm512_mul_ps(d, _mm512_fnmadd_ps(al, op, one));
      d = _mm512_fmadd_ps(_mm512_mul_ps(lin, gain), op, d);
      _mm512_store_ps(F + i + j * 16, d);
    }
  }
  return undef(env);
}

// splat(Float32Array [x,y,r,soft,R,G,B,A]*, count, mode) mode 0 = add, 1 = over
static napi_value Splat(napi_env env, napi_callback_info info) {
  ARGS(3);
  size_t len; const float *d = floats(env, a[0], &len); int n = (int)num(env, a[1]); int mode = (int)num(env, a[2]);
  for (int i = 0; i < n; i++, d += 8) {
    float x = d[0], y = d[1], r = d[2], al = d[7];
    if (al <= 0.0005f || r <= 0) continue;
    if (d[3] < 0) { // negative softness marks a light source: gaussian falloff out to r
      int x0 = std::max(0, (int)(x - r)), x1 = std::min(W - 1, (int)(x + r) + 1), y0 = std::max(0, (int)(y - r)), y1 = std::min(H - 1, (int)(y + r) + 1);
      float ir = 1.f / (r * r);
      for (int yy = y0; yy <= y1; yy++) { float dy = yy - y; float *p = F + ((size_t)yy * W + x0) * 4;
        for (int xx = x0; xx <= x1; xx++, p += 4) { float dx = xx - x, q = 1.f - (dx * dx + dy * dy) * ir; if (q <= 0) continue; float dd = 1.f - q; q *= q; q *= q; float c = al * q / (1.f + 22.f * dd); p[0] += d[4] * c; p[1] += d[5] * c; p[2] += d[6] * c; } }
      continue;
    }
    float soft = std::max(1.f, d[3]);
    if (r < 0.7f) { al *= (r * r) / 0.49f; r = 0.7f; }
    float R = r + soft * 0.5f, in = r - soft * 0.5f, is = 1.f / soft;
    int x0 = std::max(0, (int)std::floor(x - R)), x1 = std::min(W - 1, (int)std::ceil(x + R));
    int y0 = std::max(0, (int)std::floor(y - R)), y1 = std::min(H - 1, (int)std::ceil(y + R));
    if (x0 > x1 || y0 > y1) continue;
    float R2 = R * R;
    for (int yy = y0; yy <= y1; yy++) {
      float dy = yy - y; float *p = F + ((size_t)yy * W + x0) * 4;
      for (int xx = x0; xx <= x1; xx++, p += 4) {
        float dx = xx - x, q = dx * dx + dy * dy; if (q >= R2) continue;
        float c = 1.f - (std::sqrt(q) - in) * is; c = c > 1 ? 1 : c < 0 ? 0 : c;
        if (soft > 2.f) c = c * c * (3 - 2 * c);
        c *= al;
        if (mode == 0) { p[0] += d[4] * c; p[1] += d[5] * c; p[2] += d[6] * c; }
        else { float m = 1 - c; p[0] = p[0] * m + d[4] * c; p[1] = p[1] * m + d[5] * c; p[2] = p[2] * m + d[6] * c; }
      }
    }
  }
  return undef(env);
}

static napi_value Accum(napi_env env, napi_callback_info info) {
  ARGS(2);
  __m512 w = _mm512_set1_ps((float)num(env, a[0])); bool first = num(env, a[1]) != 0; size_t n = (size_t)W * H * 4;
  if (first) for (size_t i = 0; i < n; i += 16) _mm512_store_ps(A + i, _mm512_mul_ps(_mm512_load_ps(F + i), w));
  else for (size_t i = 0; i < n; i += 16) _mm512_store_ps(A + i, _mm512_fmadd_ps(_mm512_load_ps(F + i), w, _mm512_load_ps(A + i)));
  return undef(env);
}

static void blur(Level &L, int rad) {
  static std::vector<float> k; k.assign(rad * 2 + 1, 0); float s = rad / 2.2f, sum = 0;
  for (int i = -rad; i <= rad; i++) sum += k[i + rad] = std::exp(-i * i / (2 * s * s));
  for (auto &x : k) x /= sum;
  int w = L.w, h = L.h;
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
    float r = 0, g = 0, b = 0;
    for (int i = -rad; i <= rad; i++) { int q = std::min(w - 1, std::max(0, x + i)); const float *p = &L.p[(y * w + q) * 3]; float m = k[i + rad]; r += p[0] * m; g += p[1] * m; b += p[2] * m; }
    float *o = &L.q[(y * w + x) * 3]; o[0] = r; o[1] = g; o[2] = b;
  }
  std::fill(L.p.begin(), L.p.end(), 0.f);
  for (int y = 0; y < h; y++) { float *o = &L.p[y * w * 3];
    for (int i = -rad; i <= rad; i++) { int q = std::min(h - 1, std::max(0, y + i)); const float *p = &L.q[q * w * 3]; float m = k[i + rad]; for (int x = 0; x < w * 3; x++) o[x] += p[x] * m; } }
}

// finish(out rgb24, bloom, threshold, split, vignette, grain, exposure, seed, fade)
static napi_value Finish(napi_env env, napi_callback_info info) {
  ARGS(9);
  uint8_t *out = bytes(env, a[0]);
  float bloom = num(env, a[1]), th = num(env, a[2]), split = num(env, a[3]), vig = num(env, a[4]), grain = num(env, a[5]), expo = num(env, a[6]); uint32_t seed = (uint32_t)num(env, a[7]); float fade = num(env, a[8]);
  expo *= fade;
  if (bloom > 0) {
    Level &L = levels[0];
    for (int y = 0; y < L.h; y++) for (int x = 0; x < L.w; x++) {
      float r = 0, g = 0, b = 0;
      for (int j = 0; j < 4; j++) { const float *p = A + ((size_t)(y * 4 + j) * W + x * 4) * 4; for (int i = 0; i < 4; i++) { r += p[i * 4]; g += p[i * 4 + 1]; b += p[i * 4 + 2]; } }
      r /= 16; g /= 16; b /= 16; float m = std::max(r, std::max(g, b)); float k = m > 1e-5f ? std::max(0.f, m - th) / m : 0; k = std::min(k, 6.f / std::max(m, 1e-3f));
      float *o = &L.p[(y * L.w + x) * 3]; o[0] = r * k; o[1] = g * k; o[2] = b * k;
    }
    for (size_t l = 1; l < levels.size(); l++) { Level &S = levels[l - 1], &D = levels[l];
      for (int y = 0; y < D.h; y++) for (int x = 0; x < D.w; x++) for (int c = 0; c < 3; c++) { int sx = std::min(x * 2, S.w - 2), sy = std::min(y * 2, S.h - 2); D.p[(y * D.w + x) * 3 + c] = 0.25f * (S.p[(sy * S.w + sx) * 3 + c] + S.p[(sy * S.w + sx + 1) * 3 + c] + S.p[((sy + 1) * S.w + sx) * 3 + c] + S.p[((sy + 1) * S.w + sx + 1) * 3 + c]); } }
    for (auto &l : levels) blur(l, 6);
    for (int l = (int)levels.size() - 2; l >= 0; l--) { Level &D = levels[l], &S = levels[l + 1];
      for (int y = 0; y < D.h; y++) { float fy = std::max(0.f, (y + 0.5f) * S.h / D.h - 0.5f); int y0 = std::min((int)fy, S.h - 1), y1 = std::min(y0 + 1, S.h - 1); float ty = fy - y0;
        for (int x = 0; x < D.w; x++) { float fx = std::max(0.f, (x + 0.5f) * S.w / D.w - 0.5f); int x0 = std::min((int)fx, S.w - 1), x1 = std::min(x0 + 1, S.w - 1); float tx = fx - x0;
          for (int c = 0; c < 3; c++) { float u = S.p[(y0 * S.w + x0) * 3 + c] * (1 - tx) + S.p[(y0 * S.w + x1) * 3 + c] * tx, v = S.p[(y1 * S.w + x0) * 3 + c] * (1 - tx) + S.p[(y1 * S.w + x1) * 3 + c] * tx; D.p[(y * D.w + x) * 3 + c] += 0.85f * (u * (1 - ty) + v * ty); } } } }
  }
  Level &L = levels[0]; float ibl = bloom / 3.2f;
  std::mt19937 rng(seed * 7919u + 13); int ox = rng() & (NT - 1), oy = rng() & (NT - 1);
  float cx = W * 0.5f, cy = H * 0.5f, ir2 = 1.f / (cx * cx + cy * cy);
  std::vector<float> row(W * 3);
  for (int y = 0; y < H; y++) {
    float dy = y - cy; const float *src = A + (size_t)y * W * 4; const float *nz = &noiseTile[((y + oy) & (NT - 1)) * NT];
    float fy = std::max(0.f, (y + 0.5f) * 0.25f - 0.5f); int y0 = std::min((int)fy, L.h - 1), y1 = std::min(y0 + 1, L.h - 1); float ty = fy - y0;
    for (int x = 0; x < W; x++) {
      float dx = x - cx, r2 = (dx * dx + dy * dy) * ir2; float c[3] = {src[x * 4], src[x * 4 + 1], src[x * 4 + 2]};
      if (split > 0) { float k = split * r2;
        auto smp = [&](float s, int ch) { float sx = std::min(W - 1.001f, std::max(0.f, cx + dx * s)), sy = std::min(H - 1.001f, std::max(0.f, cy + dy * s)); int ix = sx, iy = sy; float ax = sx - ix, ay = sy - iy; const float *p = A + ((size_t)iy * W + ix) * 4 + ch; return (p[0] * (1 - ax) + p[4] * ax) * (1 - ay) + (p[W * 4] * (1 - ax) + p[W * 4 + 4] * ax) * ay; };
        c[0] = smp(1 - k, 0); c[2] = smp(1 + k, 2); }
      if (bloom > 0) { float fx = std::max(0.f, (x + 0.5f) * 0.25f - 0.5f); int x0 = std::min((int)fx, L.w - 1), x1 = std::min(x0 + 1, L.w - 1); float tx = fx - x0;
        for (int k = 0; k < 3; k++) { float u = L.p[(y0 * L.w + x0) * 3 + k] * (1 - tx) + L.p[(y0 * L.w + x1) * 3 + k] * tx, v = L.p[(y1 * L.w + x0) * 3 + k] * (1 - tx) + L.p[(y1 * L.w + x1) * 3 + k] * tx; c[k] += ibl * (u * (1 - ty) + v * ty); } }
      float m = expo * (1 - vig * r2 * (0.55f + 0.45f * r2));
      // overbright light bleeds between channels so hot cores go white, not neon
      float mx = std::max(c[0], std::max(c[1], c[2])) * m, ov = std::max(0.f, mx - 1.f) * 0.16f;
      float g = nz[(x + ox) & (NT - 1)];
      for (int k = 0; k < 3; k++) {
        float v = c[k] * m + ov; v = v > 0.86f ? 0.86f + 0.14f * (1 - std::exp(-(v - 0.86f) / 0.2f)) : v;
        v = std::sqrt(std::max(0.f, v)); v += g * grain * (0.45f + 1.1f * v * (1.15f - v));
        row[x * 3 + k] = v;
      }
    }
    uint8_t *o = out + (size_t)y * W * 3;
    for (int i = 0; i < W * 3; i++) { float v = row[i] * 255.f + 0.5f; o[i] = v < 0 ? 0 : v > 255 ? 255 : (uint8_t)v; }
  }
  return undef(env);
}

static napi_value Module(napi_env env, napi_value exports) {
  auto def = [&](const char *n, napi_callback f) { napi_value v; napi_create_function(env, n, NAPI_AUTO_LENGTH, f, nullptr, &v); napi_set_named_property(env, exports, n, v); };
  def("init", Init); def("clear", Clear); def("over", Over); def("splat", Splat); def("accum", Accum); def("finish", Finish);
  return exports;
}
NAPI_MODULE(compositor, Module)
