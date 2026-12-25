package dev.fullstop;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/** The Comma. Everything within the bubble holds perfectly still except heroes. */
public final class TimeStop {
	public static final float RADIUS = 56;
	public static final int DURATION = 130;

	public static final class Zone {
		public final Vec3 center;
		public final float radius;
		public int left;
		/** Blows landed on frozen targets; they all connect at once when time resumes. */
		final List<Runnable> pending = new ArrayList<>();

		public Zone(Vec3 center, float radius, int left) {
			this.center = center;
			this.radius = radius;
			this.left = left;
		}
	}

	private static final Map<ServerLevel, Zone> SERVER = new HashMap<>();
	/** The one zone this client knows about. Written on the render thread only. */
	public static Zone client;

	private TimeStop() {
	}

	private static Zone zone(Level level) {
		return level instanceof ServerLevel s ? SERVER.get(s) : client;
	}

	public static boolean isFrozen(Entity e) {
		Zone z = zone(e.level());
		if (z == null || Hero.is(e)) return false;
		if (e.getFirstPassenger() != null && Hero.is(e.getFirstPassenger())) return false;
		return e.position().distanceToSqr(z.center) < z.radius * z.radius;
	}

	static boolean active(ServerLevel level) {
		return SERVER.containsKey(level);
	}

	static void start(ServerLevel level, Vec3 center) {
		SERVER.put(level, new Zone(center, RADIUS, DURATION));
		Net.around(level, center, Net.FX_RANGE, new Net.Pause(center, RADIUS, DURATION));
	}

	static void stop(ServerLevel level) {
		Zone z = SERVER.get(level);
		if (z != null) z.left = 0;
	}

	/** Runs now, or when the clock starts again if the victim is frozen. */
	static void whenMoving(Entity victim, Runnable hit) {
		Zone z = zone(victim.level());
		if (z != null && isFrozen(victim)) z.pending.add(hit);
		else hit.run();
	}

	static void tickServer() {
		if (SERVER.isEmpty()) return;
		for (ServerLevel level : List.copyOf(SERVER.keySet())) {
			Zone z = SERVER.get(level);
			if (z.left-- > 0) continue;
			SERVER.remove(level);
			Net.around(level, z.center, Net.FX_RANGE, new Net.Pause(z.center, z.radius, 0));
			z.pending.forEach(Runnable::run);
		}
	}

	static void clearServer() {
		SERVER.clear();
	}
}
