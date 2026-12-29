package dev.terraphonic.interaction;

import dev.terraphonic.Terraphonic;
import dev.terraphonic.ambience.Soundscape;
import dev.terraphonic.config.TerraphonicConfig;
import dev.terraphonic.mixin.AbstractSoundInstanceAccessor;
import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.resources.sounds.AbstractSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.ItemTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/**
 * Stands at the entrance of Minecraft's sound engine and swaps its material sounds for ones built
 * from the actual block, tool, weather and distance. Anything unknown passes through untouched, so
 * other mods' sounds keep working and still get occlusion and reverb.
 */
public final class SoundRewriter {
	private static final String PLACED = "subtitles.block.generic.place";
	private static final int HIT_INTERVAL = 7;

	private final Mixer mixer;
	private final Soundscape soundscape;
	private final Footsteps footsteps;
	private final Destruction destruction;
	private boolean rewriteSteps = true;

	private long tick;
	private long lastHit = -100;
	private long lastHitPos;
	private boolean wasOnGround = true;
	private double highest;
	private ItemStack lastHeld = ItemStack.EMPTY;
	private boolean wasCrouching;

	public SoundRewriter(Mixer mixer, Soundscape soundscape) {
		this.mixer = mixer;
		this.soundscape = soundscape;
		footsteps = new Footsteps(mixer, soundscape.surroundings());
		destruction = new Destruction(mixer, soundscape);
	}

	/** Another mod already replaces footsteps. */
	public void leaveStepsAlone() {
		rewriteSteps = false;
	}

	/** @return true when the sound has been dealt with and Minecraft must not play it */
	public boolean intercept(SoundInstance sound) {
		TerraphonicConfig config = Terraphonic.config();
		Minecraft client = Minecraft.getInstance();
		if (!config.enabled || client.level == null || client.player == null || !client.isSameThread()) {
			return false;
		}
		if (!sound.getIdentifier().getNamespace().equals("minecraft") || !(sound instanceof AbstractSoundInstance)) {
			return false;
		}
		String path = sound.getIdentifier().getPath();
		// Volume and pitch getters need a resolved sound, which does not exist yet.
		float volume = ((AbstractSoundInstanceAccessor) sound).terraphonic$volume();
		float pitch = ((AbstractSoundInstanceAccessor) sound).terraphonic$pitch();
		switch (path) {
			case "weather.rain", "weather.rain.above", "block.water.ambient", "block.lava.ambient", "block.lava.pop", "block.fire.ambient", "block.campfire.crackle",
					"block.furnace.fire_crackle", "block.smoker.smoke", "block.blastfurnace.fire_crackle" -> {
				return true; // the soundscape has its own, continuous versions
			}
			case "ambient.cave" -> {
				return !config.vanillaCaveSounds;
			}
			case "entity.lightning_bolt.thunder" -> {
				soundscape.lightning(new Vec3(sound.getX(), sound.getY(), sound.getZ()));
				return true;
			}
			case "entity.lightning_bolt.impact" -> {
				return true; // part of the close thunder recordings
			}
			case "entity.generic.explode" -> {
				destruction.explosion(sound.getX(), sound.getY(), sound.getZ(), sound.getSource(), volume);
				return true;
			}
			case "block.pointed_dripstone.drip_water" -> {
				mixer.shot(DRIP_CAVE, SoundSource.BLOCKS, sound.getX(), sound.getY(), sound.getZ(), 0.8f, Mixer.spread(0.08f), 0, Mixer.Priority.NORMAL);
				return true;
			}
			default -> {
			}
		}
		if (!path.startsWith("block.")) {
			return false;
		}
		int dot = path.indexOf('.', 6);
		if (dot < 0) {
			return false;
		}
		String type = path.substring(6, dot);
		return switch (path.substring(dot + 1)) {
			case "step" -> rewriteSteps && step(client.level, type, sound, volume, pitch);
			case "fall" -> rewriteSteps && heavyLanding(client.level, type, sound);
			case "hit" -> hit(client, type, sound, pitch / 0.5f);
			case "break" -> broken(client.level, type, sound, pitch / 0.8f);
			case "place" -> placed(client.level, type, sound, pitch / 0.8f);
			default -> false;
		};
	}

