package dev.upheaval.core.shape;

import java.util.ArrayList;
import java.util.List;

/**
 * A convex polyhedron that starts as the unit box and is whittled down by half-space cuts, the way real rock breaks
 * along planes. Only used while building the shape library at start-up.
 */
final class ConvexCutter {
    private static final float EPS = 1e-4f;

    private record Face(List<float[]> points, float nx, float ny, float nz, boolean top) {
    }

    private List<Face> faces = new ArrayList<>();

    ConvexCutter() {
        float[][] n = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
        for (float[] a : n) {
            // Two tangents with t x b = n give counter-clockwise corners.
            float[] t = Math.abs(a[1]) > 0.5f ? new float[] {0, 0, a[1]} : new float[] {0, 1, 0};
            float[] b = cross(a, t);
            List<float[]> pts = new ArrayList<>(4);
            for (int k = 0; k < 4; k++) {
                float s = k == 0 || k == 3 ? -1 : 1;
                float r = k < 2 ? -1 : 1;
                pts.add(new float[] {a[0] + t[0] * s + b[0] * r, a[1] + t[1] * s + b[1] * r, a[2] + t[2] * s + b[2] * r});
            }
            this.faces.add(new Face(orient(pts, a), a[0], a[1], a[2], a[1] > 0.5f));
        }
    }

    /** Keeps the part of the solid where {@code n·p <= d}. The normal does not need to be unit length. */
    void cut(float nx, float ny, float nz, float d) {
        float len = (float) Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx /= len;
        ny /= len;
        nz /= len;
        d /= len;
        List<Face> out = new ArrayList<>(this.faces.size() + 1);
        List<float[]> rim = new ArrayList<>();
        boolean clipped = false;
        for (Face f : this.faces) {
            List<float[]> kept = new ArrayList<>(f.points.size() + 1);
            int n = f.points.size();
            for (int i = 0; i < n; i++) {
                float[] a = f.points.get(i);
                float[] b = f.points.get((i + 1) % n);
                float da = nx * a[0] + ny * a[1] + nz * a[2] - d;
                float db = nx * b[0] + ny * b[1] + nz * b[2] - d;
                if (da <= EPS) {
                    kept.add(a);
                } else {
                    clipped = true;
                }
                if (da > EPS && db < -EPS || da < -EPS && db > EPS) {
                    float t = da / (da - db);
                    float[] c = {a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t};
                    kept.add(c);
                    rim.add(c);
                }
            }
            if (kept.size() >= 3) {
                out.add(new Face(kept, f.nx, f.ny, f.nz, f.top));
            }
        }
        if (!clipped || rim.size() < 3) {
            return;
        }
        List<float[]> cap = dedupe(rim);
        if (cap.size() >= 3) {
            out.add(new Face(sortAround(cap, nx, ny, nz), nx, ny, nz, false));
        }
        this.faces = out;
    }

    /** Rescales so the solid touches all six sides of the unit box again; contact hulls rely on that. */
    void normalise() {
        float[] lo = {9, 9, 9};
        float[] hi = {-9, -9, -9};
        for (Face f : this.faces) {
            for (float[] p : f.points) {
                for (int a = 0; a < 3; a++) {
                    lo[a] = Math.min(lo[a], p[a]);
                    hi[a] = Math.max(hi[a], p[a]);
                }
            }
        }
        List<Face> out = new ArrayList<>(this.faces.size());
        for (Face f : this.faces) {
            List<float[]> pts = new ArrayList<>(f.points.size());
            for (float[] p : f.points) {
                float[] q = new float[3];
                for (int a = 0; a < 3; a++) {
                    float size = Math.max(hi[a] - lo[a], EPS);
                    q[a] = (p[a] - lo[a]) / size * 2f - 1f;
                }
                pts.add(q);
            }
            float sx = hi[0] - lo[0];
            float sy = hi[1] - lo[1];
            float sz = hi[2] - lo[2];
            float ax = f.nx * sx;
            float ay = f.ny * sy;
            float az = f.nz * sz;
            float l = (float) Math.sqrt(ax * ax + ay * ay + az * az);
            out.add(new Face(pts, ax / l, ay / l, az / l, f.top));
        }
        this.faces = out;
    }

    FragmentShape bake() {
        int quads = 0;
        for (Face f : this.faces) {
            quads += (f.points.size() - 1) / 2;
        }
        float[] pos = new float[quads * 12];
        float[] nrm = new float[quads * 3];
        float[] uv = new float[quads * 8];
        boolean[] top = new boolean[quads];
        int q = 0;
        for (Face f : this.faces) {
            int n = f.points.size();
            for (int i = 1; i + 1 < n; i += 2) {
                float[][] c = {f.points.get(0), f.points.get(i), f.points.get(i + 1), f.points.get(Math.min(i + 2, n - 1))};
                for (int k = 0; k < 4; k++) {
                    System.arraycopy(c[k], 0, pos, q * 12 + k * 3, 3);
                    float u;
                    float v;
                    if (Math.abs(f.ny) >= Math.abs(f.nx) && Math.abs(f.ny) >= Math.abs(f.nz)) {
                        u = c[k][0];
                        v = c[k][2];
                    } else if (Math.abs(f.nx) >= Math.abs(f.nz)) {
                        u = c[k][2];
                        v = -c[k][1];
                    } else {
                        u = c[k][0];
                        v = -c[k][1];
                    }
                    uv[q * 8 + k * 2] = u;
                    uv[q * 8 + k * 2 + 1] = v;
                }
                nrm[q * 3] = f.nx;
                nrm[q * 3 + 1] = f.ny;
                nrm[q * 3 + 2] = f.nz;
                top[q] = f.top;
                q++;
            }
        }
        return new FragmentShape(quads, pos, nrm, uv, top);
    }

    private static List<float[]> dedupe(List<float[]> pts) {
        List<float[]> out = new ArrayList<>(pts.size());
        for (float[] p : pts) {
            boolean seen = false;
            for (float[] q : out) {
                if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-3f) {
                    seen = true;
                    break;
                }
            }
            if (!seen) {
                out.add(p);
            }
        }
        return out;
    }

    private static List<float[]> sortAround(List<float[]> pts, float nx, float ny, float nz) {
        float[] c = new float[3];
        for (float[] p : pts) {
            for (int a = 0; a < 3; a++) {
                c[a] += p[a] / pts.size();
            }
        }
        float[] n = {nx, ny, nz};
        float[] t = Math.abs(ny) < 0.9f ? cross(new float[] {0, 1, 0}, n) : cross(new float[] {1, 0, 0}, n);
        float[] b = cross(n, t);
        List<float[]> out = new ArrayList<>(pts);
        out.sort(java.util.Comparator.comparingDouble(p -> Math.atan2(
            (p[0] - c[0]) * b[0] + (p[1] - c[1]) * b[1] + (p[2] - c[2]) * b[2],
            (p[0] - c[0]) * t[0] + (p[1] - c[1]) * t[1] + (p[2] - c[2]) * t[2])));
        return orient(out, n);
    }

    private static List<float[]> orient(List<float[]> pts, float[] n) {
        float[] a = pts.get(0);
        float[] b = pts.get(1);
        float[] c = pts.get(2);
        float[] g = cross(new float[] {b[0] - a[0], b[1] - a[1], b[2] - a[2]}, new float[] {c[0] - a[0], c[1] - a[1], c[2] - a[2]});
        if (g[0] * n[0] + g[1] * n[1] + g[2] * n[2] < 0) {
            java.util.Collections.reverse(pts);
        }
        return pts;
    }

    private static float[] cross(float[] a, float[] b) {
        return new float[] {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
    }
}
