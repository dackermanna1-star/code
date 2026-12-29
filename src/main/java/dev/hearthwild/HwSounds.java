package dev.hearthwild;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvent;

/** Ambient sounds, synthesised by {@code tools/assetgen/sounds.py}. */
public final class HwSounds {
	public static final SoundEvent LEAVES = add("ambient.leaves");
	public static final SoundEvent WIND = add("ambient.wind");
	public static final SoundEvent HOLLOW = add("ambient.hollow");
	public static final SoundEvent CRICKETS = add("ambient.crickets");
	public static final SoundEvent BIRD = add("ambient.bird");
	public static final SoundEvent FROG = add("ambient.frog");
	public static final SoundEvent CREAK = add("ambient.creak");
	public static final SoundEvent DRIP = add("ambient.drip");

	private HwSounds() {
	}

	private static SoundEvent add(String name) {
		Identifier id = Hearthwild.id(name);
		return Registry.register(BuiltInRegistries.SOUND_EVENT, id, SoundEvent.createVariableRangeEvent(id));
	}

	static void register() {
	}
}
