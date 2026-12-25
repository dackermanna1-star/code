package dev.crumplezone.world;

import dev.crumplezone.Config;
import dev.crumplezone.CrumpleZone;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarWire;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Solver;
import dev.crumplezone.physics.Terrain;
import dev.crumplezone.physics.Wheel;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.VegetationBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Simulates all vehicles of one dimension, once per server tick, after everything else has moved. */
public final class VehiclePhysics {
	private static final Map<ServerLevel, VehiclePhysics> ALL = new IdentityHashMap<>();
	/** Calm for this many ticks means parked. */
	private static final int SLEEP = 40;

	private final ServerLevel level;
	private final TerrainReader reader = new TerrainReader();
	private List<CarEntity> queue = new ArrayList<>();
	private final Map<UUID, Grab> grabs = new HashMap<>();
	private int tick;
	/** Below 1 for slow motion. */
	private double timeScale = 1;
	private double cost;

	/** A player hauling on one node with the winch tool. */
	private static final class Grab {
		CarEntity car;
		int node;
		double distance;
	}

	private VehiclePhysics(ServerLevel level) {
		this.level = level;
	}

	public static VehiclePhysics of(ServerLevel level) {
		return ALL.computeIfAbsent(level, VehiclePhysics::new);
	}

	public static void forget() {
		ALL.clear();
	}

	public static void setTimeScale(double s) {
		for (VehiclePhysics p : ALL.values()) {
			p.timeScale = s;
		}
	}

	public double timeScale() {
		return timeScale;
	}

	/** Average milliseconds spent per tick. */
	public double cost() {
		return cost;
	}

	public int now() {
		return tick;
	}

	void enqueue(CarEntity car) {
		queue.add(car);
	}

	public void tick() {
		tick++;
		if (queue.isEmpty()) {
			cost *= 0.95;
			return;
		}
		long start = System.nanoTime();
		List<CarEntity> all = queue;
		queue = new ArrayList<>(all.size());
		all.removeIf(c -> c.isRemoved() || c.body == null);
		pull();
		trimDebris(all);

		List<CarEntity> awake = new ArrayList<>();
		for (CarEntity c : all) {
			if (c.body.asleep && !groundMoved(c)) {
				continue;
			}
			awake.add(c);
		}
		int max = Config.get().maxActiveBodies;
		if (awake.size() > max) {
			awake.sort(Comparator.comparingInt((CarEntity c) -> c.body.controls.occupied ? 0 : c.isDebris() ? 2 : 1).thenComparingInt(c -> c.tickCount * 31 + tick & 63));
			awake = new ArrayList<>(awake.subList(0, max));
		}
		wakeNeighbours(awake, all);
		awake.removeIf(c -> !snapshot(c));
		for (CarEntity c : awake) {
			c.beforeStep();
		}

		List<List<CarEntity>> islands = islands(awake);
		int steps = Math.max(CarWire.FRAMES, (int) Math.round(SoftBody.STEPS_PER_TICK * timeScale));
		if (islands.size() == 1) {
			solve(islands.get(0), steps);
		} else if (islands.size() > 1) {
			islands.parallelStream().forEach(i -> solve(i, steps));
		}

		List<CarEntity> fresh = new ArrayList<>();
		for (List<CarEntity> island : islands) {
			boolean calm = true;
			for (CarEntity c : island) {
				c.afterStep(level);
				breakBlocks(c);
				if (c.body.topologyChanged) {
					c.body.topologyChanged = false;
					separate(c, fresh);
				}
				trample(c);
				hitCreatures(c);
				calm &= c.body.calmTicks > SLEEP && !c.body.controls.occupied && c.body.power.fire == 0 && !c.body.power.running;
			}
			for (CarEntity c : island) {
				if (calm) {
					c.body.asleep = true;
				}
			}
		}
		for (CarEntity c : awake) {
			if (!c.isRemoved()) {
				c.broadcast(tick);
			}
		}
		for (CarEntity c : fresh) {
			level.addFreshEntity(c);
		}
		double ms = (System.nanoTime() - start) / 1e6;
		cost += (ms - cost) * 0.1;
	}

	private void solve(List<CarEntity> island, int steps) {
		List<SoftBody> bodies = new ArrayList<>(island.size());
		List<Terrain> terrains = new ArrayList<>(island.size());
		for (CarEntity c : island) {
			bodies.add(c.body);
			terrains.add(c.terrain);
		}
		new Solver(bodies, terrains).run(steps, CarWire.FRAMES, f -> {
			for (CarEntity c : island) {
				c.wire().capture();
			}
		});
	}

