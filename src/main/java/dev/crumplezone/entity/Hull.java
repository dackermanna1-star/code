package dev.crumplezone.entity;

import java.util.ArrayList;
import java.util.List;

import dev.crumplezone.car.CarModel;
import dev.crumplezone.net.CarFrame;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** Car as other entities bump into it: slim upright boxes that follow the bodywork, dents and all. */
public final class Hull {
	private static final double CELL = 0.25;

	public final List<AABB> boxes = new ArrayList<>();
	public final AABB bounds;

	public Hull(CarModel model, CarFrame f) {
		int[] t = model.structure.triangles;
		double minX = Double.MAX_VALUE;
		double minZ = Double.MAX_VALUE;
		double maxX = -Double.MAX_VALUE;
		double maxZ = -Double.MAX_VALUE;

		for (int i : t) {
			if (Math.abs(f.px[i]) < 6 && Math.abs(f.pz[i]) < 6 && Math.abs(f.py[i]) < 6) {
				minX = Math.min(minX, f.px[i]);
				maxX = Math.max(maxX, f.px[i]);
				minZ = Math.min(minZ, f.pz[i]);
				maxZ = Math.max(maxZ, f.pz[i]);
			}
		}

		if (minX > maxX) {
			this.bounds = new AABB(f.x, f.y, f.z, f.x, f.y, f.z);
			return;
		}

		double ox = Math.floor((f.x + minX) / CELL) * CELL;
		double oz = Math.floor((f.z + minZ) / CELL) * CELL;
		int w = (int) ((f.x + maxX - ox) / CELL) + 1;
		int d = (int) ((f.z + maxZ - oz) / CELL) + 1;
		float[] lo = new float[w * d];
		float[] hi = new float[w * d];
		java.util.Arrays.fill(lo, Float.MAX_VALUE);
		java.util.Arrays.fill(hi, -Float.MAX_VALUE);

		for (int k = 0; k < t.length; k += 3) {
			int a = t[k];
			int b = t[k + 1];
			int c = t[k + 2];
			double ex = Math.max(span(f.px, a, b, c), Math.max(span(f.py, a, b, c), span(f.pz, a, b, c)));

			// Skips lost panels, whose coordinates may not even be numbers.
			if (!(ex < 4)) {
				continue;
			}

			int n = (int) Math.ceil(ex / 0.14) + 1;

			for (int i = 0; i <= n; i++) {
				for (int j = 0; j <= n - i; j++) {
					double u = (double) i / n;
					double v = (double) j / n;
					double s = 1 - u - v;
					int cx = (int) Math.floor((f.x + f.px[a] * s + f.px[b] * u + f.px[c] * v - ox) / CELL);
					int cz = (int) Math.floor((f.z + f.pz[a] * s + f.pz[b] * u + f.pz[c] * v - oz) / CELL);

					if (cx < 0 || cz < 0 || cx >= w || cz >= d) {
						continue;
					}

					float y = (float) (f.py[a] * s + f.py[b] * u + f.py[c] * v);
					int at = cz * w + cx;
					lo[at] = Math.min(lo[at], y);
					hi[at] = Math.max(hi[at], y);
				}
			}
		}

		AABB all = null;

		for (int cz = 0; cz < d; cz++) {
			for (int cx = 0; cx < w; cx++) {
				int at = cz * w + cx;

				if (lo[at] > hi[at]) {
					continue;
				}

				double x = ox + cx * CELL;
				double z = oz + cz * CELL;
				double top = f.y + Math.max(hi[at], lo[at] + 0.05);
				AABB box = new AABB(x, f.y + lo[at], z, x + CELL, top, z + CELL);
				this.boxes.add(box);
				all = all == null ? box : all.minmax(box);
			}
		}

		this.bounds = all == null ? new AABB(f.x, f.y, f.z, f.x, f.y, f.z) : all;
	}

	private static double span(float[] p, int a, int b, int c) {
		return Math.max(p[a], Math.max(p[b], p[c])) - Math.min(p[a], Math.min(p[b], p[c]));
	}

	/** Where a line first meets the car, or null. */
	public Vec3 clip(Vec3 from, Vec3 to) {
		if (!this.bounds.contains(from) && this.bounds.clip(from, to).isEmpty()) {
			return null;
		}

		Vec3 best = null;
		double nearest = Double.MAX_VALUE;

		for (AABB box : this.boxes) {
			Vec3 hit = box.contains(from) ? from : box.clip(from, to).orElse(null);

			if (hit != null && hit.distanceToSqr(from) < nearest) {
				nearest = hit.distanceToSqr(from);
				best = hit;
			}
		}

		return best;
	}
}
