package dev.umbralight.client.engine.dynamic;

import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.Direction;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

import dev.umbralight.client.gl.FrameUniforms;
import dev.umbralight.item.BeamMode;
import dev.umbralight.item.Charge;
import dev.umbralight.item.FlashlightItem;

/**
 * The beams of all switched-on flashlights nearby, whoever holds them.
 *
 * <p>Each beam is a spot light with traced shadows. The light it throws back into the room is approximated by one soft
 * point light in front of the surface it hits, tinted with that surface's colour.
 */
public final class FlashlightBeams {
	/** Beams that may additionally light the room by reflection. Reserved at the end of the point light array. */
	public static final int MAX_BOUNCES = 4;
	private static final double MAX_DISTANCE = 96.0;
	/** Half of the cone angle. The bright centre is much narrower. */
	private static final float COS_OUTER = Mth.cos(33.0F * Mth.DEG_TO_RAD);
	private static final float TIGHTNESS = 15.0F;
	private static final float SPILL = 0.03F;
	/** Softens the inverse-square law up close, where the eye would adapt faster than any screen can show. Also in the shader. */
	private static final float NEAR = 14.0F;
	private static final float POWER = 64.0F;
	/** Warm-white LED. */
	private static final float RED = 1.0F;
	private static final float GREEN = 0.925F;
	private static final float BLUE = 0.79F;
	/** The lamp is held beside the eye and turned slightly inwards, so the spot meets the crosshair at this distance. */
	private static final float CONVERGENCE = 13.0F;
	private static final float BOUNCE = 0.022F;
	private static final float BOUNCE_RANGE = 11.0F;
	private static final float HAND_GLOW = 0.0022F;

	private static final class Beam {
		@Nullable LivingEntity holder;
		HumanoidArm arm = HumanoidArm.RIGHT;
		BeamMode mode = BeamMode.MEDIUM;
		float charge = 1.0F;
		boolean wanted;
		/** Current brightness, follows the switch and mode with a short delay. */
		float power;
		float range;
		final Vector3f direction = new Vector3f();
		boolean aimed;
		/** How far the beam gets, smoothed. */
		float distance = 16.0F;
		Vec3 bounceAt = Vec3.ZERO;
		final Vector3f bounceColor = new Vector3f();
	}

	private final Beam[] beams = new Beam[FrameUniforms.MAX_SPOTS];
	private final Vector3f target = new Vector3f();
	private final Vector3f color = new Vector3f();
	private int count;
	private int bounceCount;
	private float cameraLight;

	public FlashlightBeams() {
		for (int i = 0; i < this.beams.length; i++) {
			this.beams[i] = new Beam();
		}
	}

	public void clear() {
		for (Beam beam : this.beams) {
			beam.holder = null;
			beam.power = 0.0F;
		}
	}

	public void beginTick() {
		for (Beam beam : this.beams) {
			beam.wanted = false;
		}
	}

	public void consider(LivingEntity holder, Vec3 camera) {
		HumanoidArm arm = litArm(holder);
		if (arm == null || holder.isSpectator()) {
			return;
		}
		double distance = holder.distanceToSqr(camera);
		if (distance > MAX_DISTANCE * MAX_DISTANCE) {
			return;
		}
		Beam beam = this.slotFor(holder, distance, camera);
		if (beam == null) {
			return;
		}
		if (beam.holder != holder) {
			beam.holder = holder;
			beam.power = 0.0F;
			beam.aimed = false;
		}
		ItemStack stack = holder.getItemHeldByArm(arm);
		beam.arm = arm;
		beam.mode = FlashlightItem.mode(stack);
		beam.charge = Charge.fraction(stack);
		beam.wanted = true;
	}

	/** The arm holding a flashlight that is on, or null. The main hand wins if both do. */
	public static @Nullable HumanoidArm litArm(LivingEntity holder) {
		if (FlashlightItem.isLit(holder.getMainHandItem())) {
			return holder.getMainArm();
		}
		return FlashlightItem.isLit(holder.getOffhandItem()) ? holder.getMainArm().getOpposite() : null;
	}

