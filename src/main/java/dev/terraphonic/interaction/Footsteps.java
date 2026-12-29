package dev.terraphonic.interaction;

import dev.terraphonic.acoustics.BlockTraits;
import dev.terraphonic.ambience.Habitat;
import dev.terraphonic.ambience.Surroundings;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/** Builds each footfall from the ground, its wetness, whatever grows on it and what the walker wears. */
final class Footsteps {
	/** Steps repeat all day long: they sit a few decibels above Minecraft's own and well below everything else. */
	private static final float LEVEL = 0.25f;

	private final Mixer mixer;
	private final Surroundings world;

	Footsteps(Mixer mixer, Surroundings world) {
		this.mixer = mixer;
		this.world = world;
	}

	/**
	 * @param strength 1 for the vanilla step volume
	 * @param pitch    the vanilla pitch, which already carries material hints such as anvils
	 * @return false to let the vanilla sound play
	 */
	boolean step(ClientLevel level, String type, SoundSource source, double x, double y, double z, float strength, float pitch) {
		BlockPos feet = BlockPos.containing(x, y + 0.05, z);
		BlockState inside = level.getBlockState(feet);
		// Snow layers, carpets and leaf litter are walked on; grass and flowers are walked through.
		Surface layer = inside.isAir() ? null : Surface.of(inside);
		boolean covered = layer != null && layer.step != null && inside.getSoundType().getStepSound().location().getPath().equals("block." + type + ".step");
		BlockState ground = covered ? inside : level.getBlockState(BlockPos.containing(x, y - 0.2, z));
		Player walker = source == SoundSource.PLAYERS ? walker(level, x, y, z) : null;
		float effort = walker == null ? 0.8f : walker.isSprinting() ? 1.2f : walker.isCrouching() ? 0.45f : 0.9f;
		float gain = strength * effort;

		if (inside.getFluidState().is(FluidTags.WATER)) {
			float depth = inside.getFluidState().getHeight(level, feet);
			boolean chest = level.getFluidState(feet.above()).is(FluidTags.WATER);
			play(STEP_WATER, source, x, y + depth, z, gain * (chest ? 0.7f : 0.75f + 0.25f * depth), chest ? 0.85f : 1.06f - 0.12f * depth, Mixer.Priority.NORMAL);
			wear(walker, effort * 0.7f);
			return true;
		}
		Surface surface = Surface.of(type, ground);
		if (surface == null || surface.step == null) {
			wear(walker, effort);
			return false;
		}
		surface(level, surface, source, x, y, z, gain, pitch, feet);
		if (inside != ground && BlockTraits.feature(BlockTraits.of(inside)) == BlockTraits.FEATURE_GRASS) {
			play(world.wetness > 0.35f ? STEP_GRASS_WET : STEP_GRASS, source, x, y + 0.4, z, gain * 0.55f, 1.12f, Mixer.Priority.TEXTURE); // brushing through stalks
		}
		if ((surface == Surface.GRASS || surface == Surface.LEAVES || surface == Surface.DIRT) && wooded() && ThreadLocalRandom.current().nextFloat() < 0.022f * effort) {
			play(STEP_TWIG, source, x, y, z, gain * (0.45f + ThreadLocalRandom.current().nextFloat() * 0.4f), 1, Mixer.Priority.NORMAL);
		}
		wear(walker, effort);
		return true;
	}

	/** The ground itself, wet or dry. */
	private void surface(ClientLevel level, Surface surface, SoundSource source, double x, double y, double z, float gain, float pitch, BlockPos feet) {
		SoundFamily family = surface.step;
		float wet = exposed(level, feet) ? world.wetness : 0;
		float tone = Mth.clamp(pitch, 0.6f, 1.5f);
		if (surface == Surface.GRASS && wet > 0.25f) {
			family = STEP_GRASS_WET;
		} else if (surface == Surface.DIRT && wet > 0.5f) {
			family = STEP_MUD;
		}
		play(family, source, x, y, z, gain, tone, Mixer.Priority.NORMAL);
		if (wet > 0.45f && (surface == Surface.STONE || surface == Surface.WOOD || surface == Surface.METAL || surface == Surface.GRAVEL)) {
			play(STEP_WATER, source, x, y, z, gain * 0.35f * wet, 1.25f, Mixer.Priority.TEXTURE); // a film of water on hard ground
		}
	}

	/** A jump or drop ending on both feet. */
	void land(ClientLevel level, Player player, float height) {
		double x = player.getX();
		double y = player.getY();
		double z = player.getZ();
		BlockPos feet = BlockPos.containing(x, y + 0.05, z);
		if (level.getFluidState(feet).is(FluidTags.WATER)) {
			return; // the splash speaks for itself
		}
		BlockState inside = level.getBlockState(feet);
		Surface surface = inside.isAir() ? null : Surface.of(inside);
		if (surface == null || surface.step == null) {
			BlockState below = level.getBlockState(BlockPos.containing(x, y - 0.2, z));
			surface = below.isAir() ? null : Surface.of(below);
		}
		float force = Mth.clamp(0.55f + height * 0.22f, 0.6f, 1.6f);
		if (surface != null && surface.step != null) {
			surface(level, surface, player.getSoundSource(), x, y, z, force, 0.9f - 0.03f * Math.min(height, 5), feet);
			if (height > 3 && surface.debris != null) {
				play(surface.debris, player.getSoundSource(), x, y, z, Math.min(0.8f, height * 0.09f), 1.05f, Mixer.Priority.TEXTURE);
			}
		}
		Gear.move(mixer, player, Math.min(2, 0.8f + height * 0.25f));
	}

	private boolean wooded() {
		return world.habitat == Habitat.FOREST || world.habitat == Habitat.TAIGA || world.habitat == Habitat.JUNGLE || world.habitat == Habitat.SWAMP;
	}

	private void wear(Player walker, float effort) {
		if (walker != null) {
			Gear.move(mixer, walker, effort);
		}
	}

	private void play(SoundFamily family, SoundSource source, double x, double y, double z, float gain, float pitch, Mixer.Priority priority) {
		mixer.shot(family, source, x, y, z, LEVEL * gain * Mixer.spread(0.14f), pitch * Mixer.spread(0.07f), 0, priority);
	}

	static boolean exposed(ClientLevel level, BlockPos feet) {
		return level.getHeight(Heightmap.Types.MOTION_BLOCKING, feet.getX(), feet.getZ()) <= feet.getY() + 1;
	}

	private static Player walker(ClientLevel level, double x, double y, double z) {
		for (Player player : level.players()) {
			if (player.distanceToSqr(x, y, z) < 1.5) {
				return player;
			}
		}
		return null;
	}
}
