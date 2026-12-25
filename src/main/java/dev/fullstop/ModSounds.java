package dev.fullstop;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.sounds.SoundEvent;

public final class ModSounds {
	public static final SoundEvent PUNCH_LIGHT = reg("punch.light");
	public static final SoundEvent PUNCH_HEAVY = reg("punch.heavy");
	public static final SoundEvent PERIOD_CHARGE = reg("period.charge");
	public static final SoundEvent PERIOD_LEVEL = reg("period.level");
	public static final SoundEvent PERIOD_RELEASE = reg("period.release");
	public static final SoundEvent SHOCKWAVE = reg("shockwave");
	public static final SoundEvent CRATER = reg("crater");
	public static final SoundEvent WHOOSH = reg("whoosh");
	public static final SoundEvent ELLIPSIS_HIT = reg("ellipsis.hit");
	public static final SoundEvent ELLIPSIS_DOT1 = reg("ellipsis.dot1");
	public static final SoundEvent ELLIPSIS_DOT2 = reg("ellipsis.dot2");
	public static final SoundEvent ELLIPSIS_DOT3 = reg("ellipsis.dot3");
	public static final SoundEvent DASH = reg("dash");
	public static final SoundEvent DASH_CUT = reg("dash.cut");
	public static final SoundEvent LEAP = reg("leap");
	public static final SoundEvent LAND = reg("land");
	public static final SoundEvent WIND = reg("wind");
	public static final SoundEvent SONIC_BOOM = reg("sonic_boom");
	public static final SoundEvent DEFLECT = reg("deflect");
	public static final SoundEvent COMMA_STOP = reg("comma.stop");
	public static final SoundEvent COMMA_LOOP = reg("comma.loop");
	public static final SoundEvent COMMA_RESUME = reg("comma.resume");
	public static final SoundEvent STORY_WINDUP = reg("story.windup");
	public static final SoundEvent STORY_RELEASE = reg("story.release");
	public static final SoundEvent TRANSFORM = reg("transform");
	public static final SoundEvent REVERT = reg("revert");
	public static final SoundEvent BOSS_ROAR = reg("boss.roar");
	public static final SoundEvent BOSS_STEP = reg("boss.step");
	public static final SoundEvent BOSS_DEATH = reg("boss.death");
	public static final SoundEvent UI_TYPE = reg("ui.type");
	public static final SoundEvent UI_READY = reg("ui.ready");
	public static final SoundEvent UI_DENIED = reg("ui.denied");

	private ModSounds() {
	}

	private static SoundEvent reg(String name) {
		return Registry.register(BuiltInRegistries.SOUND_EVENT, FullStop.id(name), SoundEvent.createVariableRangeEvent(FullStop.id(name)));
	}

	static void init() {
	}
}
