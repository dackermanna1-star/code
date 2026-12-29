package dev.criticality.detonation;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.criticality.config.GameplayConfig;
import dev.criticality.destruction.BlastJob;
import dev.criticality.profile.DetonationProfile;
import dev.criticality.profile.DetonationProfile.ResolvedScale;
import dev.criticality.registry.ModRegistries;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.FallingBlockEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.level.ServerExplosion;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Server side of an active detonation: advances the blast wave through entities and terrain. */
public final class Detonation {
	/** Persisted form. The block job resumes at the chunk where it stopped. */
	public static final Codec<Detonation> CODEC = RecordCodecBuilder.create(i -> i.group(
			DetonationInfo.CODEC.fieldOf("info").forGetter(d -> d.info),
			Codec.FLOAT.fieldOf("front").forGetter(d -> d.front),
			Codec.INT.fieldOf("progress").forGetter(Detonation::jobProgress)
	).apply(i, Detonation::new));

	private static final float MAX_BLAST_DAMAGE = 1000.0F;

	private final DetonationInfo info;
	private float front;
	private int savedProgress;

	// Resolved on the first tick, because the registry is not available while decoding saved data.
	private @Nullable DetonationProfile profile;
	private @Nullable ResolvedScale size;
	private @Nullable ShockFront shock;
	private @Nullable BlastJob job;
	private boolean finished;

	private long workNanos;
	private long worstNanos;
	private int workTicks;

	private Detonation(DetonationInfo info, float front, int progress) {
		this.info = info;
		this.front = front;
		this.savedProgress = progress;
	}

	public Detonation(DetonationInfo info) {
		this(info, 0.0F, 0);
	}

	public DetonationInfo info() {
		return info;
	}

	private int jobProgress() {
		return job != null ? job.progress() : savedProgress;
	}

	public boolean isFinished() {
		return finished;
	}

	/** True while blocks are still being changed, or are about to be. */
	public boolean isWorking() {
		return !finished && (profile == null || job != null && !job.isDone());
	}

	/** Share of the affected chunks that has been handled, for {@code /criticality status}. */
	public String describeProgress() {
		return job == null || job.totalChunks() == 0 ? "-" : job.progress() * 100 / job.totalChunks() + "%";
	}

	/** Mean server time per tick spent on this detonation while it was changing the world, in milliseconds. */
	public float averageMillis() {
		return workTicks == 0 ? 0.0F : workNanos / 1.0E6F / workTicks;
	}

	/** Longest single tick of this detonation, in milliseconds. */
	public float worstMillis() {
		return worstNanos / 1.0E6F;
	}

	void tick(ServerLevel level, long deadline) {
		boolean working = isWorking();
		long start = System.nanoTime();
		update(level, deadline);
		if (working) {
			long spent = System.nanoTime() - start;
			workNanos += spent;
			worstNanos = Math.max(worstNanos, spent);
			workTicks++;
		}
	}

	/** @param deadline {@link System#nanoTime} after which no more blocks may be processed this tick */
	private void update(ServerLevel level, long deadline) {
		if (profile == null && !resolve(level)) {
			finished = true;
			return;
		}
		float age = (level.getGameTime() - info.startTick()) / 20.0F;
		if (age < 0.0F) {
			// The clock was turned back, for example with /tick or by restoring a backup.
			finished = true;
			return;
		}
		float previous = front;
		front = shock.radius(age);
		if (previous == 0.0F && front > 0.0F) {
			applyFlash(level);
		}
		float reach = size.blastRadius() * 2.0F;
		if (previous < reach) {
			applyBlast(level, previous, Math.min(front, reach));
		}
		if (job != null && !job.isDone()) {
			job.advance(level, front, deadline);
		}
		finished = age > size.totalSeconds() && (job == null || job.isDone());
	}

	private boolean resolve(ServerLevel level) {
		var holder = level.registryAccess().lookupOrThrow(ModRegistries.DEVICE).get(info.profile());
		if (holder.isEmpty()) {
			return false;
		}
		profile = holder.get().value();
		size = profile.resolve(info.scale());
		shock = ShockFront.of(size.fireballRadius(), info.soundSpeed());
		if (GameplayConfig.get().terrainDestruction && savedProgress >= 0) {
			job = new BlastJob(info, profile, size, savedProgress);
		}
		return true;
	}

