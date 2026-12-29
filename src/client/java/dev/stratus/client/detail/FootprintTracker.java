package dev.stratus.client.detail;

import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherSnapshot;
import dev.stratus.client.surface.BlockTraits;
import dev.stratus.client.surface.SurfaceKind;
import dev.stratus.client.surface.SurfaceMap;
import it.unimi.dsi.fastutil.ints.Int2ObjectMap;
import it.unimi.dsi.fastutil.ints.Int2ObjectOpenHashMap;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/**
 * Remembers where players recently walked on ground that takes a print: mud, sand, snow, and hard floors stepped on
 * with wet soles. Prints live in a fixed-size ring buffer, so the cost has an upper bound regardless of player count.
 */
public final class FootprintTracker {
	private static final int CAPACITY = 128;
	private static final float STRIDE = 0.72F;
	private static final double MAX_DISTANCE_SQR = 32.0 * 32.0;
	private static final int MUD_LIFE = 1200;
	private static final int SNOW_LIFE = 2000;
	private static final int SAND_LIFE = 900;
	private static final int WET_LIFE = 260;

	private final Print[] prints = new Print[CAPACITY];
	private final Int2ObjectMap<Walker> walkers = new Int2ObjectOpenHashMap<>();
	private int next;
	private int alive;
	private long clock;

	public void reset() {
		java.util.Arrays.fill(this.prints, null);
		this.walkers.clear();
		this.alive = 0;
	}

	public boolean isEmpty() {
		return this.alive == 0;
	}

	public void tick(ClientLevel level, Vec3 camera, WeatherSnapshot weather, SurfaceMap map) {
		this.clock++;
		this.expire(weather, map);
		if (!StratusConfig.get().footprints) {
			return;
		}

		for (AbstractClientPlayer player : level.players()) {
			if (player.position().distanceToSqr(camera) < MAX_DISTANCE_SQR) {
				this.follow(level, player, weather, map);
			}
		}

		if (this.clock % 200L == 0L) {
			this.walkers.int2ObjectEntrySet().removeIf(entry -> level.getEntity(entry.getIntKey()) == null);
		}
	}

	private void expire(WeatherSnapshot weather, SurfaceMap map) {
		float falling = weather.get(Signal.PRECIPITATION);
		int count = 0;
		for (int i = 0; i < CAPACITY; i++) {
			Print print = this.prints[i];
			if (print == null) {
				continue;
			}

			// Falling rain and snow fill exposed prints; wind levels the ones in sand.
			boolean exposed = map.topHeight(Mth.floor(print.x), Mth.floor(print.z)) <= print.y + 0.6;
			print.age += 1.0F + (exposed ? falling * 3.0F : 0.0F);
			if (print.age >= print.life) {
				this.prints[i] = null;
			} else {
				count++;
			}
		}

		this.alive = count;
	}

	private void follow(ClientLevel level, AbstractClientPlayer player, WeatherSnapshot weather, SurfaceMap map) {
		Walker walker = this.walkers.computeIfAbsent(player.getId(), id -> new Walker(player.position()));
		if (!player.onGround() || player.isSpectator() || player.isInvisible() || player.isPassenger() || player.isInWater()) {
			walker.last = player.position();
			return;
		}

		Vec3 moved = player.position().subtract(walker.last);
		double distance = moved.horizontalDistance();
		if (distance < STRIDE) {
			return;
		}

		walker.last = player.position();
		if (distance > STRIDE * 4.0F) {
			return;
		}

		walker.left = !walker.left;
		double side = walker.left ? -0.14 : 0.14;
		double dx = moved.x / distance;
		double dz = moved.z / distance;
		double x = player.getX() - dz * side;
		double z = player.getZ() + dx * side;
		double y = player.getY();
		BlockPos ground = BlockPos.containing(x, y - 0.05, z);
		BlockState state = level.getBlockState(ground);
		// A print must not hang over an edge.
		if (state.isAir() || level.getBlockState(BlockPos.containing(x + dx * 0.25, y - 0.05, z + dz * 0.25)).isAir()
				|| level.getBlockState(BlockPos.containing(x - dx * 0.25, y - 0.05, z - dz * 0.25)).isAir()
				|| !state.isFaceSturdy(level, ground, Direction.UP) && !state.is(BlockTags.SNOW)) {
			return;
		}

		// Mud and snow are drawn higher than the height at which they carry a player.
		double surface = ground.getY() + state.getShape(level, ground).max(Direction.Axis.Y);
		this.step(walker, state, weather, map, x, surface, z, (float) Math.atan2(-dx, dz));
	}

