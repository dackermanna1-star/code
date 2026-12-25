package dev.crumplezone.entity;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.WeakHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.config.Config;
import dev.crumplezone.net.CarEvent;
import dev.crumplezone.net.CarFrame;
import dev.crumplezone.net.CarStatePayload;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.physics.CarSim;
import dev.crumplezone.physics.Collider;
import dev.crumplezone.physics.Island;
import dev.crumplezone.physics.Obstacle;
import dev.crumplezone.physics.SoftBody;
import dev.crumplezone.physics.Surface;
import dev.crumplezone.physics.VoxelGrid;
import dev.crumplezone.physics.Wheel;
import dev.crumplezone.world.BlockCells;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerEntityEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.commands.Commands;
import net.minecraft.core.BlockPos;
import net.minecraft.core.SectionPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageType;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.vehicle.VehicleEntity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/**
 * Runs the physics of every loaded car once per tick. World state is copied out on the server thread, the solving is
 * spread over worker threads, and the consequences are applied back on the server thread.
 */
public final class CarManager {
	public static final ResourceKey<DamageType> CRASH = ResourceKey.create(Registries.DAMAGE_TYPE, CrumpleZone.id("crash"));
	public static final ResourceKey<DamageType> RUN_OVER = ResourceKey.create(Registries.DAMAGE_TYPE, CrumpleZone.id("run_over"));
	private static final int FULL_STEPS = 100;
	private static final double SLOW = 0.12;

	private static final Map<ServerLevel, CarManager> MANAGERS = new WeakHashMap<>();
	private static ExecutorService workers;
	private static double timeScale = 1;

	private final ServerLevel level;
	private final List<CarEntity> cars = new ArrayList<>();
	private final List<VoxelGrid> gridPool = new ArrayList<>();
	private int gridsUsed;
	/** Moving average of the time spent per tick, in milliseconds. */
	private double cost;

	private CarManager(ServerLevel level) {
		this.level = level;
	}

	public static void register() {
		ServerEntityEvents.ENTITY_LOAD.register((entity, level) -> {
			if (entity instanceof CarEntity car && car.sim != null) {
				of(level).cars.add(car);
			}
		});
		ServerEntityEvents.ENTITY_UNLOAD.register((entity, level) -> {
			if (entity instanceof CarEntity car) {
				of(level).cars.remove(car);
			}
		});
		ServerTickEvents.END_WORLD_TICK.register(level -> {
			CarManager m = MANAGERS.get(level);

			if (m != null && !m.cars.isEmpty()) {
				m.tick();
			}
		});
		ServerLifecycleEvents.SERVER_STARTING.register(server -> {
			timeScale = 1;
			int threads = Config.world().physicsThreads;
			threads = threads > 0 ? threads : Math.max(1, Math.min(6, Runtime.getRuntime().availableProcessors() - 2));
			int[] count = {0};
			workers = Executors.newFixedThreadPool(threads, r -> {
				Thread t = new Thread(r, "Car physics " + ++count[0]);
				t.setDaemon(true);
				return t;
			});
		});
		ServerLifecycleEvents.SERVER_STOPPED.register(server -> {
			MANAGERS.clear();

			if (workers != null) {
				workers.shutdown();
				workers = null;
			}
		});
	}

	public static CarManager of(ServerLevel level) {
		return MANAGERS.computeIfAbsent(level, CarManager::new);
	}

	public List<CarEntity> cars() {
		return List.copyOf(this.cars);
	}

	public double cost() {
		return this.cost;
	}

	// ---- Time ---------------------------------------------------------------------------------------------------

	public static double timeScale() {
		return timeScale;
	}