	/** Heat travels at the speed of light and only hits what has a direct line to the fireball. */
	private void applyFlash(ServerLevel level) {
		GameplayConfig config = GameplayConfig.get();
		if (!config.entityDamage || profile.blast().damage() <= 0.0F) {
			return;
		}
		Vec3 burst = info.burstPoint().add(0.0, size.fireballRadius() * 0.35, 0.0);
		double range = size.blastRadius() * 1.8;
		DamageSource source = source(level, true);
		for (Entity entity : collect(level, burst, 0.0, range)) {
			if (!(entity instanceof LivingEntity living) || !SightLine.isClear(level, living.getEyePosition(), burst)) {
				continue;
			}
			double distance = living.position().distanceTo(burst);
			float exposure = (float) Math.pow(1.0 - distance / range, 1.5) * profile.blast().damage() * config.damageScale;
			if (exposure > 0.05F) {
				living.igniteForSeconds(2.0F + 10.0F * exposure);
				living.hurtServer(level, source, 4.0F + 36.0F * exposure * exposure);
			}
		}
	}

	private void applyBlast(ServerLevel level, float from, float to) {
		if (to <= from) {
			return;
		}
		GameplayConfig config = GameplayConfig.get();
		Vec3 burst = info.burstPoint();
		DamageSource source = source(level, false);
		for (Entity entity : collect(level, burst, from, to)) {
			float distance = (float) entity.position().distanceTo(burst);
			float pressure = ShockFront.overpressure(distance, size.blastRadius());
			float cover = coverage(level, burst, entity);
			float push = Math.min(pressure * (0.25F + 0.75F * cover), 4.0F);
			Vec3 away = entity.position().subtract(burst).multiply(1.0, 0.35, 1.0).normalize();
			if (!(entity instanceof LivingEntity living) || !living.isSpectator()) {
				entity.push(away.x * push * 1.6, 0.12 * push + 0.25 * Math.min(push, 1.0F), away.z * push * 1.6);
				entity.hurtMarked = true;
			}
			if (pressure > 1.0F && (entity instanceof ItemEntity || entity instanceof FallingBlockEntity)) {
				entity.discard();
				continue;
			}
			if (config.entityDamage) {
				float damage = Math.min(pressure * pressure * 55.0F + pressure * 9.0F, MAX_BLAST_DAMAGE)
						* cover * profile.blast().damage() * config.damageScale;
				if (damage > 0.5F) {
					entity.hurtServer(level, source, damage);
				}
			}
		}
	}

	/** Shelter: solid walls and hills keep most of the wave out, but pressure still leaks around them. */
	private static float coverage(ServerLevel level, Vec3 burst, Entity entity) {
		if (SightLine.isClear(level, entity.getEyePosition(), burst)) {
			return 1.0F;
		}
		// Partially exposed bodies near an edge. Vanilla samples the whole hitbox, but only over short, loaded distances.
		if (entity.distanceToSqr(burst) < 48.0 * 48.0) {
			return Math.max(0.12F, ServerExplosion.getSeenPercent(burst, entity));
		}
		return 0.12F;
	}

	private static List<Entity> collect(ServerLevel level, Vec3 center, double from, double to) {
		List<Entity> found = new ArrayList<>();
		double min = from * from;
		double max = to * to;
		for (Entity entity : level.getAllEntities()) {
			double d = entity.position().distanceToSqr(center);
			if (d <= max && (d > min || from == 0.0) && !entity.isRemoved()) {
				found.add(entity);
			}
		}
		return found;
	}

	private DamageSource source(ServerLevel level, boolean flash) {
		return new DamageSource(level.registryAccess().lookupOrThrow(Registries.DAMAGE_TYPE)
				.getOrThrow(flash ? ModRegistries.FLASH_DAMAGE : ModRegistries.BLAST_DAMAGE), info.burstPoint());
	}
}
