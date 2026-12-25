package net.alicemod.entity.ai;

import java.util.EnumSet;
import net.alicemod.brain.AliceBrain;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.util.LandRandomPos;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Strolls a few steps now and then, never far from the player or from where she was told to wait. */
public final class WanderGoal extends Goal {
	private final AliceEntity alice;
	private @Nullable Vec3 destination;
	private int next = 160;

	public WanderGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE));
	}

	@Override
	public boolean canUse() {
		AliceBrain brain = this.alice.brain();
		if (brain == null || this.alice.tickCount < this.next || this.alice.isPassenger()) {
			return false;
		}
		this.next = this.alice.tickCount + 160 + this.alice.getRandom().nextInt(320);
		ServerPlayer player = brain.companion();
		boolean withPlayer = brain.data().mode() != CompanionMode.STAY && player != null;
		BlockPos center = withPlayer ? player.blockPosition() : this.alice.anchor();
		double range = withPlayer ? 5.5 : 7.0;
		for (int i = 0; i < 5; i++) {
			Vec3 spot = LandRandomPos.getPos(this.alice, 6, 3);
			if (spot != null && spot.distanceToSqr(Vec3.atCenterOf(center)) < range * range && (player == null || spot.distanceToSqr(player.position()) > 2.5)) {
				this.destination = spot;
				return true;
			}
		}
		if (!withPlayer && !this.alice.blockPosition().closerThan(center, range)) {
			this.destination = Vec3.atBottomCenterOf(center);
			return true;
		}
		return false;
	}

	@Override
	public void start() {
		this.alice.getNavigation().moveTo(this.destination.x, this.destination.y, this.destination.z, 0.7);
	}

	@Override
	public boolean canContinueToUse() {
		return !this.alice.getNavigation().isDone();
	}

	@Override
	public void stop() {
		this.destination = null;
		this.alice.getNavigation().stop();
	}
}
