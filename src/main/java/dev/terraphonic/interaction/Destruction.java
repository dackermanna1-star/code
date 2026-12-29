package dev.terraphonic.interaction;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.ambience.Soundscape;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.entity.item.PrimedTnt;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.level.block.state.BlockState;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Watches blocks disappear. One at a time is somebody digging; many at once is something coming down,
 * and that deserves more than a dozen identical block sounds.
 */
final class Destruction {
	private record Removal(long tick, int x, int y, int z, BlockState state, Surface surface) {
	}

	/** Blocks lost within {@link #WINDOW} ticks that count as a collapse. */
	private static final int COLLAPSE = 7;
	private static final int WINDOW = 3;
	private static final int MEMORY = 24;
	private static final int MAX_REMEMBERED = 512;
	private static final double ANNOUNCED = 64;

	private final Mixer mixer;
	private final Soundscape soundscape;
	private final Deque<Removal> recent = new ArrayDeque<>();
	private long tick;
	private long lastExplosion = -100;
	private long lastCollapse = -100;
	private int pending;

	Destruction(Mixer mixer, Soundscape soundscape) {
		this.mixer = mixer;
		this.soundscape = soundscape;
	}

	void blockChanged(int x, int y, int z, BlockState before, BlockState after) {
		// Pistons and growth replace a block with another; only holes count.
		if (before.isAir() || BlockTraits.coverage(BlockTraits.of(after)) >= 2 && after.getFluidState().isEmpty()) {
			return;
		}
		if (!before.getFluidState().isEmpty() && BlockTraits.coverage(BlockTraits.of(before)) < 3) {
			return;
		}
		if (recent.size() >= MAX_REMEMBERED) {
			recent.removeFirst();
		}
		Surface surface = Surface.of(before);
		recent.addLast(new Removal(tick, x, y, z, before, surface));
		if (BlockTraits.coverage(BlockTraits.of(before)) == 3 && surface != Surface.LEAVES) {
			pending++;
		}
	}

	/** What stood here a moment ago, or null. */
	BlockState removed(BlockPos pos) {
		for (var it = recent.descendingIterator(); it.hasNext(); ) {
			Removal r = it.next();
			if (r.x == pos.getX() && r.y == pos.getY() && r.z == pos.getZ()) {
				return r.state;
			}
		}
		return null;
	}

	void tick() {
		tick++;
		while (!recent.isEmpty() && recent.getFirst().tick < tick - MEMORY) {
			recent.removeFirst();
		}
		if (pending > 0 && tick - lastCollapse > 8) {
			considerCollapse();
		}
		if (tick % WINDOW == 0) {
			pending = 0;
		}
	}

	private void considerCollapse() {
		double x = 0;
		double y = 0;
		double z = 0;
		int stone = 0;
		int wood = 0;
		int soil = 0;
		for (Removal r : recent) {
			if (r.tick < tick - WINDOW || BlockTraits.coverage(BlockTraits.of(r.state)) < 3 || r.surface == Surface.LEAVES) {
				continue;
			}
			x += r.x;
			y += r.y;
			z += r.z;
			if (r.surface == Surface.WOOD) {
				wood++;
			} else if (r.surface != null && r.surface.isSoil()) {
				soil++;
			} else {
				stone++;
			}
		}
		int total = stone + wood + soil;
		if (total < COLLAPSE) {
			return;
		}
		lastCollapse = tick;
		x = x / total + 0.5;
		y = y / total + 0.5;
		z = z / total + 0.5;
		boolean blast = tick - lastExplosion < 12;
		float size = Mth.clamp((float) (Math.log(total / 5.0) / Math.log(40)), 0.1f, 1);
		int delay = Mixer.travelTicks(Math.sqrt(mixer.ear().distanceToSqr(x, y, z))) + (blast ? 6 : 0);
		float gain = (0.45f + 0.55f * size) * (blast ? 0.7f : 1);
		SoundFamily main = wood >= stone + soil ? COLLAPSE_WOOD : COLLAPSE_STONE;
		mixer.shot(main, SoundSource.BLOCKS, x, y, z, gain * (soil > stone + wood ? 0.6f : 1), Mixer.spread(0.08f) * (1.06f - 0.14f * size), delay, Mixer.Priority.IMPORTANT);
		if (total > 24) {
			mixer.shot(COLLAPSE_RUMBLE, SoundSource.BLOCKS, x, y, z, 0.35f + 0.6f * size, Mixer.spread(0.08f), delay + 2, Mixer.Priority.IMPORTANT);
		}
		settle(x, y, z, 3 + Math.round(size * 5), stone, wood, soil, delay + 14, 2 + size * 4);
		soundscape.startle(x, y, z, 18 + 40 * size, 500);
	}