	private boolean step(ClientLevel level, String type, SoundInstance sound, float volume, float pitch) {
		return footsteps.step(level, type, sound.getSource(), sound.getX(), sound.getY(), sound.getZ(), Mth.clamp(volume / 0.15f, 0.2f, 1.4f), pitch);
	}

	/** Landings are handled as movement, see {@link #tick}; here only other people's need a voice. */
	private boolean heavyLanding(ClientLevel level, String type, SoundInstance sound) {
		LocalPlayer me = Minecraft.getInstance().player;
		if (me.distanceToSqr(sound.getX(), sound.getY(), sound.getZ()) < 1) {
			return Surface.of(type, null) != null;
		}
		return footsteps.step(level, type, sound.getSource(), sound.getX(), sound.getY(), sound.getZ(), 1.4f, 0.85f);
	}

	// ---- mining and building ----------------------------------------------------------------

	private boolean hit(Minecraft client, String type, SoundInstance sound, float pitch) {
		BlockPos pos = BlockPos.containing(sound.getX(), sound.getY(), sound.getZ());
		Surface surface = Surface.of(type, client.level.getBlockState(pos));
		if (surface == null || surface.dig == null) {
			return false;
		}
		long packed = pos.asLong();
		if (tick - lastHit < HIT_INTERVAL && packed == lastHitPos) {
			return true; // a swing takes longer than Minecraft's four ticks
		}
		lastHit = tick;
		lastHitPos = packed;
		ItemStack tool = client.player.getMainHandItem();
		boolean right = switch (surface) {
			case STONE -> tool.is(ItemTags.PICKAXES);
			case WOOD -> tool.is(ItemTags.AXES);
			default -> true;
		};
		ThreadLocalRandom random = ThreadLocalRandom.current();
		// From the struck face, not the block's centre: it is only an arm's length away.
		Vec3 face = client.player.getEyePosition().subtract(sound.getX(), sound.getY(), sound.getZ()).normalize().scale(0.55);
		double x = sound.getX() + face.x;
		double y = sound.getY() + face.y;
		double z = sound.getZ() + face.z;
		int stage = client.gameMode == null ? 0 : Math.max(0, client.gameMode.getDestroyStage());
		if (right) {
			// Cracks open up: each blow sounds a little duller than the last.
			mixer.shot(surface.dig, SoundSource.BLOCKS, x, y, z, 0.48f * Mixer.spread(0.18f), pitch * (1.04f - 0.012f * stage) * Mixer.spread(0.06f), 0, Mixer.Priority.NORMAL);
		} else {
			mixer.shot(surface.step, SoundSource.BLOCKS, x, y, z, 0.42f * Mixer.spread(0.18f), pitch * 0.8f * Mixer.spread(0.08f), 0, Mixer.Priority.NORMAL, "subtitles.block.generic.hit");
		}
		if (surface.debris != null && right && random.nextFloat() < 0.25f + 0.06f * stage) {
			mixer.shot(surface.debris, SoundSource.BLOCKS, x, y - 0.6, z, 0.14f + 0.025f * stage + random.nextFloat() * 0.1f, 1.1f * Mixer.spread(0.12f), 3 + random.nextInt(4), Mixer.Priority.TEXTURE);
		}
		return true;
	}

	private boolean broken(ClientLevel level, String type, SoundInstance sound, float pitch) {
		BlockPos pos = BlockPos.containing(sound.getX(), sound.getY(), sound.getZ());
		BlockState state = destruction.removed(pos);
		Surface surface = Surface.of(type, state != null ? state : level.getBlockState(pos));
		if (surface == null || surface.broken == null) {
			return false;
		}
		float gain = surface == Surface.PLANT ? 0.4f : 0.75f;
		mixer.shot(surface.broken, SoundSource.BLOCKS, sound.getX(), sound.getY(), sound.getZ(), gain * Mixer.spread(0.12f), pitch * Mixer.spread(0.08f) * (surface == Surface.PLANT ? 1.15f : 1), 0, Mixer.Priority.NORMAL);
		if (surface.debris != null) {
			ThreadLocalRandom random = ThreadLocalRandom.current();
			double floor = drop(level, pos);
			mixer.shot(surface.debris, SoundSource.BLOCKS, sound.getX(), floor, sound.getZ(), 0.3f + random.nextFloat() * 0.2f, Mixer.spread(0.12f),
					3 + (int) Math.round(Math.sqrt(Math.max(0, sound.getY() - floor) / 4.9) * 20), Mixer.Priority.TEXTURE);
		}
		return true;
	}

