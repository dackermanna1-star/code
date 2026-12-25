package dev.fullstop.client.vfx;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.phys.Vec3;

/** Holes punched in the cloud layer. They drift with the clouds and heal over about a minute. */
public final class CloudHole {
	private static final int LIFE = 1300;

	private static final class Hole {
		/** A capsule in cloud space (which slides along with the wind). */
		double ax, az, bx, bz;
		float radius, age;
	}

	private static final List<Hole> HOLES = new ArrayList<>();
	private static double cellX, cellZ;
	private static float refresh;

	private CloudHole() {
	}

	public static void clear() {
		HOLES.clear();
	}

	private static double drift(long time, int width, float partial) {
		return (time % (width * 400L) + partial) * 0.030000001F;
	}

	/** Where a punch leaves the world, the sky gets out of the way. */
	public static void punch(Vec3 from, Vec3 dir) {
		Minecraft mc = Minecraft.getInstance();
		if (mc.level == null) return;
		float y = mc.level.environmentAttributes().getValue(EnvironmentAttributes.CLOUD_HEIGHT, from);
		double shift = drift(mc.level.getGameTime(), 256, 0);
		Hole h = new Hole();
		double t = dir.y > 0.05 ? (y - from.y) / dir.y : -1;
		if (t > 0 && t < 700) {
			Vec3 at = from.add(dir.scale(t));
			h.ax = h.bx = at.x + shift;
			h.az = h.bz = at.z + 3.96;
			h.radius = (float) Math.max(110, t * 0.45);    // reads the same from a valley
		} else {
			// a level punch parts them like a road instead
			Vec3 flat = dir.horizontal().normalize();
			h.ax = from.x + shift;
			h.az = from.z + 3.96;
			h.bx = h.ax + flat.x * 420;
			h.bz = h.az + flat.z * 420;
			h.radius = 52;
		}
		HOLES.add(h);
	}

	/** @return true if the cloud mesh should be rebuilt this frame */
	static boolean advance(float dt) {
		if (HOLES.isEmpty()) return false;
		boolean moving = false;
		for (Hole h : HOLES) {
			h.age += dt;
			moving |= h.age < 40 || h.age > LIFE - 420;
		}
		boolean removed = HOLES.removeIf(h -> h.age >= LIFE);
		refresh += dt;
		if (removed || moving && refresh > 1.5F) {
			refresh = 0;
			return true;
		}
		return false;
	}

	/** Mirrors the origin maths at the top of CloudRenderer.render. */
	public static void prepare(Vec3 cam, long time, float partial, int width) {
		double x = cam.x + drift(time, width, partial), z = cam.z + 3.96F;
		cellX = Math.floor(x / 12) * 12;
		cellZ = Math.floor(z / 12) * 12;
	}

	public static boolean open(int i, int j) {
		if (HOLES.isEmpty()) return false;
		double x = cellX + (i + 0.5) * 12, z = cellZ + (j + 0.5) * 12;
		for (Hole h : HOLES) {
			double dx = h.bx - h.ax, dz = h.bz - h.az, l = dx * dx + dz * dz;
			double k = l < 1 ? 0 : Mth.clamp(((x - h.ax) * dx + (z - h.az) * dz) / l, 0, 1);
			double px = x - h.ax - dx * k, pz = z - h.az - dz * k;
			float grow = Shapes.easeOut(h.age / 36) * Mth.clamp((LIFE - h.age) / 420, 0, 1);
			// ragged edge, stable per cell
			double cell = Math.floor(x / 12) * 73.13 + Math.floor(z / 12) * 19.7;
			double r = h.radius * grow * (0.86 + 0.28 * Mth.frac(Math.sin(cell) * 4375.5));
			if (k * Math.sqrt(l) <= 460 * grow + 1 && px * px + pz * pz < r * r) return true;
		}
		return false;
	}

	/** Cut edges need their side walls drawn: north 8, east 4, south 2, west 1. */
	public static long walls(long cell, int i, int j) {
		if (HOLES.isEmpty()) return cell;
		if (open(i, j - 1)) cell |= 8;
		if (open(i + 1, j)) cell |= 4;
		if (open(i, j + 1)) cell |= 2;
		if (open(i - 1, j)) cell |= 1;
		return cell;
	}
}