	// ------------------------------------------------------------------------------------------- who meets whom

	private static AABB reach(CarEntity c) {
		SoftBody b = c.body;
		Vec3 v = c.getDeltaMovement();
		return new AABB(b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ).expandTowards(v).inflate(0.3);
	}

	private void wakeNeighbours(List<CarEntity> awake, List<CarEntity> all) {
		for (int i = 0; i < awake.size(); i++) {
			CarEntity a = awake.get(i);
			if (a.body.calmTicks > SLEEP) {
				continue;
			}
			AABB box = reach(a);
			for (CarEntity b : all) {
				if (b.body.asleep && b != a && reach(b).intersects(box)) {
					b.body.wake();
					if (!awake.contains(b)) {
						awake.add(b);
					}
				}
			}
		}
	}

	private static List<List<CarEntity>> islands(List<CarEntity> cars) {
		int n = cars.size();
		int[] group = new int[n];
		AABB[] box = new AABB[n];
		for (int i = 0; i < n; i++) {
			group[i] = i;
			box[i] = reach(cars.get(i)).inflate(0.2);
		}
		for (int i = 0; i < n; i++) {
			for (int j = 0; j < i; j++) {
				if (box[i].intersects(box[j]) && group[i] != group[j]) {
					int from = Math.max(group[i], group[j]);
					int to = Math.min(group[i], group[j]);
					for (int k = 0; k <= i; k++) {
						if (group[k] == from) {
							group[k] = to;
						}
					}
				}
			}
		}
		Map<Integer, List<CarEntity>> map = new HashMap<>();
		for (int i = 0; i < n; i++) {
			map.computeIfAbsent(group[i], k -> new ArrayList<>()).add(cars.get(i));
		}
		return new ArrayList<>(map.values());
	}

	// -------------------------------------------------------------------------------------------------- blocks

	/** Reads the surroundings of a vehicle. Returns false when part of them is not loaded. */
	private boolean snapshot(CarEntity c) {
		AABB r = reach(c).inflate(0.3);
		int x0 = Mth.floor(r.minX) - 1;
		int y0 = Mth.floor(r.minY) - 2;
		int z0 = Mth.floor(r.minZ) - 1;
		int x1 = Math.min(x0 + 63, Mth.floor(r.maxX) + 1);
		int y1 = Math.min(y0 + 47, Mth.floor(r.maxY) + 1);
		int z1 = Math.min(z0 + 63, Mth.floor(r.maxZ) + 1);
		if (!level.hasChunksAt(x0, z0, x1, z1)) {
			return false;
		}
		c.groundHash = reader.read(level, c.terrain, x0, y0, z0, x1, y1, z1, c.mayBreakBlocks());
		return true;
	}

	/** A parked car only looks at the ground now and then. */
	private boolean groundMoved(CarEntity c) {
		if ((c.getId() + tick) % 10 != 0) {
			return false;
		}
		int before = c.groundHash;
		if (!snapshot(c)) {
			return false;
		}
		if (before != 0 && before != c.groundHash) {
			c.body.wake();
			return true;
		}
		return false;
	}

	private void breakBlocks(CarEntity c) {
		Terrain t = c.terrain;
		if (t.broken.size == 0) {
			return;
		}
		LivingEntity by = c.culprit();
		int shown = 0;
		for (int i = 0; i < t.broken.size; i++) {
			int idx = t.broken.get(i);
			BlockPos p = new BlockPos(t.cellX(idx), t.cellY(idx), t.cellZ(idx));
			BlockState s = level.getBlockState(p);
			if (s.isAir() || by != null && !level.mayInteract(by, p)) {
				continue;
			}
			if (by instanceof Player player && !net.fabricmc.fabric.api.event.player.PlayerBlockBreakEvents.BEFORE.invoker()
					.beforeBlockBreak(level, player, p, s, level.getBlockEntity(p))) {
				continue;
			}
			boolean drop = level.random.nextDouble() < Config.get().blockDropChance;
			if (shown++ < 10 && Config.get().flyingDebris && !drop && s.isCollisionShapeFullBlock(level, p) && !s.hasBlockEntity() && s.getFluidState().isEmpty() && level.random.nextInt(5) < 3) {
				fling(c, p, s);
			} else if (shown < 24) {
				level.destroyBlock(p, drop, c);
			} else {
				// Plenty of dust already; skip the effects.
				level.removeBlock(p, false);
			}
		}
		c.groundHash = 0;
	}