	private @Nullable Beam slotFor(LivingEntity holder, double distance, Vec3 camera) {
		Beam free = null;
		Beam farthest = null;
		double farthestDistance = distance;
		for (Beam beam : this.beams) {
			if (beam.holder == holder) {
				return beam;
			}
			if (beam.holder == null) {
				free = beam;
			} else if (beam.holder.distanceToSqr(camera) > farthestDistance) {
				farthest = beam;
				farthestDistance = beam.holder.distanceToSqr(camera);
			}
		}
		return free != null ? free : farthest;
	}

	/**
	 * Writes the beams for this frame.
	 *
	 * @param firstPoint index of the first unused point light
	 * @param traced whether block shapes are available for shadows
	 */
	public void write(FrameUniforms uniforms, int firstPoint, ClientLevel level, Camera camera, float partialTick, float frameSeconds,
			float time, int maxBounces, boolean traced, boolean beamShadows, float haze) {
		this.count = 0;
		this.bounceCount = 0;
		this.cameraLight = 0.0F;
		Vec3 eye = camera.position();
		for (Beam beam : this.beams) {
			if (beam.holder == null) {
				continue;
			}
			LivingEntity holder = beam.holder;
			boolean on = beam.wanted && !holder.isRemoved() && holder.level() == level;
			// An LED behind a capacitor: on almost at once, off with a short afterglow.
			beam.power += ((on ? beam.mode.intensity() : 0.0F) - beam.power) * approach(frameSeconds, on ? 0.035F : 0.05F);
			beam.range += (beam.mode.range() - beam.range) * approach(frameSeconds, 0.05F);
			if (!on && beam.power < 0.004F) {
				beam.holder = null;
				continue;
			}

			boolean firstPerson = HandAnchor.isFirstPerson(holder, camera);
			Vec3 look = firstPerson ? new Vec3(camera.forwardVector()) : holder.getViewVector(partialTick);
			Vec3 from = firstPerson
				? HandAnchor.firstPerson(camera, holder, beam.arm, 0.30F, 0.20F, 0.45F)
				: HandAnchor.thirdPerson(holder, beam.arm, partialTick, look, 1.0F);
			Vec3 aim = (firstPerson ? eye : holder.getEyePosition(partialTick)).add(look.scale(CONVERGENCE)).subtract(from);
			this.target.set((float) aim.x, (float) aim.y, (float) aim.z).normalize();
			if (beam.aimed) {
				// The wrist trails quick turns of the head a little.
				beam.direction.lerp(this.target, approach(frameSeconds, 0.028F)).normalize();
			} else {
				beam.direction.set(this.target);
				beam.range = beam.mode.range();
			}

			boolean submerged = holder.isUnderWater();
			float range = submerged ? beam.range * 0.55F : beam.range;
			float power = beam.power * POWER * supply(beam.charge, time, holder.getId());
			this.color.set(RED * power, GREEN * power, BLUE * power);
			if (submerged) {
				this.color.mul(0.55F, 0.92F, 1.0F);
			}
			float air = haze * (submerged ? 2.6F : 1.0F);
			float shadows = !traced ? 0.0F : beamShadows ? 2.0F : 1.0F;
			uniforms.spot(
				this.count++, (float) (from.x - eye.x), (float) (from.y - eye.y), (float) (from.z - eye.z), range,
				beam.direction.x, beam.direction.y, beam.direction.z, COS_OUTER,
				this.color.x, this.color.y, this.color.z, TIGHTNESS, firstPerson ? 0.75F : 0.45F, SPILL, shadows, air
			);
			this.reflect(uniforms, firstPoint, beam, level, from, eye, range, frameSeconds, maxBounces);
			beam.aimed = true;
			if (firstPerson && this.bounceCount < MAX_BOUNCES) {
				// Stray light around the lens, so that the hand holding the lamp stays visible.
				Vec3 glow = from.subtract(eye).scale(0.55).add(look.scale(0.12)).add(0.0, 0.10, 0.0);
				uniforms.point(
					firstPoint + this.bounceCount++, (float) glow.x, (float) glow.y, (float) glow.z, 1.7F,
					this.color.x * HAND_GLOW, this.color.y * HAND_GLOW, this.color.z * HAND_GLOW, false
				);
			}
			if (firstPerson) {
				this.cameraLight += 0.10F * beam.power * POWER / (beam.distance * beam.distance + NEAR);
			}
		}
	}

