package dev.crumplezone.registry;

import dev.crumplezone.CrumpleZone;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvent;

/** Sound events. All of the recordings are synthesised by tools/make_sounds.py. */
public final class ModSounds {
	public static final SoundEvent ENGINE_I4 = sound("engine.i4");
	public static final SoundEvent ENGINE_V8 = sound("engine.v8");
	public static final SoundEvent ENGINE_V10 = sound("engine.v10");
	public static final SoundEvent ENGINE_I4_OFF = sound("engine.i4_off");
	public static final SoundEvent ENGINE_V8_OFF = sound("engine.v8_off");
	public static final SoundEvent ENGINE_V10_OFF = sound("engine.v10_off");
	public static final SoundEvent STARTER = sound("engine.starter");
	public static final SoundEvent TURBO = sound("engine.turbo");
	public static final SoundEvent SKID = sound("tyre.skid");
	public static final SoundEvent ROLL = sound("tyre.roll");
	public static final SoundEvent GRAVEL = sound("tyre.gravel");
	public static final SoundEvent BURST = sound("tyre.burst");
	public static final SoundEvent WIND = sound("wind");
	public static final SoundEvent CRASH_LIGHT = sound("crash.light");
	public static final SoundEvent CRASH_MEDIUM = sound("crash.medium");
	public static final SoundEvent CRASH_HEAVY = sound("crash.heavy");
	public static final SoundEvent GLASS = sound("crash.glass");
	public static final SoundEvent TEAR = sound("crash.tear");
	public static final SoundEvent SCRAPE = sound("crash.scrape");
	public static final SoundEvent HORN = sound("horn");
	public static final SoundEvent INDICATOR = sound("indicator");
	public static final SoundEvent FIRE = sound("fire");

	private ModSounds() {
	}

	private static SoundEvent sound(String name) {
		Identifier id = CrumpleZone.id(name);
		return Registry.register(BuiltInRegistries.SOUND_EVENT, id, SoundEvent.createVariableRangeEvent(id));
	}

	public static void register() {
	}
}
