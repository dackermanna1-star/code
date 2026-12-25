package net.alicemod.entity.ai;

import java.util.EnumSet;
import java.util.Map;
import net.alicemod.brain.AliceBrain;
import net.alicemod.brain.Surroundings;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/** Walks over to something that caught her eye, looks at it properly and perhaps comments on it. */
public final class ExploreGoal extends Goal {
	private final AliceEntity alice;
	private Surroundings.@Nullable Interest interest;
	private BlockPos lastPlace = BlockPos.ZERO;
	private int nextTry = 300;
	private int looking;
	private int walking;

	public ExploreGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE));
	}

	@Override
	public boolean canUse() {
		AliceBrain brain = this.alice.brain();
		if (brain == null || this.alice.tickCount < this.nextTry || brain.surroundings().interest() == null || brain.surroundings().danger()) {
			return false;
		}
		this.nextTry = this.alice.tickCount + 100;
		Surroundings.Interest seen = brain.surroundings().interest();
		if (seen.pos().closerThan(this.lastPlace, 6.0) || this.alice.getRandom().nextInt(3) != 0) {
			return false;
		}
		ServerPlayer player = brain.companion();
		boolean withPlayer = brain.data().mode() == CompanionMode.FOLLOW && player != null;
		BlockPos center = withPlayer ? player.blockPosition() : this.alice.anchor();
		if (!seen.pos().closerThan(center, 11.0) || withPlayer && brain.activityOf(player).speed() > 1.0) {
			return false;
		}
		this.interest = seen;
		return true;
	}

	@Override
	public void start() {
		this.looking = 0;
		this.walking = 0;
		this.lastPlace = this.interest.pos();
		this.alice.brain().emotions().feel(Emotion.CURIOUS, 0.7f, 100, 0);
		this.approach();
	}

	private void approach() {
		Vec3 target = Vec3.atBottomCenterOf(this.interest.pos());
		this.alice.getNavigation().moveTo(this.alice.getNavigation().createPath(BlockPos.containing(target), 1), 0.72);
	}

	@Override
	public boolean canContinueToUse() {
		AliceBrain brain = this.alice.brain();
		if (this.interest == null || brain == null || brain.surroundings().danger() || this.looking > 90 || this.walking > 240) {
			return false;
		}
		ServerPlayer player = brain.companion();
		return brain.data().mode() != CompanionMode.FOLLOW || player == null || player.distanceToSqr(this.alice) < 169.0;
	}

	@Override
	public boolean requiresUpdateEveryTick() {
		return true;
	}

	@Override
	public void tick() {
		AliceBrain brain = this.alice.brain();
		if (this.interest.entity() != null && this.interest.entity().isAlive()) {
			brain.gaze().attend(this.interest.entity(), 10, 0);
		} else {
			brain.gaze().attend(this.interest.pos(), 10, 0);
		}
		if (this.alice.distanceToSqr(Vec3.atCenterOf(this.interest.pos())) > 6.5 && !(this.walking > 20 && this.alice.getNavigation().isDone())) {
			this.walking++;
			return;
		}
		if (this.looking++ == 0) {
			this.alice.getNavigation().stop();
			this.alice.playGesture(Gesture.LEAN_IN);
			brain.reactions().react("interest_" + this.interest.kind(), Map.of("thing", this.interest.name()));
		}
		this.alice.faceTowards(Vec3.atCenterOf(this.interest.pos()), 7.0f);
	}

	@Override
	public void stop() {
		this.interest = null;
		this.alice.getNavigation().stop();
		this.nextTry = this.alice.tickCount + 900 + this.alice.getRandom().nextInt(1200);
	}
}
