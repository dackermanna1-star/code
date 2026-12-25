package dev.fullstop.client;

import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.phys.Vec3;

public final class Sounds {
	/** Blocks per tick. A distant explosion is seen before it is heard. */
	private static final double SPEED_OF_SOUND = 17;

	private Sounds() {
	}

	/** @param volume audible out to roughly volume * 16 blocks */
	public static void at(SoundEvent sound, Vec3 pos, float volume, float pitch, int delay) {
		Minecraft mc = Minecraft.getInstance();
		double d = mc.gameRenderer.getMainCamera().position().distanceTo(pos);
		if (d > volume * 16 + 8) return;
		SimpleSoundInstance s = new SimpleSoundInstance(sound, SoundSource.PLAYERS, volume, pitch * (0.96F + mc.level.random.nextFloat() * 0.08F), mc.level.random, pos.x, pos.y, pos.z);
		int wait = delay + (int) (d / SPEED_OF_SOUND);
		if (wait > 0) mc.getSoundManager().playDelayed(s, wait);
		else mc.getSoundManager().play(s);
	}

	public static void ui(SoundEvent sound, float pitch, float volume) {
		Minecraft.getInstance().getSoundManager().play(SimpleSoundInstance.forUI(sound, pitch, volume));
	}
}
