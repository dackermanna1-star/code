package dev.crumplezone;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.sounds.SoundEvent;

/** All sounds are synthesised by tools/make_sounds.py. */
public final class Sounds {
	/** Engine loops: four per voice, from idle to the red line. */
	public static final SoundEvent[][] ENGINE = new SoundEvent[6][4];

	static {
		for (int v = 0; v < ENGINE.length; v++) {
			for (int i = 0; i < 4; i++) {
				ENGINE[v][i] = add("engine." + v + "." + i);
			}
		}
	}

	public static final SoundEvent SKID = add("skid");
	public static final SoundEvent ROLL = add("roll");
	public static final SoundEvent GRAVEL = add("gravel");
	public static final SoundEvent WIND = add("wind");
	public static final SoundEvent SCRAPE = add("scrape");
	public static final SoundEvent HORN = add("horn");
	public static final SoundEvent CRASH_SMALL = add("crash.small");
	public static final SoundEvent CRASH_MEDIUM = add("crash.medium");
	public static final SoundEvent CRASH_BIG = add("crash.big");
	public static final SoundEvent THUMP = add("thump");
	public static final SoundEvent GLASS = add("glass");
	public static final SoundEvent BURST = add("burst");
	public static final SoundEvent TEAR = add("tear");
	public static final SoundEvent BACKFIRE = add("backfire");
	public static final SoundEvent STARTER = add("starter");
	public static final SoundEvent SHUTDOWN = add("shutdown");
	public static final SoundEvent SHIFT = add("shift");
	public static final SoundEvent DOOR_OPEN = add("door.open");
	public static final SoundEvent DOOR_CLOSE = add("door.close");
	public static final SoundEvent RATCHET = add("ratchet");
	public static final SoundEvent SPRAY = add("spray");
	public static final SoundEvent HISS = add("hiss");
	public static final SoundEvent INDICATOR = add("indicator");

	private Sounds() {
	}

	private static SoundEvent add(String name) {
		var id = CrumpleZone.id(name);
		return Registry.register(BuiltInRegistries.SOUND_EVENT, id, SoundEvent.createVariableRangeEvent(id));
	}

	static void register() {
		// Loading the class is enough.
	}
}
