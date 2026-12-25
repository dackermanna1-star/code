package net.alicemod.entity.ai;

import java.util.EnumSet;
import net.alicemod.AliceConfig;
import net.alicemod.brain.AliceBrain;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.alicemod.world.AliceManager;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.vehicle.boat.AbstractBoat;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Walks along with the player like a person would: beside them rather than on their heels, matching
 * their pace, stopping when they stop and catching up when left behind. Only when there is no way
 * to walk there and they are far apart does she get brought along.
 */
public final class FollowGoal extends Goal {
	private static final int LOST_AFTER = 160;

	private final AliceEntity alice;
	private @Nullable ServerPlayer player;
	private float side = 1.0f;
	private int recheck;
	private int stuck;
	private double lastDistance;
	private double slack = 1.0;

	public FollowGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE));
	}

	private @Nullable ServerPlayer target() {
		AliceBrain brain = this.alice.brain();
		if (brain == null) {
			return null;
		}
		ServerPlayer caller = this.alice.comingTo();
		return caller != null ? caller : brain.data().mode() == CompanionMode.FOLLOW ? brain.companion() : null;
	}

	/** How far the player may get before she sets off. Less while they are clearly on the move. */
	private double leash() {
		if (this.alice.comingTo() != null) {
			return 2.2;
		}
		AliceBrain brain = this.alice.brain();
		double keep = AliceConfig.get().followDistance;
		return brain.activityOf(this.player).speed() > 1.5 ? keep + 1.0 : keep + 2.5 + this.slack * 2.0;
	}

	@Override
	public boolean canUse() {
		this.player = this.target();
		return this.player != null && !this.player.isSleeping() && this.alice.distanceToSqr(this.player) > Mth.square(this.leash());
	}

	@Override
	public boolean canContinueToUse() {
		this.player = this.target();
		if (this.player == null || this.player.isSleeping()) {
			return false;
		}
		double keep = this.alice.comingTo() != null ? 2.0 : AliceConfig.get().followDistance;
		boolean moving = this.alice.brain().activityOf(this.player).speed() > 1.5;
		return this.alice.distanceToSqr(this.player) > Mth.square(moving ? keep * 0.7 : keep) || this.alice.isPassenger();
	}

	@Override
	public void start() {
		this.recheck = 0;
		this.stuck = 0;
		this.lastDistance = Double.MAX_VALUE;
		this.alice.standUp();
		this.slack = this.alice.getRandom().nextDouble();
		if (this.alice.getRandom().nextInt(3) == 0) {
			this.side = -this.side;
		}
	}

	@Override
	public void stop() {
		this.alice.getNavigation().stop();
		if (this.alice.comingTo() != null) {
			this.alice.arrived();
		}
		this.player = null;
	}

	@Override
	public void tick() {
		if (this.player == null || this.rideAlong(this.player)) {
			return;
		}
		if (--this.recheck > 0) {
			return;
		}
		this.recheck = this.adjustedTickDelay(8);
		double distance = Math.sqrt(this.alice.distanceToSqr(this.player));
		double pace = this.pace(distance);
		if (!this.walkTo(this.spotBeside(this.player, distance), pace)) {
			this.alice.getNavigation().moveTo(this.player, pace);
		}
		this.watchProgress(distance);
	}

	/** Shares the player's boat, as long as there is room. */
	private boolean rideAlong(ServerPlayer player) {
		Entity vehicle = player.getVehicle();
		if (this.alice.isPassenger()) {
			if (vehicle != this.alice.getVehicle()) {
				this.alice.stopRiding();
			}
			return this.alice.isPassenger();
		}
		return vehicle instanceof AbstractBoat && vehicle.getPassengers().size() < 2 && this.alice.distanceToSqr(vehicle) < 9.0 && this.alice.startRiding(vehicle);
	}

	private double pace(double distance) {
		double pace = this.player.isSprinting() ? 1.2 : this.player.isShiftKeyDown() ? 0.75 : 1.02;
		if (distance > 7.0) {
			pace = Math.max(pace, Mth.clampedLerp((distance - 7.0) / 7.0, 1.08, 1.4));
		}
		return pace;
	}

	/** Slightly behind their shoulder when walking, just next to them otherwise. */
	private Vec3 spotBeside(ServerPlayer player, double distance) {
		if (distance > 14.0) {
			return player.position();
		}
		float yaw = player.getYRot() * Mth.DEG_TO_RAD;
		double right = -Mth.cos(yaw);
		double rightZ = -Mth.sin(yaw);
		double back = Mth.sin(yaw);
		double backZ = -Mth.cos(yaw);
		double reach = Math.min(2.2, AliceConfig.get().followDistance * 0.7);
		return player.position().add(right * reach * this.side + back * 0.9, 0.0, rightZ * reach * this.side + backZ * 0.9);
	}

	private boolean walkTo(Vec3 spot, double pace) {
		Path path = this.alice.getNavigation().createPath(BlockPos.containing(spot), 1);
		return path != null && path.canReach() && this.alice.getNavigation().moveTo(path, pace);
	}

	/** Counts how long she has not been getting closer although she is trying. */
	private void watchProgress(double distance) {
		boolean closer = distance < this.lastDistance - 0.4;
		this.lastDistance = Math.min(distance, this.lastDistance + 0.6);
		if (closer || distance < 10.0) {
			this.stuck = Math.max(0, this.stuck - (closer ? 16 : 4));
			if (distance < 6.0) {
				this.side = this.alice.getNavigation().isStuck() ? -this.side : this.side;
			}
			return;
		}
		this.stuck += 8;
		if (this.stuck > LOST_AFTER || distance > 52.0) {
			this.stuck = 0;
			AliceManager.of(this.player.level().getServer()).bringAlong(this.alice, this.player);
		}
	}
}
