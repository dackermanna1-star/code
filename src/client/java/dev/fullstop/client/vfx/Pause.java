package dev.fullstop.client.vfx;

import dev.fullstop.ModSounds;
import dev.fullstop.Net;
import dev.fullstop.TimeStop;
import dev.fullstop.client.LoopSound;
import dev.fullstop.client.Sounds;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/** Client view of the Comma: an expanding, then collapsing, bubble. */
public final class Pause {
	static Vec3 center = Vec3.ZERO;
	static float radius, target, amount, glow;
	private static boolean open;

	private Pause() {
	}

	public static void receive(Net.Pause p) {
		if (p.ticks() > 0) {
			TimeStop.client = new TimeStop.Zone(p.center(), p.radius(), p.ticks());
			center = p.center();
			target = p.radius();
			radius = 0;
			open = true;
			glow = 2;
			Sounds.at(ModSounds.COMMA_STOP, p.center(), 4, 1, 0);
			TimeStop.Zone mine = TimeStop.client;
			LoopSound.start(ModSounds.COMMA_LOOP, () -> center, () -> TimeStop.client == mine ? 0.8F * amount : -1, () -> 1F);
		} else {
			TimeStop.client = null;
			open = false;
			glow = 2;
			Sounds.at(ModSounds.COMMA_RESUME, p.center(), 4, 1, 0);
			PostFx.ripple(p.center(), 0.035F, 1, 60, 4, 16, true);
		}
	}

	public static void reset() {
		TimeStop.client = null;
		open = false;
		amount = 0;
		radius = 0;
	}

	static boolean holds(Vec3 pos) {
		return open && amount > 0 && pos.distanceToSqr(center) < Math.min(radius, target) * Math.min(radius, target);
	}

	/** True when the camera itself is inside stopped time. */
	public static boolean aroundCamera() {
		return open && holds(Minecraft.getInstance().gameRenderer.getMainCamera().position());
	}

	static void advance(float dt) {
		if (open) {
			radius = Math.min(target, radius + dt * (3 + (target - radius) * 0.22F));
			amount = Math.min(1, amount + dt * 0.2F);
			TimeStop.Zone z = TimeStop.client;
			if (z != null && z.left > 0 && z.left < 20) glow = Math.max(glow, 0.7F + 0.5F * Mth.sin(z.left * 1.6F));
		} else if (amount > 0) {
			radius += dt * 7;
			amount = Math.max(0, amount - dt * 0.13F);
		}
		glow = Math.max(open ? 0.55F : 0, glow - dt * 0.12F);
	}

	public static void tick() {
		if (TimeStop.client != null && --TimeStop.client.left < -40) reset();    // server vanished mid-pause
	}
}
