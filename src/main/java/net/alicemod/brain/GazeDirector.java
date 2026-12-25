package net.alicemod.brain;

import net.alicemod.entity.AliceEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Decides what she looks at. Events ask for attention with a priority and a duration; when nothing
 * does, her eyes wander: a glance at the player, an animal, something interesting, the horizon.
 */
public final class GazeDirector {
	private final AliceEntity body;
	private final RandomSource random;
	private @Nullable Entity entity;
	private @Nullable BlockPos position;
	private int priority = -1;
	private int until;
	private int idleUntil;
	private @Nullable Entity idleEntity;
	private @Nullable Vec3 idlePoint;

	public GazeDirector(AliceEntity body) {
		this.body = body;
		this.random = body.getRandom();
	}

	public void attend(Entity target, int ticks, int priority) {
		if (priority >= this.priority || this.body.tickCount >= this.until) {
			this.entity = target;
			this.position = null;
			this.priority = priority;
			this.until = this.body.tickCount + ticks;
		}
	}

	public void attend(BlockPos target, int ticks, int priority) {
		if (priority >= this.priority || this.body.tickCount >= this.until) {
			this.entity = null;
			this.position = target.immutable();
			this.priority = priority;
			this.until = this.body.tickCount + ticks;
		}
	}

	public void tick(@Nullable ServerPlayer conversing, @Nullable ServerPlayer companion, Surroundings around, boolean dozing) {
		int now = this.body.tickCount;
		if (dozing) {
			this.body.setGaze(-1, null);
			return;
		}
		boolean requested = now < this.until && (this.position != null || this.entity != null && this.entity.isAlive() && this.entity.level() == this.body.level());
		if (!requested) {
			this.priority = -1;
		}
		if (conversing != null && (!requested || this.priority < 2)) {
			this.look(conversing);
			return;
		}
		if (requested) {
			if (this.entity != null) {
				this.look(this.entity);
			} else {
				this.look(Vec3.atCenterOf(this.position), this.position);
			}
			return;
		}
		this.wander(now, companion, around);
	}

	private void wander(int now, @Nullable ServerPlayer companion, Surroundings around) {
		boolean walking = !this.body.getNavigation().isDone();
		if (now >= this.idleUntil || this.idleEntity != null && !this.idleEntity.isAlive()) {
			this.idleUntil = now + 40 + this.random.nextInt(walking ? 60 : 110);
			this.idleEntity = null;
			this.idlePoint = null;
			float roll = this.random.nextFloat();
			if (companion != null && companion.distanceToSqr(this.body) < 144.0 && roll < 0.3f) {
				this.idleEntity = companion;
				this.idleUntil = now + 25 + this.random.nextInt(45);
			} else if (!around.animals().isEmpty() && roll < 0.45f) {
				this.idleEntity = around.animals().get(this.random.nextInt(around.animals().size()));
			} else if (around.interest() != null && roll < 0.55f) {
				this.idlePoint = Vec3.atCenterOf(around.interest().pos());
			} else if (roll < 0.85f) {
				// Somewhere ahead, seldom behind her, and now and then up into the sky or canopy.
				float yaw = (this.body.yBodyRot + (this.random.nextFloat() - 0.5f) * (walking ? 70.0f : 130.0f)) * Mth.DEG_TO_RAD;
				double height = this.random.nextFloat() < 0.15f ? 7.0 : this.random.nextFloat() * 2.5 - 1.2;
				this.idlePoint = this.body.getEyePosition().add(-Mth.sin(yaw) * 12.0, height, Mth.cos(yaw) * 12.0);
			}
		}
		if (this.idleEntity != null) {
			this.look(this.idleEntity);
		} else if (this.idlePoint != null) {
			this.look(this.idlePoint, BlockPos.containing(this.idlePoint));
		} else {
			this.body.setGaze(-1, null);
		}
	}

	private void look(Entity target) {
		this.body.setGaze(target.getId(), null);
		this.body.getLookControl().setLookAt(target, 14.0f, 40.0f);
	}

	private void look(Vec3 point, BlockPos synced) {
		this.body.setGaze(-1, synced);
		this.body.getLookControl().setLookAt(point.x, point.y, point.z, 9.0f, 40.0f);
	}
}
