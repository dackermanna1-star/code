package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvent;

public final class ModSounds {
	public static final SoundEvent COIN_INSERT = create("coin_insert");
	public static final SoundEvent BUTTON_CLICK = create("button_click");
	public static final SoundEvent DENIED = create("denied");
	public static final SoundEvent GAME_START = create("game_start");
	public static final SoundEvent COUNTDOWN = create("countdown");
	public static final SoundEvent COUNTDOWN_GO = create("countdown_go");
	public static final SoundEvent TIME_UP = create("time_up");
	public static final SoundEvent FANFARE = create("fanfare");
	public static final SoundEvent TICKET_PRINT = create("ticket_print");
	public static final SoundEvent TICKET_TEAR = create("ticket_tear");
	public static final SoundEvent ATTRACT = create("attract");

	public static final SoundEvent CABINET_MOVE = create("cabinet_move");
	public static final SoundEvent CABINET_SELECT = create("cabinet_select");
	public static final SoundEvent CABINET_SHOOT = create("cabinet_shoot");
	public static final SoundEvent CABINET_EXPLODE = create("cabinet_explode");
	public static final SoundEvent CABINET_HIT = create("cabinet_hit");
	public static final SoundEvent CABINET_PLAYER_HIT = create("cabinet_player_hit");
	public static final SoundEvent CABINET_POWER_UP = create("cabinet_power_up");
	public static final SoundEvent CABINET_LEVEL_UP = create("cabinet_level_up");
	public static final SoundEvent CABINET_BOUNCE = create("cabinet_bounce");
	public static final SoundEvent CABINET_BRICK = create("cabinet_brick");
	public static final SoundEvent CABINET_EAT = create("cabinet_eat");
	public static final SoundEvent CABINET_JUMP = create("cabinet_jump");
	public static final SoundEvent CABINET_COIN = create("cabinet_coin");
	public static final SoundEvent CABINET_BONUS = create("cabinet_bonus");
	public static final SoundEvent CABINET_GAME_OVER = create("cabinet_game_over");

	public static final SoundEvent MOLE_POP = create("mole_pop");
	public static final SoundEvent MOLE_HIT = create("mole_hit");
	public static final SoundEvent MOLE_GOLD = create("mole_gold");
	public static final SoundEvent MOLE_CLANG = create("mole_clang");
	public static final SoundEvent MOLE_BOMB = create("mole_bomb");
	public static final SoundEvent MALLET_MISS = create("mallet_miss");
	public static final SoundEvent MALLET_SWING = create("mallet_swing");

	public static final SoundEvent BALL_PICKUP = create("ball_pickup");
	public static final SoundEvent BALL_THROW = create("ball_throw");
	public static final SoundEvent BALL_BOUNCE = create("ball_bounce");
	public static final SoundEvent BALL_RIM = create("ball_rim");
	public static final SoundEvent BALL_BOARD = create("ball_board");
	public static final SoundEvent HOOP_SCORE = create("hoop_score");
	public static final SoundEvent HOOP_SWISH = create("hoop_swish");
	public static final SoundEvent HOOP_STREAK = create("hoop_streak");

	public static final SoundEvent CLAW_MOTOR = create("claw_motor");
	public static final SoundEvent CLAW_DROP = create("claw_drop");
	public static final SoundEvent CLAW_GRAB = create("claw_grab");
	public static final SoundEvent CLAW_SLIP = create("claw_slip");
	public static final SoundEvent CLAW_RELEASE = create("claw_release");
	public static final SoundEvent PRIZE_THUD = create("prize_thud");
	public static final SoundEvent PRIZE_WON = create("prize_won");

	public static final SoundEvent TICKETS_INSERT = create("tickets_insert");
	public static final SoundEvent REDEEM = create("redeem");
	public static final SoundEvent PLUSH_SQUEAK = create("plush_squeak");

	private ModSounds() {
	}

	private static SoundEvent create(String name) {
		Identifier id = ArcadeCraft.id(name);
		return Registry.register(BuiltInRegistries.SOUND_EVENT, id, SoundEvent.createVariableRangeEvent(id));
	}

	/** Loads the class, which registers every sound. */
	public static void register() {
	}
}