	/** Adds a point light where the beam hits something. */
	private void reflect(FrameUniforms uniforms, int firstPoint, Beam beam, ClientLevel level, Vec3 from, Vec3 eye, float range, float frameSeconds, int maxBounces) {
		if (beam.holder == null) {
			return;
		}
		Vec3 to = from.add(beam.direction.x * range * 0.7, beam.direction.y * range * 0.7, beam.direction.z * range * 0.7);
		BlockHitResult hit = level.clip(new ClipContext(from, to, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, beam.holder));
		boolean blocked = hit.getType() != HitResult.Type.MISS;
		Vec3 at = to;
		this.target.set(0.0F);
		if (blocked) {
			Direction face = hit.getDirection();
			float distance = (float) hit.getLocation().distanceTo(from);
			// Lift the light off the surface by about the radius of the bright spot.
			float lift = Mth.clamp(distance * 0.16F, 0.25F, 1.1F);
			at = hit.getLocation().add(face.getStepX() * lift, face.getStepY() * lift, face.getStepZ() * lift);
			BlockState state = level.getBlockState(hit.getBlockPos());
			int surface = ARGB.srgbLerp(0.6F, 0xFF000000 | state.getMapColor(level, hit.getBlockPos()).col, 0xFF808080);
			float strength = BOUNCE * distance * distance / (distance * distance + NEAR);
			float falloff = 1.0F - distance / range;
			strength *= falloff * falloff;
			this.target.set(
				this.color.x * linear(ARGB.red(surface)), this.color.y * linear(ARGB.green(surface)), this.color.z * linear(ARGB.blue(surface))
			).mul(strength * 2.0F);
		}
		if (beam.aimed) {
			// Sweeping across an edge moves the spot by many blocks at once; glide instead of jumping.
			float step = approach(frameSeconds, 0.05F);
			beam.bounceAt = beam.bounceAt.distanceToSqr(at) > 400.0 ? at : beam.bounceAt.lerp(at, step);
			beam.bounceColor.lerp(this.target, step);
		} else {
			beam.bounceAt = at;
			beam.bounceColor.set(this.target);
		}
		beam.distance += ((float) at.distanceTo(from) - beam.distance) * approach(frameSeconds, 0.12F);
		if (beam.bounceColor.x < 0.002F || this.bounceCount >= Math.min(maxBounces, MAX_BOUNCES)) {
			return;
		}
		uniforms.point(
			firstPoint + this.bounceCount++, (float) (beam.bounceAt.x - eye.x), (float) (beam.bounceAt.y - eye.y), (float) (beam.bounceAt.z - eye.z),
			BOUNCE_RANGE, beam.bounceColor.x, beam.bounceColor.y, beam.bounceColor.z, true
		);
	}

	/** Voltage sag: below ten percent charge the lamp gets dimmer and starts to stutter. */
	private static float supply(float charge, float time, int seed) {
		if (charge >= 0.10F) {
			return 1.0F;
		}
		float weak = charge / 0.10F;
		float sag = 0.45F + 0.55F * weak;
		float noise = Mth.sin(time * 31.0F + seed) * Mth.sin(time * 17.3F + seed * 0.7F) + Mth.sin(time * 2.9F + seed) * 0.8F;
		return noise > 0.75F + weak * 0.8F ? sag * 0.25F : sag;
	}

	private static float approach(float seconds, float timeConstant) {
		return 1.0F - (float) Math.exp(-seconds / timeConstant);
	}

	private static float linear(int channel) {
		return (float) Math.pow(channel / 255.0F, 2.2);
	}

	public int count() {
		return this.count;
	}

	public int bounceCount() {
		return this.bounceCount;
	}

	public float cameraLight() {
		return this.cameraLight;
	}
}
