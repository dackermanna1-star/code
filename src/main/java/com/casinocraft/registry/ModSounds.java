package com.casinocraft.registry;

import com.casinocraft.CasinoCraft;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvent;

public final class ModSounds {
	public static final SoundEvent COIN_INSERT = create("coin_insert");
	public static final SoundEvent COIN_DROP = create("coin_drop");
	public static final SoundEvent PAYOUT = create("payout");
	public static final SoundEvent BUTTON = create("button");
	public static final SoundEvent DENIED = create("denied");
	public static final SoundEvent LEVER = create("lever");
	public static final SoundEvent REEL_SPIN = create("reel_spin");
	public static final SoundEvent REEL_STOP = create("reel_stop");
	public static final SoundEvent WIN_SMALL = create("win_small");
	public static final SoundEvent WIN_BIG = create("win_big");
	public static final SoundEvent JACKPOT = create("jackpot");
	public static final SoundEvent CHIP_PLACE = create("chip_place");
	public static final SoundEvent NO_MORE_BETS = create("no_more_bets");
	public static final SoundEvent BALL_ROLL = create("ball_roll");
	public static final SoundEvent BALL_BOUNCE = create("ball_bounce");
	public static final SoundEvent PUSHER_MOTOR = create("pusher_motor");
	public static final SoundEvent PRIZE = create("prize");

	private ModSounds() {
	}

	private static SoundEvent create(String name) {
		Identifier id = CasinoCraft.id(name);
		return Registry.register(BuiltInRegistries.SOUND_EVENT, id, SoundEvent.createVariableRangeEvent(id));
	}

	/** Loads the class, which registers the constants above. */
	public static void register() {
	}
}