	public static void setTimeScale(MinecraftServer server, double scale) {
		timeScale = Math.max(0.01, Math.min(1, scale));
		Component text = timeScale == 1 ? Component.translatable("crumplezone.real_time")
				: Component.translatable("crumplezone.slow_motion", Math.round(1 / timeScale * 10) / 10.0);

		for (ServerPlayer p : server.getPlayerList().getPlayers()) {
			p.displayClientMessage(text, true);
		}

		for (CarManager m : MANAGERS.values()) {
			for (CarEntity car : m.cars) {
				car.statusDirty = true;
			}
		}
	}

	public static void toggleSlowMotion(MinecraftServer server) {
		setTimeScale(server, timeScale < 1 ? 1 : SLOW);
	}

	public static boolean mayCommand(ServerPlayer player) {
		return Commands.LEVEL_GAMEMASTERS.check(player.permissions());
	}

	// ---- One tick -----------------------------------------------------------------------------------------------

	private static final class Active {
		final CarEntity car;
		final CarSim sim;
		VoxelGrid grid;
		AABB reach;
		Island island;

		Active(CarEntity car) {
			this.car = car;
			this.sim = car.sim;
		}
	}

	private void tick() {
		long start = System.nanoTime();
		int steps = Math.max(2, (int) Math.round(FULL_STEPS * timeScale));
		List<Active> active = new ArrayList<>();
		List<Active> resting = new ArrayList<>();
		this.gridsUsed = 0;

		for (CarEntity car : List.copyOf(this.cars)) {
			if (car.isRemoved()) {
				continue;
			}

			car.ensurePlaced();
			this.attend(car);
			Active a = new Active(car);
			car.sim.freezeStragglers();
			a.reach = reach(car.sim, steps * SoftBody.DT);

			if (car.sim.asleep()) {
				resting.add(a);
			} else if (this.prepare(a)) {
				active.add(a);
			}
		}

		this.rouse(resting, active);
		List<Island> islands = this.group(active);
		Map<Island, List<Entity>> hit = new HashMap<>();

		for (Active a : active) {
			this.findObstacles(a, hit.computeIfAbsent(a.island, i -> new ArrayList<>()));
		}

		boolean rough = false;

		for (Active a : active) {
			rough |= a.sim.body.plasticWork > 200 || Math.abs(a.sim.speed) > 22;
		}

		int samples = Math.min(steps, rough ? 4 : 2);
		run(islands, steps, samples);

		for (Active a : active) {
			this.conclude(a);
		}

		for (Island island : islands) {
			this.fling(island, hit.get(island));
		}

		for (Active a : active) {
			this.publish(a.car);
		}

		for (Active a : resting) {
			CarEntity car = a.car;

			if (car.statusDirty || car.jumped || !car.events.isEmpty()) {
				this.publish(car);
			}
		}

		double ms = (System.nanoTime() - start) / 1e6;
		this.cost += (ms - this.cost) * 0.05;
	}

	/** Looks after a car whether or not it is moving: an empty seat, a burning engine. */
	private void attend(CarEntity car) {
		CarSim sim = car.sim;

		if (car.driver() == null) {
			sim.controls.clear();
			car.horn = false;

			if (sim.drivetrain.running && ++car.unattended > 60) {
				sim.drivetrain.stop();
				car.statusDirty = true;
			}
		} else {
			car.unattended = 0;
		}

		if (sim.fire > 0) {
			this.burn(car);
		}
	}

	/** The box a car could touch things in during the coming tick. */
	private static AABB reach(CarSim sim, double span) {
		SoftBody b = sim.body;
		double minX = Double.MAX_VALUE;
		double minY = Double.MAX_VALUE;
		double minZ = Double.MAX_VALUE;
		double maxX = -Double.MAX_VALUE;
		double maxY = -Double.MAX_VALUE;
		double maxZ = -Double.MAX_VALUE;

		for (int i = 0; i < b.n; i++) {
			if (b.frozen[i]) {
				continue;
			}

			double ax = b.px[i] + b.vx[i] * span;
			double ay = b.py[i] + b.vy[i] * span;
			double az = b.pz[i] + b.vz[i] * span;
			minX = Math.min(minX, Math.min(b.px[i], ax));
			maxX = Math.max(maxX, Math.max(b.px[i], ax));
			minY = Math.min(minY, Math.min(b.py[i], ay));
			maxY = Math.max(maxY, Math.max(b.py[i], ay));
			minZ = Math.min(minZ, Math.min(b.pz[i], az));
			maxZ = Math.max(maxZ, Math.max(b.pz[i], az));
		}

		return new AABB(minX, minY, minZ, maxX, maxY, maxZ).inflate(0.45);
	}

