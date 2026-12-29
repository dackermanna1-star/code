package dev.hearthwild.client;

import dev.hearthwild.HearthwildConfig;
import dev.hearthwild.HwSounds;
import dev.hearthwild.block.HwBlocks;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;

/**
 * Sound of the place: wind in the leaves, over open ground and through reeds, birds by day, crickets and frogs by night,
 * and groaning metal and dripping water in ruins. It listens to the blocks around the player rather than to biomes, so a
 * garden rustles and a derelict hall creaks wherever they stand. Sixty random blocks are sampled per second.
 */
final class Soundscape {
	private static final int SAMPLES = 3;
	private static final float MEMORY = 0.985F;

	private static float leaves, reeds, water, metal, ruin, flowers;
	private static float openness;
	private static Loop leafLoop, windLoop, hollowLoop, cricketLoop;
	private static ClientLevel current;

	private Soundscape() {
	}

	static void tick(Minecraft mc) {
		ClientLevel level = mc.level;
		float volume = (float) HearthwildConfig.get().ambienceVolume;
		if (level != current) {
			current = level;
			leafLoop = windLoop = hollowLoop = cricketLoop = null;
			leaves = reeds = water = metal = ruin = flowers = 0;
		}
		if (level == null || mc.player == null || volume <= 0 || mc.isPaused() || level.dimension() != Level.OVERWORLD) {
			return;
		}
		RandomSource r = level.random;
		BlockPos ear = BlockPos.containing(mc.player.getEyePosition());
		for (int i = 0; i < SAMPLES; i++) {
			BlockPos p = ear.offset(r.nextInt(25) - 12, r.nextInt(17) - 5, r.nextInt(25) - 12);
			sample(level.getBlockState(p));
		}
		float sky = level.getBrightness(LightLayer.SKY, ear) / 15F;
		float height = Mth.clamp((ear.getY() - level.getHeight(Heightmap.Types.MOTION_BLOCKING, ear.getX(), ear.getZ()) + 4) / 8F, 0, 1);
		openness += (sky * (0.6F + 0.4F * height) - openness) * 0.05F;
		boolean underwater = mc.player.isUnderWater();
		float wind = Weather.wind() * (float) Math.min(1.5, HearthwildConfig.get().windStrength);
		float day = daylight(level), dry = 1 - level.getRainLevel(1);
		float calm = underwater ? 0 : volume;

		leafLoop = loop(mc, leafLoop, HwSounds.LEAVES, calm * Mth.clamp((leaves + reeds * 1.5F) * 7, 0, 1) * (0.15F + wind) * openness, 0.9F + 0.2F * wind);
		windLoop = loop(mc, windLoop, HwSounds.WIND, calm * wind * openness * openness * Mth.clamp((ear.getY() - 60) / 90F, 0.12F, 0.9F), 0.85F + 0.3F * wind);
		hollowLoop = loop(mc, hollowLoop, HwSounds.HOLLOW, calm * Mth.clamp(ruin * 5, 0, 1) * (1 - openness) * 0.5F, 1);
		cricketLoop = loop(mc, cricketLoop, HwSounds.CRICKETS, calm * (1 - day) * dry * openness * Mth.clamp((leaves + flowers * 4 + reeds) * 6, 0, 1) * warmth(level, ear) * 0.35F, 1);

		if (underwater) {
			return;
		}
		if (day > 0.4F && r.nextFloat() < 0.012F * Mth.clamp(leaves * 8, 0, 1) * dry * openness) {
			once(mc, HwSounds.BIRD, ear, r, 18, 0.5F * volume, 0.85F + r.nextFloat() * 0.35F);
		}
		if (day < 0.3F && r.nextFloat() < 0.012F * Mth.clamp((reeds * 20 + water * 3) * 1.2F, 0, 1) * openness * warmth(level, ear)) {
			once(mc, HwSounds.FROG, ear, r, 14, 0.4F * volume, 0.8F + r.nextFloat() * 0.4F);
		}
		if (r.nextFloat() < 0.004F * Mth.clamp(metal * 14, 0, 1) * (0.3F + 1.4F * wind)) {
			once(mc, HwSounds.CREAK, ear, r, 12, 0.35F * volume, 0.7F + r.nextFloat() * 0.5F);
		}
		if (r.nextFloat() < 0.008F * Mth.clamp(ruin * 8, 0, 1) * (1 - openness)) {
			once(mc, HwSounds.DRIP, ear, r, 9, 0.4F * volume, 0.8F + r.nextFloat() * 0.5F);
		}
	}