	/** Knocks a block out of the wall and sends it on ahead. It breaks up where it lands. */
	private void fling(CarEntity c, BlockPos p, BlockState s) {
		level.levelEvent(net.minecraft.world.level.block.LevelEvent.PARTICLES_DESTROY_BLOCK, p, net.minecraft.world.level.block.Block.getId(s));
		FallingBlockEntity f = FallingBlockEntity.fall(level, p, s);
		f.disableDrop();
		Vec3 away = Vec3.atCenterOf(p).subtract(c.position()).normalize();
		Vec3 v = c.getDeltaMovement();
		double speed = v.length();
		f.setDeltaMovement(v.scale(0.55 + 0.35 * level.random.nextDouble()).add(away.scale(0.25 * speed))
				.add((level.random.nextDouble() - 0.5) * 0.35 * speed, 0.10 + 0.30 * speed * level.random.nextDouble(), (level.random.nextDouble() - 0.5) * 0.35 * speed));
		f.hurtMarked = true;
	}

	/** Flattens crops, flowers and tall grass under the wheels. */
	private void trample(CarEntity c) {
		if (c.getDeltaMovement().horizontalDistanceSqr() < 0.01 || !c.mayBreakBlocks()) {
			return;
		}
		for (Wheel w : c.body.wheels) {
			if (!w.present || !w.grounded) {
				continue;
			}
			BlockPos p = BlockPos.containing(w.contactX, w.contactY + 0.3, w.contactZ);
			BlockState s = level.getBlockState(p);
			if (s.getBlock() instanceof VegetationBlock && s.getDestroySpeed(level, p) == 0 && !(c.culprit() != null && !level.mayInteract(c.culprit(), p))) {
				level.destroyBlock(p, false, c);
			}
		}
	}

	// --------------------------------------------------------------------------------------------- loose parts

	private void separate(CarEntity c, List<CarEntity> fresh) {
		SoftBody b = c.body;
		int[] count = new int[1];
		int[] group = b.components(count);
		if (count[0] <= 1) {
			return;
		}
		int[] size = new int[count[0]];
		double[] mass = new double[count[0]];
		int[] sample = new int[count[0]];
		for (int i : b.active) {
			size[group[i]]++;
			mass[group[i]] += b.lattice.mass[i];
			sample[group[i]] = i;
		}
		int main = group[b.lattice.cabinNodes[0]];
		if (main < 0) {
			main = 0;
			for (int g = 1; g < size.length; g++) {
				if (mass[g] > mass[main]) {
					main = g;
				}
			}
		}
		for (int g = 0; g < count[0]; g++) {
			if (g == main) {
				continue;
			}
			boolean wheel = false;
			for (Wheel w : b.wheels) {
				wheel |= w.present && group[w.mount.hub] == g;
			}
			int n = sample[g];
			c.event(CarEvent.Kind.TEAR, b.px[n], b.py[n], b.pz[n], (float) mass[g], b.lattice.nodePart[n]);
			SoftBody piece = b.split(group, g);
			if (wheel || size[g] >= 4) {
				CarEntity e = c.breakOff(piece);
				fresh.add(e);
			}
		}
		c.nodesChanged();
	}

	private void trimDebris(List<CarEntity> all) {
		int max = Config.get().maxDebris;
		if (max <= 0) {
			return;
		}
		List<CarEntity> loose = new ArrayList<>();
		for (CarEntity c : all) {
			if (c.isDebris()) {
				loose.add(c);
			}
		}
		if (loose.size() <= max) {
			return;
		}
		loose.sort(Comparator.comparingInt(CarEntity::age).reversed());
		for (int i = 0; i < loose.size() - max; i++) {
			loose.get(i).discard();
			all.remove(loose.get(i));
		}
	}

	void discardPartsOf(CarEntity car) {
		List<Entity> gone = new ArrayList<>();
		for (Entity e : level.getAllEntities()) {
			if (e instanceof CarEntity c && c != car && car.getUUID().equals(c.origin)) {
				gone.add(c);
			}
		}
		gone.forEach(Entity::discard);
	}

	// ----------------------------------------------------------------------------------------------- creatures

	private static double weight(LivingEntity e) {
		AABB b = e.getBoundingBox();
		return Mth.clamp(b.getXsize() * b.getZsize() * b.getYsize() * 130, 4, 1200);
	}

