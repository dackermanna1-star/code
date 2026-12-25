package net.alicemod.entity.ai;

import java.util.EnumSet;
import net.alicemod.brain.AliceBrain;
import net.alicemod.entity.AliceEntity;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.phys.Vec3;

/** While talking: stays put, turns to the other person and keeps a comfortable distance. */
public final class ConversationGoal extends Goal {
	private static final double TOO_CLOSE = 1.25;
	private static final double TOO_FAR = 3.6;

	private final AliceEntity alice;

	public ConversationGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE));
	}

	private ServerPlayer partner() {
		AliceBrain brain = this.alice.brain();
		return brain == null ? null : brain.talkingWith();
	}

	@Override
	public boolean canUse() {
		return this.partner() != null;
	}

	@Override
	public void start() {
		this.alice.getNavigation().stop();
	}

	@Override
	public boolean requiresUpdateEveryTick() {
		return true;
	}

	@Override
	public void tick() {
		ServerPlayer partner = this.partner();
		if (partner == null) {
			return;
		}
		double distance = Math.sqrt(partner.distanceToSqr(this.alice));
		boolean seated = this.alice.getPosture().isSeated();
		if (distance > TOO_FAR) {
			if (this.alice.getNavigation().isDone()) {
				this.alice.standUp();
				this.alice.getNavigation().moveTo(partner, 0.95);
			}
			return;
		}
		if (distance < 2.6) {
			this.alice.getNavigation().stop();
		}
		if (!seated) {
			this.alice.faceTowards(partner.position(), 9.0f);
			if (distance < TOO_CLOSE && this.alice.onGround()) {
				// A small step back when somebody stands on her toes.
				Vec3 back = this.alice.position().subtract(partner.position()).multiply(1.0, 0.0, 1.0);
				if (back.lengthSqr() > 1.0e-4) {
					back = back.normalize().scale(0.035);
					this.alice.setDeltaMovement(this.alice.getDeltaMovement().add(back.x, 0.0, back.z));
				}
			}
		}
	}
}
