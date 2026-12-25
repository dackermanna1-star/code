package dev.fullstop.client.vfx;

import dev.fullstop.client.FullStopClient;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;

/** Advances everything that moves per frame rather than per tick. */
public final class Frame {
	private static float last = -1;

	private Frame() {
	}

	public static void reset() {
		last = -1;
	}

	/** Start of the level render. */
	public static void begin(DeltaTracker delta) {
		float now = FullStopClient.now(delta.getGameTimeDeltaPartialTick(false));
		float dt = last < 0 ? 0 : Mth.clamp(now - last, 0, 5);
		// the clock can step back a hair when ticks and frames race; never rewind effects
		if (now > last || last - now > 5) last = now;
		if (dt <= 0) return;
		Vfx.advance(dt);
		DebrisField.advance(dt);
		Pause.advance(dt);
		PostFx.advance(dt);
		CameraFx.advance(dt);
		if (CloudHole.advance(dt)) Minecraft.getInstance().levelRenderer.getCloudRenderer().markForRebuild();
	}
}
