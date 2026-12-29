package dev.terraphonic.interaction;

import dev.terraphonic.sound.Mixer;
import dev.terraphonic.sound.SoundFamily;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.equipment.Equippable;

import java.util.concurrent.ThreadLocalRandom;

import static dev.terraphonic.sound.SoundFamily.*;

/** What someone is wearing, reduced to how it rustles, creaks and clinks. */
final class Gear {
	private static final EquipmentSlot[] WORN = {EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET, EquipmentSlot.HEAD};

	private Gear() {
	}

	/** Plays the loudest thing worn, once. {@code effort} is 1 for an ordinary walking step. */
	static void move(Mixer mixer, Player player, float effort) {
		SoundFamily loudest = GEAR_CLOTH;
		int pieces = 0;
		for (EquipmentSlot slot : WORN) {
			Equippable equippable = player.getItemBySlot(slot).get(DataComponents.EQUIPPABLE);
			if (equippable == null) {
				continue;
			}
			SoundFamily family = material(equippable.equipSound().value().location().getPath());
			if (family.ordinal() > loudest.ordinal()) { // the enum lists them from soft to loud
				loudest = family;
				pieces = 0;
			}
			pieces += family == loudest ? 1 : 0;
		}
		ThreadLocalRandom random = ThreadLocalRandom.current();
		if (random.nextFloat() > 0.45f + 0.3f * effort) {
			return;
		}
		float gain = (loudest == GEAR_CLOTH ? 0.45f : 0.35f + 0.13f * pieces) * Math.min(1.3f, effort);
		mixer.shot(loudest, player.getSoundSource(), player.getX(), player.getY() + 1, player.getZ(), gain * Mixer.spread(0.25f), Mixer.spread(0.08f), 0, Mixer.Priority.TEXTURE);
	}

	private static SoundFamily material(String equipSound) {
		if (equipSound.endsWith("chain")) {
			return GEAR_CHAIN;
		}
		if (equipSound.endsWith("leather") || equipSound.endsWith("turtle") || equipSound.endsWith("elytra")) {
			return GEAR_LEATHER;
		}
		if (equipSound.endsWith("iron") || equipSound.endsWith("gold") || equipSound.endsWith("diamond") || equipSound.endsWith("netherite") || equipSound.endsWith("copper")) {
			return GEAR_METAL;
		}
		return GEAR_CLOTH;
	}
}
