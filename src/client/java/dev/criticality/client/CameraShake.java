package dev.criticality.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.sim.ClientDetonation;
import dev.criticality.client.sim.ClientDetonations;
import dev.criticality.detonation.ShockFront;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.world.phys.Vec3;

/**
 * Shakes the view with the physical events that reach the camera: first the faint ground wave, which outruns the air
 * blast, then the hard kick of the shock front, then the long tremble of the rumble.
 */
public final class CameraShake {
	/** Seismic waves travel this much faster than the settled shock front. */
	public static final float GROUND_WAVE_SPEED = 3.2F;
	private static final float MAX_DEGREES = 5.5F;

	private CameraShake() {
	}

	public static void apply(PoseStack pose, List<ClientDetonation> detonations, float partialTick) {
		float gain = ClientConfig.get().cameraShake;
		if (gain <= 0.0F || detonations.isEmpty() || Minecraft.getInstance().isPaused()) {
			return;
		}
		Vec3 camera = ClientDetonations.camera();
		for (ClientDetonation d : detonations) {
			float t = d.seconds(partialTick);
			float amount = amount(d, camera, t) * gain * d.profile.blast().shake();
			if (amount < 0.002F) {
				continue;
			}
			// Sums of incommensurable sines never repeat visibly and are smooth at any frame rate.
			float degrees = MAX_DEGREES * Math.min(amount, 1.0F);
			float seed = d.info.seed() * 100.0F;
			pose.mulPose(Axis.XP.rotationDegrees(degrees * wobble(t, seed) * 0.75F));
			pose.mulPose(Axis.YP.rotationDegrees(degrees * wobble(t, seed + 17.3F) * 0.55F));
			pose.mulPose(Axis.ZP.rotationDegrees(degrees * wobble(t, seed + 41.9F)));
		}
	}

	/** Strength in 0..1 before user and device multipliers. */
	public static float amount(ClientDetonation d, Vec3 camera, float t) {
		float distance = (float) camera.distanceTo(d.info.burstPoint());
		float pressure = Math.min(ShockFront.overpressure(distance, d.size.blastRadius()), 1.6F);
		float reach = (float) Math.sqrt(Math.min(pressure, 1.0F));
		float result = 0.0F;
		float ground = t - distance / (d.info.soundSpeed() * GROUND_WAVE_SPEED);
		if (ground > 0.0F) {
			result += 0.16F * reach * envelope(ground, 0.5F, 2.2F);
		}
		float air = t - d.shock.arrival(distance);
		if (air > 0.0F) {
			result += pressure * envelope(air, 0.03F, 0.42F) + 0.30F * reach * envelope(air, 0.2F, 2.8F + d.size.fireballSeconds());
		}
		return result;
	}

	private static float envelope(float t, float attack, float decay) {
		return (1.0F - (float) Math.exp(-t / attack)) * (float) Math.exp(-t / decay);
	}

	private static float wobble(float t, float phase) {
		return (float) (Math.sin(t * 37.0F + phase) * 0.45F + Math.sin(t * 61.0F + phase * 1.7F) * 0.33F + Math.sin(t * 23.0F + phase * 0.6F) * 0.42F);
	}
}
