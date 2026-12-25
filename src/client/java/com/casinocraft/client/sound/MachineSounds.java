package com.casinocraft.client.sound;

import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.SlotMachineBlockEntity;
import com.casinocraft.game.roulette.BallPath;
import com.casinocraft.registry.ModSounds;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.sounds.SoundEvent;

/** Starts the reel, ball and motor loops of nearby machines. */
public final class MachineSounds {
	private static final double HEARING_DISTANCE = 20;
	private static final Map<MachineBlockEntity, MachineLoop> LOOPS = new HashMap<>();

	private MachineSounds() {
	}

	/** Called for every machine and client tick. */
	public static void tick(MachineBlockEntity machine) {
		MachineLoop.Level level = level(machine);
		if (level.volume() <= 0) {
			return;
		}
		MachineLoop current = LOOPS.get(machine);
		Minecraft minecraft = Minecraft.getInstance();
		if (current != null && !current.isStopped() && minecraft.getSoundManager().isActive(current)
			|| minecraft.player == null || minecraft.player.distanceToSqr(machine.center()) > HEARING_DISTANCE * HEARING_DISTANCE) {
			return;
		}
		LOOPS.values().removeIf(loop -> !minecraft.getSoundManager().isActive(loop));
		MachineLoop loop = new MachineLoop(machine, sound(machine), () -> level(machine));
		LOOPS.put(machine, loop);
		minecraft.getSoundManager().play(loop);
	}

	/** Forgets the machines of a world that was left. */
	public static void clear() {
		LOOPS.clear();
	}

	private static SoundEvent sound(MachineBlockEntity machine) {
		return switch (machine) {
			case SlotMachineBlockEntity slots -> ModSounds.REEL_SPIN;
			case RouletteBlockEntity table -> ModSounds.BALL_ROLL;
			default -> ModSounds.PUSHER_MOTOR;
		};
	}

	private static MachineLoop.Level level(MachineBlockEntity machine) {
		return switch (machine) {
			case SlotMachineBlockEntity slots when slots.reelsMoving() -> new MachineLoop.Level(0.55F, 1);
			case RouletteBlockEntity table when table.phase() == RouletteBlockEntity.Phase.SPINNING && table.phaseTime(0) < BallPath.DROP_TICK + 6 -> {
				// The ball gets quieter and deeper as it loses speed.
				float progress = Math.min(table.phaseTime(0) / BallPath.DROP_TICK, 1);
				yield new MachineLoop.Level(0.7F - 0.35F * progress, 1.25F - 0.45F * progress);
			}
			case CoinPusherBlockEntity pusher when pusher.isRunning() -> new MachineLoop.Level(0.28F, 1);
			default -> MachineLoop.Level.SILENT;
		};
	}
}