	/** The last bits trickling down after everything heavy has landed. */
	private void settle(double x, double y, double z, int pieces, int stone, int wood, int soil, int delay, double radius) {
		ThreadLocalRandom random = ThreadLocalRandom.current();
		int total = Math.max(1, stone + wood + soil);
		for (int i = 0; i < pieces; i++) {
			int pick = random.nextInt(total);
			SoundFamily family = pick < stone ? DEBRIS_STONE : pick < stone + wood ? DEBRIS_WOOD : DEBRIS_DIRT;
			mixer.shot(family, SoundSource.BLOCKS, x + (random.nextDouble() - 0.5) * 2 * radius, y - random.nextDouble() * 2, z + (random.nextDouble() - 0.5) * 2 * radius,
					(0.75f - 0.5f * i / pieces) * (0.6f + random.nextFloat() * 0.4f), Mixer.spread(0.15f), delay + i * 5 + random.nextInt(9), Mixer.Priority.TEXTURE);
		}
	}

	void explosion(double x, double y, double z, SoundSource source, float strength) {
		lastExplosion = tick;
		double distance = Math.sqrt(mixer.ear().distanceToSqr(x, y, z));
		int delay = Mixer.travelTicks(distance);
		float near = Mth.clamp((float) (1 - (distance - 16) / 48), 0, 1);
		float power = Math.min(1, 0.6f + 0.1f * strength);
		if (near > 0.02f) {
			mixer.shot(EXPLOSION_NEAR, source, x, y, z, power * near, Mixer.spread(0.08f), delay, Mixer.Priority.IMPORTANT);
		}
		if (near < 0.98f) {
			mixer.shot(EXPLOSION_FAR, source, x, y, z, power * Mth.sqrt(1 - near), Mixer.spread(0.08f), delay, Mixer.Priority.IMPORTANT);
		}
		if (distance < 40) {
			settle(x, y, z, 6, 3, 1, 3, delay + 12, 6);
		}
		soundscape.blast(x, y, z, distance);
	}

	/**
	 * Servers only announce explosions within 64 blocks. Further out the one trace is that burning TNT
	 * or a swollen creeper suddenly ceases to exist.
	 */
	void vanished(Entity entity) {
		boolean exploded = entity instanceof PrimedTnt tnt && tnt.getFuse() <= 2 || entity instanceof Creeper creeper && creeper.getSwelling(1) > 0.85f;
		if (exploded && entity.position().distanceToSqr(mixer.ear()) > ANNOUNCED * ANNOUNCED) {
			explosion(entity.getX(), entity.getY(), entity.getZ(), SoundSource.BLOCKS, 4);
		}
	}

	/** Sand, gravel and friends reaching the ground. */
	void landed(FallingBlockEntity block) {
		Surface surface = Surface.of(block.getBlockState());
		if (surface == null || surface.broken == null) {
			return;
		}
		mixer.shot(surface.broken, SoundSource.BLOCKS, block.getX(), block.getY(), block.getZ(), 0.6f, 0.85f * Mixer.spread(0.1f), 0, Mixer.Priority.TEXTURE);
	}

	void reset() {
		recent.clear();
		pending = 0;
	}
}