	private boolean prepare(Active a) {
		a.grid = this.capture(a.reach);
		return a.grid != null;
	}

	/** Copies the blocks around a box, or returns null if some of them are not loaded. */
	private VoxelGrid capture(AABB box) {
		int minX = floor(box.minX) - 3;
		int minY = floor(box.minY) - 2;
		int minZ = floor(box.minZ) - 3;
		int maxX = floor(box.maxX) + 3;
		int maxY = floor(box.maxY) + 2;
		int maxZ = floor(box.maxZ) + 3;

		if (maxX - minX > 72 || maxZ - minZ > 72 || maxY - minY > 72) {
			// Falling faster than anything sensible; let it fall without looking.
			maxX = Math.min(maxX, minX + 72);
			maxZ = Math.min(maxZ, minZ + 72);
			maxY = Math.min(maxY, minY + 72);
		}

		for (int cx = minX >> 4; cx <= maxX >> 4; cx++) {
			for (int cz = minZ >> 4; cz <= maxZ >> 4; cz++) {
				if (this.level.getChunkSource().getChunkNow(cx, cz) == null) {
					return null;
				}
			}
		}

		if (this.gridsUsed == this.gridPool.size()) {
			this.gridPool.add(new VoxelGrid());
		}

		VoxelGrid grid = this.gridPool.get(this.gridsUsed++);
		grid.reset(minX, minY, minZ, maxX - minX + 1, maxY - minY + 1, maxZ - minZ + 1);
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();

		for (int cx = minX >> 4; cx <= maxX >> 4; cx++) {
			for (int cz = minZ >> 4; cz <= maxZ >> 4; cz++) {
				LevelChunk chunk = this.level.getChunkSource().getChunkNow(cx, cz);

				for (int sy = minY >> 4; sy <= maxY >> 4; sy++) {
					int index = chunk.getSectionIndexFromSectionY(sy);

					if (index < 0 || index >= chunk.getSectionsCount()) {
						continue;
					}

					LevelChunkSection section = chunk.getSection(index);

					if (section.hasOnlyAir()) {
						continue;
					}

					int bx = SectionPos.sectionToBlockCoord(cx);
					int by = SectionPos.sectionToBlockCoord(sy);
					int bz = SectionPos.sectionToBlockCoord(cz);

					for (int y = Math.max(minY, by); y <= Math.min(maxY, by + 15); y++) {
						for (int z = Math.max(minZ, bz); z <= Math.min(maxZ, bz + 15); z++) {
							for (int x = Math.max(minX, bx); x <= Math.min(maxX, bx + 15); x++) {
								BlockState state = section.getBlockState(x & 15, y & 15, z & 15);

								if (!state.isAir()) {
									grid.set(x, y, z, BlockCells.of(state, this.level, pos.set(x, y, z)));
								}
							}
						}
					}
				}
			}
		}

		grid.smoothTerrain();
		return grid;
	}

	/** Wakes sleeping cars that something is about to happen to. */
	private void rouse(List<Active> resting, List<Active> active) {
		for (int i = 0; i < resting.size(); i++) {
			Active a = resting.get(i);
			boolean wake = false;

			for (Active b : active) {
				// Parked cars touching each other are fine; one that is arriving is not.
				wake |= a.reach.intersects(b.reach) && b.sim.velX * b.sim.velX + b.sim.velY * b.sim.velY + b.sim.velZ * b.sim.velZ > 0.04;
			}

			if (!wake && (this.level.getGameTime() + a.car.getId()) % 8 == 0) {
				VoxelGrid grid = this.capture(a.reach);

				if (grid != null) {
					long print = grid.fingerprint();
					wake = a.car.groundPrint != 0 && print != a.car.groundPrint;
					a.car.groundPrint = print;
				}
			}

			if (wake && this.prepare(a)) {
				a.sim.wake();
				a.car.groundPrint = 0;
				active.add(a);
				resting.remove(i--);
			}
		}
	}

