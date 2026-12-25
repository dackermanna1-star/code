package dev.fullstop.client;

import java.util.function.DoubleSupplier;
import java.util.function.Supplier;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.phys.Vec3;

/** A loop whose volume and pitch follow the game. A negative volume ends it with a short fade. */
public final class LoopSound extends AbstractTickableSoundInstance {
	private final Supplier<Vec3> where;
	private final DoubleSupplier loudness, tone;
	private boolean ending;

	private LoopSound(SoundEvent sound, Supplier<Vec3> where, DoubleSupplier loudness, DoubleSupplier tone) {
		super(sound, SoundSource.PLAYERS, SoundInstance.createUnseededRandom());
		this.where = where;
		this.loudness = loudness;
		this.tone = tone;
		this.looping = true;
		this.volume = 0.01F;
		this.follow();
	}

	public static LoopSound start(SoundEvent sound, Supplier<Vec3> where, DoubleSupplier loudness, DoubleSupplier tone) {
		LoopSound s = new LoopSound(sound, where, loudness, tone);
		Minecraft.getInstance().getSoundManager().play(s);
		return s;
	}

	private void follow() {
		Vec3 p = this.where.get();
		this.x = p.x;
		this.y = p.y;
		this.z = p.z;
	}

	@Override
	public boolean canStartSilent() {
		return true;
	}

	@Override
	public void tick() {
		float want = (float) this.loudness.getAsDouble();
		this.ending |= want < 0;
		if (this.ending) want = 0;
		this.volume += (want - this.volume) * 0.35F;
		this.pitch = (float) this.tone.getAsDouble();
		this.follow();
		if (this.ending && this.volume < 0.01F) this.stop();
	}
}
