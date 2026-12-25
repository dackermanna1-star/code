package dev.fullstop.client.vfx;

import dev.fullstop.Anim;
import dev.fullstop.Config;
import dev.fullstop.HeroServer;
import dev.fullstop.client.anim.HeroAnims;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Shake, field-of-view kicks and the End of Story cinematic. */
public final class CameraFx {
	private static float trauma, kick, kickVel, clock;
	private static float hum;

	/** time, angle from facing (180 = behind), distance, height, look-ahead */
	private static final float[][] SHOT = {
		{0, 178, 2.6F, 0.5F, 5}, {16, 95, 2.7F, -0.25F, 0.6F}, {34, 24, 2.4F, -0.75F, 0}, {52, -28, 1.9F, -0.55F, 0},
		{62, -118, 3.4F, 0.1F, 1.5F}, {73, -168, 4.6F, 0.9F, 9}, {80, -172, 6.0F, 1.6F, 18}, {112, -176, 7.5F, 2.4F, 26}, {124, -180, 1.2F, 0.4F, 30}};

	private CameraFx() {
	}

	public static void shake(float amount) {
		trauma = Math.min(1.3F, trauma + amount * Config.get().cameraShake);
	}

	/** Shake that weakens with distance from the source. */
	public static void shakeAt(Vec3 at, float amount, float range) {
		double d = Minecraft.getInstance().gameRenderer.getMainCamera().position().distanceTo(at);
		if (d < range) shake(amount * (float) Math.pow(1 - d / range, 1.6));
	}

	/** Constant tremor; call every tick. */
	public static void rumble(float amount) {
		hum = Math.max(hum, amount * Config.get().cameraShake);
	}

	/** Positive widens the view, negative squeezes it; springs back. */
	public static void punch(float degrees) {
		kickVel += degrees * 0.5F * Minecraft.getInstance().options.fovEffectScale().get().floatValue();
	}

	public static void reset() {
		trauma = kick = kickVel = hum = 0;
	}

	static void advance(float dt) {
		clock += dt;
		trauma = Math.max(0, trauma - dt * (0.03F + trauma * 0.045F));
		hum = Math.max(0, hum - dt * 0.05F);
		for (float left = dt; left > 0; left -= 0.25F) {
			float h = Math.min(0.25F, left);
			kickVel += (-kick * 0.16F - kickVel * 0.42F) * h;
			kick += kickVel * h;
		}
	}

	private static float noise(float seed) {
		float x = clock * 1.35F + seed * 57;
		return (Mth.sin(x * 1.9F) + Mth.sin(x * 3.1F + seed) * 0.6F + Mth.sin(x * 5.3F + seed * 2) * 0.35F) / 1.95F;
	}

	public static float yaw() {
		return noise(1) * strength() * 4.2F;
	}

	public static float pitch() {
		return noise(2) * strength() * 3.6F;
	}

	public static float roll() {
		return noise(3) * strength() * 5;
	}

	private static float strength() {
		return trauma * trauma + hum * 0.22F;
	}

	public static float fov(float fov) {
		return Mth.clamp(fov + kick, 20, 140);
	}

	// ----------------------------------------------------------------- cinematic
	/** Ticks into the End of Story shot, or -1. */
	private static float shotTime(float partial) {
		LocalPlayer p = Minecraft.getInstance().player;
		if (p == null || !Config.get().cinematics) return -1;
		HeroAnims.Track t = HeroAnims.of(p.getId());
		if (t == null) return -1;
		float at = t.time(partial);
		if (t.anim == Anim.STORY_WINDUP) return Math.min(at, HeroServer.STORY_WINDUP);
		if (t.anim == Anim.STORY_STRIKE) return HeroServer.STORY_WINDUP + at;
		return -1;
	}

	public static boolean cinematic(float partial) {
		float t = shotTime(partial);
		return t >= 0 && t < SHOT[SHOT.length - 1][0];
	}

	public record Shot(Vec3 position, float yaw, float pitch) {
	}

	public static Shot shot(float partial) {
		float t = shotTime(partial);
		LocalPlayer p = Minecraft.getInstance().player;
		int i = 0;
		while (i < SHOT.length - 2 && SHOT[i + 1][0] <= t) i++;
		float[] a = SHOT[i], b = SHOT[i + 1];
		float k = Mth.clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
		k = k * k * (3 - 2 * k);
		float ang = Mth.lerp(k, a[1], b[1]), dist = Mth.lerp(k, a[2], b[2]), h = Mth.lerp(k, a[3], b[3]), ahead = Mth.lerp(k, a[4], b[4]);
		Vec3 head = p.getPosition(partial).add(0, 1.45, 0);
		Vec3 look = p.getViewVector(partial);
		float yaw = p.getViewYRot(partial) + ang;
		Vec3 flat = Vec3.directionFromRotation(0, yaw);
		// behind the hero the camera also follows the aim up and down
		float behind = Mth.clamp((Mth.abs(ang) - 90) / 90, 0, 1);
		Vec3 offset = flat.scale(dist).add(0, h - look.y * dist * behind * 0.8, 0);
		Vec3 want = head.add(offset);
		HitResult hit = p.level().clip(new ClipContext(head, want, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, p));
		if (hit.getType() != HitResult.Type.MISS) want = head.add(offset.scale(Math.max(0.15, hit.getLocation().distanceTo(head) / offset.length() - 0.12)));
		Vec3 to = head.add(look.scale(ahead)).subtract(want);
		return new Shot(want, (float) Math.toDegrees(Math.atan2(-to.x, to.z)), (float) -Math.toDegrees(Math.atan2(to.y, to.horizontalDistance())));
	}
}
