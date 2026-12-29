package dev.terraphonic.openal;

import dev.terraphonic.acoustics.SourceAcoustics;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;

/** A playing sound whose acoustics are tracked for as long as its channel lives. */
public final class Voice {
	public final SoundInstance instance;
	public final ChannelAccess.ChannelHandle handle;
	/** Distance at which the engine's attenuation reaches zero; 0 when not attenuated. */
	public final double range;
	/** Written by the client thread each tick, read by the worker. A torn read is harmless. */
	public volatile double x;
	public volatile double y;
	public volatile double z;
	/** Most recent solution; owned by whichever thread is solving (never two at once). */
	public final SourceAcoustics target = new SourceAcoustics();
	/** What OpenAL currently has. Sound thread only. */
	final SourceAcoustics current = new SourceAcoustics();
	boolean primed;

	public Voice(SoundInstance instance, ChannelAccess.ChannelHandle handle, double range) {
		this.instance = instance;
		this.handle = handle;
		this.range = range;
		follow();
	}

	public void follow() {
		x = instance.getX();
		y = instance.getY();
		z = instance.getZ();
	}

	/** Eases the source towards a solution. Sound thread only. */
	public void apply(Efx efx, ChannelExt channel, SourceAcoustics solution, float ease) {
		current.approach(solution, primed ? ease : 1);
		primed = true;
		channel.terraphonic$setShift(current.shiftX, current.shiftY, current.shiftZ);
		efx.route(channel.terraphonic$source(), current);
	}
}