	private List<Island> group(List<Active> active) {
		List<Island> islands = new ArrayList<>();

		for (Active a : active) {
			if (a.island != null) {
				continue;
			}

			a.island = new Island();
			islands.add(a.island);
			List<Active> open = new ArrayList<>(List.of(a));

			for (int i = 0; i < open.size(); i++) {
				Active b = open.get(i);
				b.island.cars.add(b.sim);
				b.island.grids.add(b.grid);

				for (Active c : active) {
					if (c != b && c.reach.intersects(b.reach)) {
						if (c.island == null) {
							c.island = b.island;
							open.add(c);
						}

						// Each pair once.
						if (c.car.getId() > b.car.getId()) {
							b.island.colliders.add(new Collider(b.sim, c.sim));
						}
					}
				}
			}
		}

		return islands;
	}

	private void findObstacles(Active a, List<Entity> found) {
		for (Entity e : this.level.getEntities(a.car, a.reach.inflate(1), e -> (e instanceof LivingEntity || e instanceof VehicleEntity) && e.isAlive() && !e.isSpectator())) {
			if (found.contains(e) || e.isPassenger() || e instanceof Player p && p.getAbilities().flying) {
				continue;
			}

			AABB b = e.getBoundingBox();
			double w = b.getXsize();
			double mass = Math.max(4, Math.min(3000, w * w * b.getYsize() * (e instanceof LivingEntity ? 108 : 60)));
			Vec3 v = e.getDeltaMovement();
			// Gravity keeps a standing entity's downward speed above zero; it is not actually moving.
			a.island.obstacles.add(new Obstacle((b.minX + b.maxX) / 2, b.minY, (b.minZ + b.maxZ) / 2, w / 2, b.getYsize(), mass, v.x * 20,
					e.onGround() ? 0 : v.y * 20, v.z * 20));
			found.add(e);
		}
	}