	private void step(Walker walker, BlockState state, WeatherSnapshot weather, SurfaceMap map, double x, double y, double z, float yaw) {
		boolean exposed = map.topHeight(Mth.floor(x), Mth.floor(z)) <= y + 0.6;
		float wetness = exposed ? weather.get(Signal.WETNESS) : 0.0F;
		SurfaceKind kind = SurfaceKind.byIndex(BlockTraits.surface(BlockTraits.of(state)));
		if (state.is(BlockTags.SNOW)) {
			this.add(x, y, z, yaw, 0x8FA3BC, 0.42F, SNOW_LIFE);
			walker.soles = Math.min(walker.soles + 0.1F, 0.6F);
		} else if (exposed && weather.get(Signal.SNOW_COVER) > 0.5F && StratusConfig.get().snowDusting) {
			this.add(x, y, z, yaw, 0x8FA3BC, 0.36F, SNOW_LIFE);
			walker.soles = Math.min(walker.soles + 0.1F, 0.6F);
		} else if (kind == SurfaceKind.SAND) {
			this.add(x, y, z, yaw, 0x5C4A2C, 0.24F + 0.2F * wetness, SAND_LIFE);
			walker.soles *= 0.5F;
		} else if (kind == SurfaceKind.SOIL && wetness > 0.35F) {
			this.add(x, y, z, yaw, 0x1E140A, 0.22F + 0.42F * exposedMud(weather, wetness), MUD_LIFE);
			walker.soles = Math.max(walker.soles, wetness);
		} else if (wetness > 0.35F) {
			// Prints are invisible on ground that is already wet, but the soles carry the water inside.
			walker.soles = Math.max(walker.soles, wetness);
		} else if (walker.soles > 0.08F) {
			if (kind == SurfaceKind.STONE || kind == SurfaceKind.POROUS || kind == SurfaceKind.SMOOTH) {
				this.add(x, y, z, yaw, 0x0A0C10, 0.34F * walker.soles, WET_LIFE);
			}

			walker.soles *= 0.86F;
		}
	}

	private static float exposedMud(WeatherSnapshot weather, float wetness) {
		return Math.max(weather.get(Signal.MUD), wetness * 0.35F);
	}

	private void add(double x, double y, double z, float yaw, int color, float alpha, int life) {
		this.prints[this.next] = new Print(x, y, z, yaw, color, alpha, life);
		this.next = (this.next + 1) % CAPACITY;
		this.alive++;
	}

	public void forEach(float partialTick, Sink sink) {
		for (Print print : this.prints) {
			if (print != null) {
				float remaining = 1.0F - Math.min((print.age + partialTick) / print.life, 1.0F);
				sink.accept(print.x, print.y, print.z, print.yaw, 0.21F, print.color, print.alpha * Math.min(remaining * 2.5F, 1.0F));
			}
		}
	}

	@FunctionalInterface
	public interface Sink {
		void accept(double x, double y, double z, float yaw, float size, int color, float alpha);
	}

	private static final class Walker {
		private Vec3 last;
		private boolean left;
		/** How much water the soles carry, 0 to 1. */
		private float soles;

		private Walker(Vec3 start) {
			this.last = start;
		}
	}

	private static final class Print {
		private final double x;
		private final double y;
		private final double z;
		private final float yaw;
		private final int color;
		private final float alpha;
		private final int life;
		private float age;

		private Print(double x, double y, double z, float yaw, int color, float alpha, int life) {
			this.x = x;
			this.y = y;
			this.z = z;
			this.yaw = yaw;
			this.color = color;
			this.alpha = alpha;
			this.life = life;
		}
	}
}
