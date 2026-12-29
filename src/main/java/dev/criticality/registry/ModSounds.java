package dev.criticality.registry;

import dev.criticality.Criticality;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvent;

/** Every recording is a separate layer; {@code SoundDirector} on the client mixes them by yield and distance. */
public final class ModSounds {
	// Blast, by perspective. The near recordings have the crack, the far ones only what air lets through.
	public static final SoundEvent BLAST_TACTICAL = register("blast.tactical");
	public static final SoundEvent BLAST_NEAR = register("blast.near");
	public static final SoundEvent BLAST_MID = register("blast.mid");
	public static final SoundEvent BLAST_FAR = register("blast.far");
	public static final SoundEvent BLAST_MEGATON = register("blast.megaton");
	public static final SoundEvent SUB_BASS = register("blast.sub");
	public static final SoundEvent RUMBLE = register("blast.rumble");
	public static final SoundEvent ECHO = register("blast.echo");
	public static final SoundEvent FLASH = register("blast.flash");

	public static final SoundEvent SHOCK_ARRIVAL = register("shock.arrival");
	public static final SoundEvent SHOCK_WIND = register("shock.wind");
	public static final SoundEvent SUCTION = register("shock.suction");
	public static final SoundEvent GROUND_WAVE = register("shock.ground");

	public static final SoundEvent DEBRIS = register("aftermath.debris");
	public static final SoundEvent FIRE_BED = register("aftermath.fire");
	public static final SoundEvent WIND_BED = register("aftermath.wind");
	public static final SoundEvent TINNITUS = register("aftermath.tinnitus");

	public static final SoundEvent DEVICE_ARM = register("device.arm");
	public static final SoundEvent DEVICE_BEEP = register("device.beep");
	public static final SoundEvent DEVICE_FALL = register("device.fall");
	public static final SoundEvent DETONATOR_CLICK = register("device.detonator");

	private ModSounds() {
	}

	private static SoundEvent register(String name) {
		Identifier id = Criticality.id(name);
		return Registry.register(BuiltInRegistries.SOUND_EVENT, id, SoundEvent.createVariableRangeEvent(id));
	}

	public static void init() {
		// Loading the class registers everything.
	}
}