	private static void run(List<Island> islands, int steps, int samples) {
		Island.Sampler sampler = (sim, index) -> {
			CarEntity car = (CarEntity) sim.owner;

			if (index == 0) {
				car.samples.clear();
			}

			car.samples.add(CarFrame.of(sim));
		};

		if (islands.isEmpty()) {
			return;
		}

		// Biggest first keeps the threads evenly busy.
		islands.sort((p, q) -> q.cars.size() - p.cars.size());
		List<Future<?>> pending = new ArrayList<>();

		for (int i = 1; i < islands.size(); i++) {
			Island island = islands.get(i);
			pending.add(workers.submit(() -> island.run(steps, samples, sampler)));
		}

		islands.getFirst().run(steps, samples, sampler);

		for (Future<?> f : pending) {
			try {
				f.get();
			} catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				return;
			} catch (ExecutionException e) {
				throw new IllegalStateException("Car physics failed", e.getCause());
			}
		}
	}

	/** Applies what the solver worked out for one car. */
	private void conclude(Active a) {
		CarEntity car = a.car;
		CarSim sim = a.sim;
		SoftBody b = sim.body;

		if (!b.isFinite()) {
			CrumpleZone.LOG.warn("The simulation of {} at {} came apart; putting it back together", car.spec.id, car.position());
			sim.place(car.settled.x, car.settled.y, car.settled.z, Math.toRadians(car.getYRot()));
			sim.repair();
			car.samples.clear();
			car.samples.add(CarFrame.of(sim));
			car.jumped = true;
		}

		car.follow(car.samples.getLast());
		car.settled = car.position();

		for (Entity rider : car.getPassengers()) {
			car.positionRider(rider);
		}

		if (b.impact > 120) {
			car.events.add(new CarEvent(CarEvent.Kind.IMPACT, (float) b.impact, b.impactX, b.impactY, b.impactZ, b.impactSurface.ordinal()));
		}

		if (b.scrape > 60) {
			car.events.add(new CarEvent(CarEvent.Kind.SCRAPE, (float) b.scrape, b.scrapeX, b.scrapeY, b.scrapeZ, 0));
		}

		if (b.brokenThisTick > 0) {
			car.events.add(new CarEvent(CarEvent.Kind.TEAR, b.brokenThisTick, b.impactX, b.impactY, b.impactZ, 0));
		}

		for (int i = 0; i < 4; i++) {
			Wheel w = sim.wheels[i];

			if (w.flat && !car.wasFlat[i]) {
				car.events.add(new CarEvent(CarEvent.Kind.BURST, 1, w.cx, w.cy, w.cz, 0));
			}

			car.wasFlat[i] = w.flat;
		}

		this.smash(a);
		this.shake(car);

		if (sim.jolt > 12 && sim.fuelLeak > 0.25 && sim.fire == 0 && Config.world().fire && this.level.getRandom().nextFloat() < sim.fuelLeak * 0.4) {
			sim.fire = 0.02;
		}
	}

	/** Breaks the blocks that gave way. */
	private void smash(Active a) {
		VoxelGrid grid = a.grid;

		if (grid.brokenCount == 0 || !Config.world().blockDamage) {
			return;
		}

		LivingEntity driver = a.car.driver();

		for (int i = 0; i < grid.brokenCount; i++) {
			int cell = grid.broken[i];
			BlockPos pos = new BlockPos(grid.cellX(cell), grid.cellY(cell), grid.cellZ(cell));

			if (driver instanceof Player p && (!p.mayBuild() || !p.mayInteract(this.level, pos))) {
				continue;
			}

			this.level.destroyBlock(pos, Config.world().blockDrops, driver == null ? a.car : driver);
		}
	}

	/** Passes a sudden stop on to the people inside. */
	private void shake(CarEntity car) {
		double jolt = car.sim.jolt;
		double harm = (jolt - 7) * 1.6 * Config.world().occupantDamage;

		if (harm < 1) {
			return;
		}

		DamageSource source = this.source(CRASH, car, null);

		for (Entity rider : List.copyOf(car.getPassengers())) {
			rider.hurtServer(this.level, source, (float) harm);
		}
	}

	private DamageSource source(ResourceKey<DamageType> type, CarEntity car, Entity culprit) {
		return new DamageSource(this.level.registryAccess().lookupOrThrow(Registries.DAMAGE_TYPE).getOrThrow(type), car, culprit);
	}

	/** Throws and hurts whoever was in the way. */
	private void fling(Island island, List<Entity> hit) {
		if (hit == null) {
			return;
		}

		CarEntity car = (CarEntity) island.cars.getFirst().owner;

		for (int i = 0; i < hit.size(); i++) {
			Obstacle o = island.obstacles.get(i);
			Entity e = hit.get(i);
			double gain = o.gain();

			if (gain < 0.15 || e.isRemoved()) {
				continue;
			}

			AABB box = e.getBoundingBox();
			Vec3 moved = new Vec3(o.x - (box.minX + box.maxX) / 2, o.y - box.minY, o.z - (box.minZ + box.maxZ) / 2);

			if (!(e instanceof Player)) {
				e.move(MoverType.SELF, moved);
			}

			e.setDeltaMovement(o.vx / 20, Math.max(e.getDeltaMovement().y, o.vy / 20), o.vz / 20);
			e.hurtMarked = true;
			double harm = (gain - 3.2) * 1.7 * Config.world().impactDamage;

			if (harm >= 1) {
				e.hurtServer(this.level, this.source(RUN_OVER, car, car.driver()), (float) harm);
			}
		}
	}

	private void burn(CarEntity car) {
		CarSim sim = car.sim;
		sim.wake();

		if (sim.submerged) {
			sim.fire = 0;
			return;
		}

		if (car.burnt) {
			// Nothing left to explode; it gutters out.
			sim.fire = Math.max(0, sim.fire - 0.0012);
			return;
		}

		sim.fire += this.level.isRainingAt(car.blockPosition().above(2)) ? -0.004 : 0.0022;
		sim.drivetrain.health = Math.min(sim.drivetrain.health, 1 - sim.fire * 0.9);

		if (sim.fire > 0.3 && car.tickCount % 10 == 0) {
			for (Entity rider : List.copyOf(car.getPassengers())) {
				rider.igniteForSeconds(3);
			}
		}

		if (sim.fire < 1) {
			sim.fire = Math.max(0, sim.fire);
			return;
		}

		car.burnt = true;
		sim.fuelLeak = 0;
		sim.drivetrain.health = 0;
		sim.drivetrain.stop();

		if (Config.world().explosions) {
			Vec3 at = car.position();
			car.ejectPassengers();
			this.level.explode(car, at.x, at.y, at.z, 3, false, Config.world().explosionsBreakBlocks ? Level.ExplosionInteraction.TNT : Level.ExplosionInteraction.NONE);
			sim.blast(sim.x - sim.fwdX * 1.2, sim.y - 0.9, sim.z - sim.fwdZ * 1.2, 26);
			car.events.add(new CarEvent(CarEvent.Kind.EXPLOSION, 1, at.x, at.y, at.z, Surface.METAL.ordinal()));
		}
	}

	// ---- Telling the players ------------------------------------------------------------------------------------

	private void publish(CarEntity car) {
		if (car.samples.isEmpty()) {
			car.samples.add(car.frame);
		}

		Collection<ServerPlayer> watchers = PlayerLookup.tracking(car);

		if (!watchers.isEmpty()) {
			CarStatus status = CarStatus.of(car.sim, car.flags());
			CarStatePayload full = this.payload(car, car.samples.toArray(new CarFrame[0]), status);
			CarStatePayload brief = null;

			for (ServerPlayer p : watchers) {
				if (!ServerPlayNetworking.canSend(p, CarStatePayload.TYPE)) {
					continue;
				}

				// Far away, one shape per tick is plenty.
				if (full.frames().length > 1 && p.distanceToSqr(car) > 72 * 72 && p.getVehicle() != car) {
					if (brief == null) {
						brief = this.payload(car, new CarFrame[] {car.samples.getLast()}, status);
					}

					ServerPlayNetworking.send(p, brief);
				} else {
					ServerPlayNetworking.send(p, full);
				}
			}
		}

		car.events.clear();
		car.samples.clear();
		car.jumped = false;
		car.statusDirty = false;
	}

	private CarStatePayload payload(CarEntity car, CarFrame[] frames, CarStatus status) {
		return new CarStatePayload(car.getId(), CarSpecs.all().indexOf(car.spec), this.level.getServer().getTickCount(), (float) timeScale, car.jumped, frames, status,
				List.copyOf(car.events));
	}

	/** Describes a car to someone who has just come into range of it. */
	static void introduce(CarEntity car, ServerPlayer player) {
		if (car.sim == null || !ServerPlayNetworking.canSend(player, CarStatePayload.TYPE)) {
			return;
		}

		car.ensurePlaced();
		CarStatus status = CarStatus.of(car.sim, car.flags());
		ServerPlayNetworking.send(player, new CarStatePayload(car.getId(), CarSpecs.all().indexOf(car.spec), player.level().getServer().getTickCount(), (float) timeScale, true,
				new CarFrame[] {car.frame}, status, List.of()));
	}

	private static int floor(double v) {
		return (int) Math.floor(v);
	}
}
