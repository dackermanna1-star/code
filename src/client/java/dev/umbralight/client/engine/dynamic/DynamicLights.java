package dev.umbralight.client.engine.dynamic;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import net.minecraft.client.Camera;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.decoration.ItemFrame;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

import dev.umbralight.client.engine.LightSources;
import dev.umbralight.client.gl.FrameUniforms;

/**
 * Light from things that move: held and dropped torches, burning mobs, projectiles and so on.
 *
 * <p>Which entities shine is decided once per tick; positions are interpolated every frame. The most important lights get
 * one of a fixed number of slots and fade in and out when that choice changes, so lights never pop.
 */
public final class DynamicLights {
	private static final double MAX_DISTANCE = 80.0;
	private static final float FADE_PER_SECOND = 7.0F;

	private record Candidate(Entity entity, @Nullable HumanoidArm arm, LightSources.Emission emission, double score) {
	}

	private static final class Slot {
		@Nullable Entity entity;
		@Nullable HumanoidArm arm;
		LightSources.Emission emission;
		boolean wanted;
		boolean traced;
		float level;
	}

	private final List<Candidate> candidates = new ArrayList<>();
	private final Slot[] slots = new Slot[FrameUniforms.MAX_POINTS - FlashlightBeams.MAX_BOUNCES];
	private int count;
	private float cameraLight;

	public DynamicLights() {
		for (int i = 0; i < this.slots.length; i++) {
			this.slots[i] = new Slot();
		}
	}

	public void clear() {
		for (Slot slot : this.slots) {
			slot.entity = null;
			slot.level = 0.0F;
		}
	}

	public void beginTick() {
		this.candidates.clear();
	}

	public void consider(Entity entity, Vec3 camera) {
		double distance = entity.distanceToSqr(camera);
		if (distance > MAX_DISTANCE * MAX_DISTANCE || entity.isSpectator()) {
			return;
		}
		LightSources sources = LightSources.get();
		LightSources.Emission best = sources.ofEntity(entity.getType());
		HumanoidArm arm = null;
		if (entity.displayFireAnimation()) {
			best = brighter(best, sources.fire());
		}
		switch (entity) {
			case LivingEntity living -> {
				boolean submerged = living.isUnderWater();
				for (HumanoidArm side : HumanoidArm.values()) {
					LightSources.Emission held = sources.ofItem(living.getItemHeldByArm(side), submerged);
					if (held != null && (best == null || held.strength() > best.strength())) {
						best = held;
						arm = side;
					}
				}
			}
			case ItemEntity item -> best = brighter(best, sources.ofItem(item.getItem(), item.isInWater()));
			case ItemFrame frame -> best = brighter(best, sources.ofItem(frame.getItem(), frame.isInWater()));
			case FallingBlockEntity falling -> best = brighter(best, sources.ofBlock(falling.getBlockState()));
			default -> {
			}
		}
		if (best != null) {
			this.candidates.add(new Candidate(entity, arm, best, best.strength() / (distance + 12.0)));
		}
	}

	private static LightSources.@Nullable Emission brighter(LightSources.@Nullable Emission a, LightSources.@Nullable Emission b) {
		return a == null || b != null && b.strength() > a.strength() ? b : a;
	}

	/** Assigns the slots. @param limit number of lights allowed by the quality setting */
	public void endTick(int limit) {
		this.candidates.sort(Comparator.comparingDouble(Candidate::score).reversed());
		for (Slot slot : this.slots) {
			slot.wanted = false;
		}
		int chosen = Math.min(this.candidates.size(), Math.min(limit, this.slots.length));
		for (int pass = 0; pass < 2; pass++) {
			// Lights that already have a slot keep it; only then are free slots handed out.
			for (int i = 0; i < chosen; i++) {
				Candidate candidate = this.candidates.get(i);
				Slot slot = this.find(candidate.entity);
				if (slot == null && pass == 1) {
					slot = this.find(null);
				}
				if (slot != null) {
					slot.entity = candidate.entity;
					slot.arm = candidate.arm;
					slot.emission = candidate.emission;
					slot.wanted = true;
					slot.traced = i < Math.max(1, limit / 2);
				}
			}
		}
		this.candidates.clear();
	}

	private @Nullable Slot find(@Nullable Entity entity) {
		for (Slot slot : this.slots) {
			if (slot.entity == entity) {
				return slot;
			}
		}
		return null;
	}

	/** Writes the lights for this frame. @param noise current flame brightness variation */
	public void write(FrameUniforms uniforms, Camera camera, float partialTick, float frameSeconds, float noise, float gain) {
		Vec3 eye = camera.position();
		this.count = 0;
		this.cameraLight = 0.0F;
		for (Slot slot : this.slots) {
			if (slot.entity == null) {
				continue;
			}
			boolean visible = slot.wanted && !slot.entity.isRemoved();
			slot.level = Mth.clamp(slot.level + (visible ? FADE_PER_SECOND : -FADE_PER_SECOND) * frameSeconds, 0.0F, 1.0F);
			if (slot.level <= 0.0F) {
				if (!visible) {
					slot.entity = null;
				}
				continue;
			}
			Vec3 at = position(slot, camera, partialTick);
			LightSources.Emission emission = slot.emission;
			float strength = emission.strength() * gain * slot.level * (1.0F + noise * emission.flicker());
			float range = emission.range() * 1.15F;
			uniforms.point(
				this.count++, (float) (at.x - eye.x), (float) (at.y - eye.y), (float) (at.z - eye.z), range,
				emission.red() * strength, emission.green() * strength, emission.blue() * strength, slot.traced
			);
			float distance = (float) at.distanceToSqr(eye);
			float window = Math.max(0.0F, 1.0F - distance / (range * range));
			this.cameraLight += strength * window * window / (distance + 4.0F);
		}
	}

	private static Vec3 position(Slot slot, Camera camera, float partialTick) {
		Entity entity = slot.entity;
		if (slot.arm != null && entity instanceof LivingEntity living) {
			if (HandAnchor.isFirstPerson(living, camera)) {
				return HandAnchor.firstPerson(camera, living, slot.arm, 0.42F, 0.18F, 0.50F);
			}
			return HandAnchor.thirdPerson(living, slot.arm, partialTick, living.getViewVector(partialTick).multiply(1.0, 0.0, 1.0), 0.6F);
		}
		return entity.getPosition(partialTick).add(0.0, entity.getBbHeight() * 0.6, 0.0);
	}

	public int count() {
		return this.count;
	}

	/** Approximate light level these lights cause around the camera, for eye adaptation. */
	public float cameraLight() {
		return this.cameraLight;
	}
}