	private static void sample(BlockState s) {
		leaves *= MEMORY;
		reeds *= MEMORY;
		water *= MEMORY;
		metal *= MEMORY;
		ruin *= MEMORY;
		flowers *= MEMORY;
		float w = 1 - MEMORY;
		if (s.isAir()) {
			return;
		}
		if (s.getBlock() instanceof LeavesBlock) {
			leaves += w;
		} else if (!s.getFluidState().isEmpty()) {
			water += w;
		} else {
			String id = BuiltInRegistries.BLOCK.getKey(s.getBlock()).getPath();
			if (id.endsWith("reed") || id.equals("cattail") || id.equals("sugar_cane") || id.equals("sedge")) {
				reeds += w;
			} else if (id.contains("grass") && !id.contains("block") || HwBlocks.isPlant(s.getBlock())) {
				flowers += w;
			} else if (id.contains("rust") || id.contains("steel") || id.contains("corrugated") || id.contains("girder") || id.contains("catwalk")) {
				metal += w;
				ruin += w;
			} else if (id.contains("cracked") || id.contains("stained") || id.contains("rubble") || id.contains("peeling") || id.contains("grimy") || id.contains("broken")) {
				ruin += w;
			}
		}
	}

	private static float daylight(ClientLevel level) {
		long t = level.getDayTime() % 24000;
		float a = (float) Math.sin(t / 24000.0 * Math.PI * 2);
		return Mth.clamp(a * 4 + 0.6F, 0, 1);
	}

	private static float warmth(ClientLevel level, BlockPos p) {
		return Mth.clamp((level.getBiome(p).value().getBaseTemperature() - 0.25F) * 4, 0, 1);
	}

	private static void once(Minecraft mc, SoundEvent e, BlockPos ear, RandomSource r, int distance, float volume, float pitch) {
		double a = r.nextDouble() * Math.PI * 2;
		mc.getSoundManager().play(new SimpleSoundInstance(e, SoundSource.AMBIENT, volume, pitch, r, ear.getX() + Math.cos(a) * distance, ear.getY() + 3 + r.nextInt(5), ear.getZ() + Math.sin(a) * distance));
	}

	private static Loop loop(Minecraft mc, Loop l, SoundEvent e, float volume, float pitch) {
		if (l == null || l.isStopped()) {
			if (volume < 0.02F) {
				return null;
			}
			l = new Loop(e);
			mc.getSoundManager().play(l);
		}
		l.aim = Mth.clamp(volume, 0, 1);
		l.pitchAim = pitch;
		return l;
	}

	/** Follows the listener and glides between volumes; ends itself after staying silent for a while. */
	private static final class Loop extends AbstractTickableSoundInstance {
		float aim, pitchAim = 1;
		int silent;

		Loop(SoundEvent e) {
			super(e, SoundSource.AMBIENT, SoundInstance.createUnseededRandom());
			looping = true;
			delay = 0;
			volume = 0.001F;
			relative = true;
			attenuation = Attenuation.NONE;
		}

		@Override
		public boolean canStartSilent() {
			return true;
		}

		@Override
		public void tick() {
			volume += Mth.clamp(aim - volume, -0.012F, 0.012F);
			pitch += (pitchAim - pitch) * 0.02F;
			silent = volume < 0.005F ? silent + 1 : 0;
			if (silent > 200) {
				stop();
			}
		}
	}
}
