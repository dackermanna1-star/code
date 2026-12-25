package dev.arcadecraft.client.game;

import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.machine.MachineLayout;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.registry.ModSounds;
import dev.arcadecraft.sim.Cue;
import dev.arcadecraft.sim.HoopsSim;
import dev.arcadecraft.sim.SimEvent;
import dev.arcadecraft.sim.WhackSim;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.util.Util;
import net.minecraft.world.phys.Vec3;

/** Turns simulation cues into sounds, particles and floating score text. */
final class CueEffects {
	private static final int GOLD = 0xFFFFD84A;
	private static final int WHITE = 0xFFFFFFFF;
	private static final int RED = 0xFFFF5548;
	private static final int ORANGE = 0xFFFF9A3C;
	/** Height of the mole field in machine pixels; whack-a-mole cues are relative to it. */
	private static final float FIELD_Y = 14;

	private CueEffects() {
	}

	static void play(GameMachineBlockEntity machine, SessionView view, SimEvent event, List<Popup> popups) {
		Minecraft minecraft = Minecraft.getInstance();
		ClientLevel level = minecraft.level;
		RandomSource random = level.getRandom();
		float vary = 0.94F + random.nextFloat() * 0.12F;
		float x = event.x();
		float y = event.y();
		float z = event.z();
		int value = event.value();
		switch (event.cue()) {
			case SHOOT -> sound(machine, ModSounds.CABINET_SHOOT, 0.35F, vary);
			case EXPLODE -> sound(machine, ModSounds.CABINET_EXPLODE, 0.5F, vary);
			case ENEMY_HIT -> sound(machine, ModSounds.CABINET_HIT, 0.45F, vary);
			case PLAYER_HIT -> sound(machine, ModSounds.CABINET_PLAYER_HIT, 0.7F, 1);
			case POWER_UP -> sound(machine, ModSounds.CABINET_POWER_UP, 0.6F, 1);
			case LEVEL_UP -> sound(machine, ModSounds.CABINET_LEVEL_UP, 0.6F, 1);
			case BOUNCE -> sound(machine, ModSounds.CABINET_BOUNCE, 0.4F, vary);
			case BRICK -> sound(machine, ModSounds.CABINET_BRICK, 0.5F, semitones(value));
			case EAT -> sound(machine, ModSounds.CABINET_EAT, 0.6F, vary);
			case JUMP -> sound(machine, ModSounds.CABINET_JUMP, 0.5F, vary);
			case COIN -> sound(machine, ModSounds.CABINET_COIN, 0.5F, semitones(value));
			case GAME_OVER -> sound(machine, ModSounds.CABINET_GAME_OVER, 0.8F, 1);
			case BONUS -> sound(machine, ModSounds.CABINET_BONUS, 0.7F, 1);

			case MOLE_POP -> {
				sound(machine, ModSounds.MOLE_POP, 0.45F, vary);
				particles(machine, new DustParticleOptions(0x7C5230, 0.45F), x, FIELD_Y + 0.6F, z, 4, 1.6F, 0.01F);
			}
			case MOLE_HIT -> {
				sound(machine, ModSounds.MOLE_HIT, 0.9F, vary);
				particles(machine, ParticleTypes.CRIT, x, FIELD_Y + y, z, 6, 1.2F, 0.12F);
				popup(popups, "+" + value, comboColor(view), x, FIELD_Y + 7, z);
			}
			case MOLE_GOLD -> {
				sound(machine, ModSounds.MOLE_GOLD, 0.9F, 1);
				particles(machine, ParticleTypes.WAX_ON, x, FIELD_Y + y, z, 10, 1.6F, 0.6F);
				popup(popups, "+" + value, GOLD, x, FIELD_Y + 7, z);
			}
			case MOLE_CLANG -> {
				sound(machine, ModSounds.MOLE_CLANG, 0.9F, vary);
				particles(machine, ParticleTypes.ELECTRIC_SPARK, x, FIELD_Y + y + 1, z, 8, 1, 0.5F);
				popup(popups, "CLANG! +" + value, 0xFFC8D0DC, x, FIELD_Y + 8, z);
			}
			case MOLE_BOMB -> {
				sound(machine, ModSounds.MOLE_BOMB, 1, 1);
				particles(machine, ParticleTypes.POOF, x, FIELD_Y + y, z, 8, 1.5F, 0.05F);
				particles(machine, ParticleTypes.LAVA, x, FIELD_Y + y, z, 3, 1, 0);
				popup(popups, "" + value, RED, x, FIELD_Y + 8, z);
			}
			case MALLET_MISS -> {
				sound(machine, ModSounds.MALLET_MISS, 0.6F, vary);
				particles(machine, new DustParticleOptions(0x58B83C, 0.4F), x, FIELD_Y + 0.4F, z, 4, 1.2F, 0.01F);
			}
			case MALLET_SWING -> sound(machine, ModSounds.MALLET_SWING, 0.35F, vary);

			case BALL_PICKUP -> sound(machine, ModSounds.BALL_PICKUP, 0.5F, vary);
			case BALL_THROW -> sound(machine, ModSounds.BALL_THROW, 0.5F, vary);
			case BALL_BOUNCE -> sound(machine, ModSounds.BALL_BOUNCE, 0.45F, vary);
			case BALL_RIM -> sound(machine, ModSounds.BALL_RIM, 0.6F, vary);
			case BALL_BOARD -> sound(machine, ModSounds.BALL_BOARD, 0.7F, vary);
			case HOOP_SCORE, HOOP_SWISH -> {
				boolean swish = event.cue() == Cue.HOOP_SWISH;
				sound(machine, swish ? ModSounds.HOOP_SWISH : ModSounds.HOOP_SCORE, 0.9F, 1);
				boolean fire = view.sim() instanceof HoopsSim hoops && hoops.onFire();
				particles(machine, fire ? ParticleTypes.FLAME : ParticleTypes.WAX_ON, x, y - 1, z, fire ? 12 : 8, 2.4F, fire ? 0.02F : 0.4F);
				popup(popups, (swish ? "SWISH! +" : "+") + value, fire ? ORANGE : WHITE, x, y + 11, z);
			}
			case HOOP_STREAK -> {
				sound(machine, ModSounds.HOOP_STREAK, 0.8F, 1);
				popup(popups, "ON FIRE!", ORANGE, x, y + 9, z);
			}

			case CLAW_MOVE -> sound(machine, ModSounds.CLAW_MOTOR, 0.5F, 1);
			case CLAW_DROP -> sound(machine, ModSounds.CLAW_DROP, 0.7F, 1);
			case CLAW_GRAB -> sound(machine, ModSounds.CLAW_GRAB, 0.8F, 1);
			case CLAW_CLOSE_EMPTY -> sound(machine, ModSounds.CLAW_GRAB, 0.4F, 1.3F);
			case CLAW_SLIP -> {
				sound(machine, ModSounds.CLAW_SLIP, 0.8F, 1);
				popup(popups, "SLIPPED!", RED, x, y + 5, z);
			}
			case CLAW_RELEASE -> sound(machine, ModSounds.CLAW_RELEASE, 0.6F, 1);
			case PRIZE_THUD -> sound(machine, ModSounds.PRIZE_THUD, 0.6F, vary);
			case PRIZE_WON -> {
				// The fanfare comes from the server together with the prize itself.
				particles(machine, ParticleTypes.FIREWORK, 8, 24, 17, 18, 6, 0.08F);
				popup(popups, "WINNER!", GOLD, 8, 24, 16);
			}

			case COUNTDOWN -> sound(machine, value == 0 ? ModSounds.COUNTDOWN_GO : ModSounds.COUNTDOWN, 0.6F, 1);
			case TIME_UP -> sound(machine, ModSounds.TIME_UP, 0.8F, 1);
		}
	}

