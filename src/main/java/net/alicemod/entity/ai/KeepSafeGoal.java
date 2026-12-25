package net.alicemod.entity.ai;

import java.util.EnumSet;
import net.alicemod.brain.AliceBrain;
import net.alicemod.entity.AliceEntity;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Backs away from monsters, preferably to somewhere near the player rather than into the woods. */
public final class KeepSafeGoal extends Goal {
	private final AliceEntity alice;
	private @Nullable Path escape;

	public KeepSafeGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE));
	}

	private static double comfortable(LivingEntity threat) {
		return threat instanceof Creeper ? 8.0 : 5.0;
	}

	@Override
	public boolean canUse() {
		AliceBrain brain = this.alice.brain();
		LivingEntity threat = brain == null ? null : brain.mainThreat();
		if (threat == null || threat.distanceToSqr(this.alice) > comfortable(threat) * comfortable(threat)) {
			return false;
		}
		ServerPlayer player = brain.companion();
		Vec3 best = null;
		double bestScore = Double.NEGATIVE_INFINITY;
		for (int i = 0; i < 6; i++) {
			Vec3 spot = DefaultRandomPos.getPosAway(this.alice, 10, 5, threat.position());
			if (spot == null || spot.distanceToSqr(threat.position()) < threat.distanceToSqr(this.alice)) {
				continue;
			}
			double score = spot.distanceTo(threat.position()) - (player == null ? 0.0 : 0.7 * spot.distanceTo(player.position()));
			if (score > bestScore) {
				bestScore = score;
				best = spot;
			}
		}
		this.escape = best == null ? null : this.alice.getNavigation().createPath(best.x, best.y, best.z, 0);
		return this.escape != null;
	}

	@Override
	public boolean canContinueToUse() {
		return !this.alice.getNavigation().isDone();
	}

	@Override
	public void start() {
		this.alice.standUp();
		this.alice.getNavigation().moveTo(this.escape, 1.25);
	}

	@Override
	public void stop() {
		this.escape = null;
	}
}