	/** Where rubble from this block ends up. */
	private static double drop(ClientLevel level, BlockPos from) {
		BlockPos.MutableBlockPos pos = from.mutable().move(0, -1, 0);
		int fall = 0;
		while (fall < 12 && level.getBlockState(pos).getCollisionShape(level, pos).isEmpty()) {
			pos.move(0, -1, 0);
			fall++;
		}
		return pos.getY() + 1.1;
	}

	private boolean placed(ClientLevel level, String type, SoundInstance sound, float pitch) {
		BlockPos pos = BlockPos.containing(sound.getX(), sound.getY(), sound.getZ());
		Surface surface = Surface.of(type, level.getBlockState(pos));
		if (surface == null || surface.step == null || surface == Surface.METAL) {
			return false;
		}
		SoundFamily body = surface.isSoil() ? DIG_SOIL : surface.step;
		double x = sound.getX();
		double y = sound.getY();
		double z = sound.getZ();
		mixer.shot(body, SoundSource.BLOCKS, x, y, z, 0.7f * Mixer.spread(0.12f), pitch * 0.86f * Mixer.spread(0.07f), 0, Mixer.Priority.NORMAL, PLACED);
		if (surface == Surface.STONE) {
			mixer.shot(DEBRIS_STONE, SoundSource.BLOCKS, x, y - 0.4, z, 0.22f, 1.2f * Mixer.spread(0.1f), 1, Mixer.Priority.TEXTURE); // grit under the new block
		} else if (surface == Surface.WOOD) {
			mixer.shot(STEP_WOOD, SoundSource.BLOCKS, x, y, z, 0.35f, 1.15f * Mixer.spread(0.07f), 2, Mixer.Priority.TEXTURE, PLACED); // settles with a second knock
		}
		return true;
	}

	// ---- movement ---------------------------------------------------------------------------

	public void tick(LocalPlayer player, ClientLevel level) {
		tick++;
		destruction.tick();
		boolean onGround = player.onGround();
		if (onGround) {
			double height = highest - player.getY();
			if (!wasOnGround && height > 0.45 && height < 200 && !player.isSpectator() && rewriteSteps) {
				footsteps.land(level, player, (float) height);
			}
			highest = player.getY();
		} else if (player.isInWater() || player.onClimbable() || player.getAbilities().flying || player.isFallFlying() || player.isPassenger()) {
			highest = player.getY();
		} else {
			highest = Math.max(highest, player.getY());
		}
		wasOnGround = onGround;

		if (player.isCrouching() != wasCrouching) {
			wasCrouching = !wasCrouching;
			Gear.move(mixer, player, 0.8f);
		}
		ItemStack held = player.getMainHandItem();
		if (!ItemStack.isSameItem(held, lastHeld)) {
			lastHeld = held.copy();
			SoundFamily family = !held.isEmpty() && held.isDamageableItem() ? GEAR_LEATHER : GEAR_CLOTH; // a tool leaves its loop, anything else the bag
			mixer.shot(family, SoundSource.PLAYERS, player.getX(), player.getY() + 1, player.getZ(), 0.2f, Mixer.spread(0.1f), 0, Mixer.Priority.TEXTURE);
		}
	}

	public void blockChanged(int x, int y, int z, BlockState before, BlockState after) {
		destruction.blockChanged(x, y, z, before, after);
	}

	/** An entity left the world for good. */
	public void vanished(Entity entity) {
		if (entity instanceof FallingBlockEntity block && block.tickCount > 2) {
			destruction.landed(block);
		} else {
			destruction.vanished(entity);
		}
	}

	public void reset() {
		destruction.reset();
		wasOnGround = true;
		lastHeld = ItemStack.EMPTY;
	}
}