	private void hitCreatures(CarEntity c) {
		SoftBody b = c.body;
		if (b.active.length < 3) {
			return;
		}
		Vec3 v = c.getDeltaMovement().scale(20);
		for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, c.getBoundingBox().inflate(0.15), e -> e.isAlive() && !e.isSpectator() && e.getRootVehicle() != c)) {
			AABB box = e.getBoundingBox();
			Shell shell = c.shell();
			double depth = shell.overlap(box);
			if (depth < 0.02) {
				ride(c, e, shell, box);
				continue;
			}
			// Feet on the roof, not a collision.
			double top = shell.top(box);
			if (!Double.isNaN(top) && top - box.minY < 0.32 && v.y < 4) {
				if (!(e instanceof Player)) {
					e.setPos(e.getX(), top, e.getZ());
					e.setOnGround(true);
				}
				ride(c, e, shell, e.getBoundingBox());
				continue;
			}
			Vec3 at = c.toLocal(box.getCenter());
			Vec3 local = pointVelocity(b, box.getCenter());
			Vec3 theirs = e instanceof Player p ? p.getKnownMovement().scale(20) : e.getDeltaMovement().scale(20);
			Vec3 rel = local.subtract(theirs);
			double speed = rel.horizontalDistance();
			Vec3 out = outward(c, at);
			double closing = rel.dot(out);
			double mass = weight(e);
			double share = b.totalMass() / (b.totalMass() + mass);
			if (closing > 2.6 || speed > 7) {
				double hit = Math.max(closing, speed * 0.6);
				double heavy = Math.min(1, b.totalMass() / 350);
				float damage = (float) (Math.max(0, hit - 2.6) * 1.35 * heavy * Config.get().pedestrianDamage);
				LivingEntity by = c.culprit();
				boolean first = e.invulnerableTime <= 10;
				if (damage > 0.4f && e.invulnerableTime <= 10) {
					e.hurtServer(level, CrumpleZone.damage(level, CrumpleZone.RUN_OVER, c, by == e ? null : by), damage);
					c.event(CarEvent.Kind.THUMP, e.getX(), e.getY() + 0.8, e.getZ(), (float) Math.min(1, hit / 16), 1);
				}
				double resist = 1 - e.getAttributeValue(net.minecraft.world.entity.ai.attributes.Attributes.KNOCKBACK_RESISTANCE);
				double fly = share * (0.25 + 0.75 * resist);
				Vec3 fling = theirs.add(rel.scale(1.12 * fly)).scale(1 / 20.0);
				e.setDeltaMovement(fling.x, Math.max(0.12, fling.y) + Math.min(0.5, hit * 0.022 * fly), fling.z);
				e.hurtMarked = true;
				if (first) {
					// The car feels it too, but only once: whoever is hit tends to tumble along its whole length.
					Vec3 push = rel.normalize().scale(-Math.min(mass * hit * 0.4, 2600));
					b.impulse(box.getCenter().x, Math.min(box.getCenter().y, b.maxY - 0.1), box.getCenter().z, push.x, push.y, push.z, 0.7);
				}
			} else if (!(e instanceof Player)) {
				// Shouldered aside.
				e.setDeltaMovement(e.getDeltaMovement().add(out.x * 0.12, 0, out.z * 0.12));
			}
			if (!(e instanceof Player) || closing > 2.6) {
				Vec3 shift = local.scale(0.05).add(out.x * 0.08, 0, out.z * 0.08);
				e.move(MoverType.SHULKER_BOX, new Vec3(shift.x, Math.max(0, shift.y), shift.z));
			}
		}
	}

	/** Creatures standing on a vehicle travel with it. */
	private void ride(CarEntity c, LivingEntity e, Shell shell, AABB box) {
		if (e instanceof Player) {
			return;
		}
		double top = shell.top(box);
		if (Double.isNaN(top) || Math.abs(top - box.minY) > 0.3) {
			return;
		}
		Vec3 v = pointVelocity(c.body, new Vec3(e.getX(), top, e.getZ()));
		if (v.lengthSqr() > 0.01 && v.lengthSqr() < 400) {
			e.move(MoverType.SHULKER_BOX, v.scale(0.05));
		}
	}

	/** Velocity of the nearest bit of car. */
	static Vec3 pointVelocity(SoftBody b, Vec3 at) {
		int n = b.nearestNode(at.x, at.y, at.z);
		double[] v = b.velocity();
		if (n < 0) {
			return new Vec3(v[0], v[1], v[2]);
		}
		// Blend with the whole car so that a flapping panel does not launch anyone.
		return new Vec3(v[0] + Mth.clamp(b.vx[n] - v[0], -6, 6) * 0.5, v[1] + Mth.clamp(b.vy[n] - v[1], -6, 6) * 0.5, v[2] + Mth.clamp(b.vz[n] - v[2], -6, 6) * 0.5);
	}

	/** Horizontal direction from the car's surface towards a creature, in world space. */
	private static Vec3 outward(CarEntity c, Vec3 local) {
		if (c.isDebris()) {
			Vec3 d = new Vec3(local.x, 0, local.z);
			return d.lengthSqr() < 1e-6 ? new Vec3(1, 0, 0) : d.normalize();
		}
		double hw = c.model.spec().halfWidth;
		double front = c.model.spec().zFront - local.z;
		double rear = local.z - c.model.spec().zRear;
		double side = hw - Math.abs(local.x);
		double[] p = c.pose();
		Vec3 d;
		if (side < front && side < rear) {
			double s = Math.signum(local.x);
			d = new Vec3(p[3] * s, 0, p[5] * s);
		} else if (front < rear) {
			d = new Vec3(p[9], 0, p[11]);
		} else {
			d = new Vec3(-p[9], 0, -p[11]);
		}
		return d.lengthSqr() < 1e-6 ? new Vec3(0, 0, 1) : d.normalize();
	}

	// ------------------------------------------------------------------------------------------------- winch

	/** Starts or ends hauling. Returns true when something is now held. */
	public boolean grab(ServerPlayer player) {
		Grab old = grabs.remove(player.getUUID());
		if (old != null) {
			old.car.body.grabNode = -1;
			return false;
		}
		CarEntity best = null;
		Shell.Hit hit = null;
		Vec3 eye = player.getEyePosition();
		Vec3 to = eye.add(player.getViewVector(1).scale(24));
		for (CarEntity c : level.getEntitiesOfClass(CarEntity.class, new AABB(eye, to).inflate(1))) {
			if (c.body == null || player.getVehicle() == c) {
				continue;
			}
			Shell.Hit h = c.shell().clip(eye, to, 0.08);
			if (h != null && (hit == null || h.distance() < hit.distance())) {
				hit = h;
				best = c;
			}
		}
		if (best == null) {
			return false;
		}
		Grab g = new Grab();
		g.car = best;
		g.node = best.body.nearestNode(hit.point().x, hit.point().y, hit.point().z);
		g.distance = Mth.clamp(eye.distanceTo(hit.point()), 2.5, 14);
		grabs.put(player.getUUID(), g);
		best.body.wake();
		return true;
	}

	public boolean holding(Player p) {
		return grabs.containsKey(p.getUUID());
	}

	/** Lets go, throwing the vehicle in the direction the player looks. */
	public boolean fling(ServerPlayer p) {
		Grab g = grabs.remove(p.getUUID());
		if (g == null) {
			return false;
		}
		g.car.body.grabNode = -1;
		Vec3 d = p.getViewVector(1).scale(17);
		g.car.body.addVelocity(d.x, d.y, d.z);
		return true;
	}

	private void pull() {
		grabs.entrySet().removeIf(en -> {
			Grab g = en.getValue();
			Player p = level.getPlayerByUUID(en.getKey());
			boolean ok = p != null && !p.isRemoved() && !g.car.isRemoved() && g.car.body.nodeOn[g.node]
					&& (p.getMainHandItem().is(CrumpleZone.WINCH) || p.getOffhandItem().is(CrumpleZone.WINCH));
			if (!ok) {
				g.car.body.grabNode = -1;
				return true;
			}
			Vec3 at = p.getEyePosition().add(p.getViewVector(1).scale(g.distance));
			g.car.body.grabNode = g.node;
			g.car.body.grabX = at.x;
			g.car.body.grabY = at.y;
			g.car.body.grabZ = at.z;
			g.car.body.wake();
			return false;
		});
	}

	/** First vehicle along a ray. */
	@Nullable
	public CarEntity aim(Vec3 from, Vec3 to) {
		CarEntity best = null;
		double d = 2;
		for (CarEntity c : level.getEntitiesOfClass(CarEntity.class, new AABB(from, to).inflate(1))) {
			if (c.body == null) {
				continue;
			}
			Shell.Hit h = c.shell().clip(from, to, 0.05);
			if (h != null && h.distance() < d) {
				d = h.distance();
				best = c;
			}
		}
		return best;
	}
}
