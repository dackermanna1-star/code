package dev.terraphonic.ambience;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.acoustics.Material;
import dev.terraphonic.sound.Bed;
import dev.terraphonic.sound.EmitterPool;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.level.block.state.BlockState;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Rain is heard where it lands. Columns around the listener are sampled continuously; the surfaces
 * they end on are grouped by material and by direction, and each noticeable group gets a voice at
 * its centre. Step under a tin roof and the drumming is above you, the hiss of the wood beyond.
 */
public final class RainSystem implements SoundscapeSystem {
	private static final SoundFamily[] SURFACES = {RAIN_LEAVES, RAIN_SOIL, RAIN_STONE, RAIN_WOOD, RAIN_METAL, RAIN_GLASS, RAIN_WATER};
	private static final int SECTORS = 3;
	private static final int MEMORY = 144;

	private final EmitterPool voices;
	private final Bed wash;
	private final double[] sampleX = new double[MEMORY];
	private final double[] sampleY = new double[MEMORY];
	private final double[] sampleZ = new double[MEMORY];
	private final byte[] sampleSurface = new byte[MEMORY];
	private int cursor;
	private int filled;

	public RainSystem(Mixer mixer) {
		voices = new EmitterPool(mixer, 2);
		wash = new Bed(mixer, RAIN_WASH, 4);
	}

	@Override
	public void tick(Surroundings world) {
		boolean falling = world.rain > 0.02f && !world.snowing;
		float intensity = falling ? world.rain * (0.62f + 0.38f * world.thunder) : 0;
		wash.set(intensity * world.outdoors * (0.4f + 0.35f * world.thunder) * (world.submerged ? 0.2f : 1), world.outdoorsBright, 0.97f + 0.05f * world.thunder);
		if (!falling) {
			filled = 0;
			voices.commit(0);
			return;
		}
		for (int i = 0; i < 4; i++) {
			sample(world);
		}
		if (world.tick % 6 != 0) {
			return;
		}
		double[] weight = new double[SURFACES.length * SECTORS];
		double[] sumX = new double[weight.length];
		double[] sumY = new double[weight.length];
		double[] sumZ = new double[weight.length];
		for (int i = 0; i < filled; i++) {
			double dx = sampleX[i] - world.ear.x;
			double dy = sampleY[i] - world.ear.y;
			double dz = sampleZ[i] - world.ear.z;
			double w = 1 / (6 + dx * dx + dy * dy * 0.7 + dz * dz);
			int sector = Math.min(SECTORS - 1, (int) ((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI) * SECTORS));
			int slot = sampleSurface[i] * SECTORS + sector;
			weight[slot] += w;
			sumX[slot] += w * sampleX[i];
			sumY[slot] += w * sampleY[i];
			sumZ[slot] += w * sampleZ[i];
		}
		double reference = 0.035 * MEMORY / 12; // what an even spread of open ground adds up to per slot
		for (int slot = 0; slot < weight.length; slot++) {
			double share = weight[slot] * MEMORY / Math.max(MEMORY / 3.0, filled) / reference;
			if (share < 0.05) {
				continue;
			}
			float gain = (float) Math.min(1, Math.sqrt(share)) * intensity * (world.submerged ? 0.25f : 1);
			voices.offer(slot, SURFACES[slot / SECTORS], sumX[slot] / weight[slot], sumY[slot] / weight[slot] + 0.2, sumZ[slot] / weight[slot], gain,
					0.95f + 0.08f * world.thunder + 0.02f * (slot % SECTORS));
		}
		voices.commit(Math.max(3, world.config.environmentalDetail.loops / 4));
	}

	private void sample(Surroundings world) {
		ThreadLocalRandom random = ThreadLocalRandom.current();
		double angle = random.nextDouble() * Math.PI * 2;
		double radius = 14 * Math.sqrt(random.nextDouble());
		int x = Mth.floor(world.ear.x + Math.cos(angle) * radius);
		int z = Mth.floor(world.ear.z + Math.sin(angle) * radius);
		int top = world.surface(x, z);
		if (Math.abs(top - world.ear.y) > 26) {
			return;
		}
		byte surface = classify(world, x, top, z);
		if (surface < 0) {
			return;
		}
		sampleX[cursor] = x + 0.5;
		sampleY[cursor] = top;
		sampleZ[cursor] = z + 0.5;
		sampleSurface[cursor] = surface;
		cursor = (cursor + 1) % MEMORY;
		filled = Math.min(MEMORY, filled + 1);
	}

	/** Index into {@link #SURFACES}, or -1 where rain lands without a sound. */
	private static byte classify(Surroundings world, int x, int top, int z) {
		BlockPos pos = new BlockPos(x, top - 1, z);
		BlockState state = world.level.getBlockState(pos);
		if (state.isAir()) {
			return -1;
		}
		Material material = state.getFluidState().isEmpty() ? BlockTraits.materialOf(state) : BlockTraits.material(BlockTraits.of(state));
		return switch (material) {
			case FOLIAGE -> 0;
			case SOIL, SAND, CLOTH -> 1;
			case STONE, ICE -> 2;
			case WOOD -> 3;
			case METAL -> 4;
			case GLASS -> 5;
			case WATER -> 6;
			default -> -1; // snow swallows it, lava eats it
		};
	}

	@Override
	public void reset() {
		voices.releaseAll();
		wash.release();
		filled = 0;
	}
}
