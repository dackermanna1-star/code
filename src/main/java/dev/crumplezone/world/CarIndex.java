package dev.crumplezone.world;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Finds vehicles near a point without searching the whole world, and answers questions about their real outline. */
public final class CarIndex {
	private static final Set<CarEntity> SERVER = ConcurrentHashMap.newKeySet();
	private static final Set<CarEntity> CLIENT = ConcurrentHashMap.newKeySet();
	private static final AABB NOWHERE = new AABB(0, -1.0e6, 0, 0.001, -1.0e6 + 0.001, 0.001);

	private CarIndex() {
	}

	static void add(CarEntity c) {
		(c.level().isClientSide() ? CLIENT : SERVER).add(c);
	}

	static void remove(CarEntity c) {
		CLIENT.remove(c);
		SERVER.remove(c);
	}

	public static void clear(boolean client) {
		(client ? CLIENT : SERVER).clear();
	}

	private static List<CarEntity> near(Level level, AABB box) {
		Set<CarEntity> all = level.isClientSide() ? CLIENT : SERVER;
		if (all.isEmpty()) {
			return List.of();
		}
		List<CarEntity> out = null;
		for (CarEntity c : all) {
			if (c.level() == level && !c.isRemoved() && c.getBoundingBox().intersects(box)) {
				if (out == null) {
					out = new ArrayList<>(2);
				}
				out.add(c);
			}
		}
		return out == null ? List.of() : out;
	}

	/** Adds the parts of vehicles that something moving through a region could bump into. */
	public static List<VoxelShape> collide(Entity e, AABB region, List<VoxelShape> shapes) {
		if (e instanceof CarEntity || e.noPhysics || e instanceof Player && !e.level().isClientSide()) {
			// Players are simulated by their own client, which sees vehicles a few ticks later than the server does.
			return shapes;
		}
		if (e instanceof FallingBlockEntity && e.tickCount < 20) {
			// Debris starts out inside the bonnet that knocked it loose.
			return shapes;
		}
		List<CarEntity> cars = near(e.level(), region);
		if (cars.isEmpty()) {
			return shapes;
		}
		List<VoxelShape> out = new ArrayList<>(shapes);
		for (CarEntity c : cars) {
			Shell s = c.shell();
			if (s != null && e.getVehicle() != c) {
				s.boxes(region, b -> out.add(Shapes.create(b)));
			}
		}
		return out;
	}

	public static boolean standingOn(Entity e) {
		return !near(e.level(), e.getBoundingBox().inflate(1.2, 1.2, 1.2)).isEmpty();
	}

	/** A box that a ray only meets where it would meet the vehicle's skin. */
	public static AABB target(CarEntity c, Entity seeker, Vec3 from, Vec3 to) {
		Shell s = c.shell();
		if (s == null || seeker != null && seeker.getVehicle() == c) {
			return NOWHERE;
		}
		Shell.Hit h = s.clip(from, to, 0.02);
		return h == null ? NOWHERE : AABB.ofSize(h.point(), 0.02, 0.02, 0.02);
	}
}