	private static float semitones(int steps) {
		return Math.min(2, (float) Math.pow(2, steps / 12.0));
	}

	private static int comboColor(SessionView view) {
		return view.sim() instanceof WhackSim whack && whack.multiplier() > 1 ? 0xFF8CF0FF : WHITE;
	}

	private static void sound(GameMachineBlockEntity machine, SoundEvent sound, float volume, float pitch) {
		MachineLayout layout = machine.layout();
		Vec3 pos = machine.toWorld(layout.width() * 8, 20, layout.depth() * 16 - 4);
		machine.getLevel().playLocalSound(pos.x, pos.y, pos.z, sound, SoundSource.BLOCKS, volume, pitch, false);
	}

	private static void popup(List<Popup> popups, String text, int color, float x, float y, float z) {
		popups.add(new Popup(text, color, x, y, z, Util.getMillis()));
	}

	/** @param spread half extent of the spawn area in pixels */
	private static void particles(GameMachineBlockEntity machine, ParticleOptions type, float x, float y, float z, int count, float spread, float speed) {
		RandomSource random = machine.getLevel().getRandom();
		for (int i = 0; i < count; i++) {
			Vec3 pos = machine.toWorld(x + Mth.nextFloat(random, -spread, spread), y + Mth.nextFloat(random, -spread, spread) * 0.5,
					z + Mth.nextFloat(random, -spread, spread));
			machine.getLevel().addParticle(type, pos.x, pos.y, pos.z, random.nextGaussian() * speed, random.nextFloat() * speed, random.nextGaussian() * speed);
		}
	}
}
