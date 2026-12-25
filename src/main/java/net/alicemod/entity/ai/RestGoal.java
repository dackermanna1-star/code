package net.alicemod.entity.ai;

import java.util.EnumSet;
import net.alicemod.brain.AliceBrain;
import net.alicemod.brain.Surroundings;
import net.alicemod.character.Posture;
import net.alicemod.entity.AliceEntity;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.goal.Goal;
import org.jspecify.annotations.Nullable;

/** Sits down when it looks like they will be here for a while, and dozes off late at night. */
public final class RestGoal extends Goal {
	private static final double GET_UP_DISTANCE = 9.0;

	private final AliceEntity alice;
	private int nextThought;
	private int until;

	public RestGoal(AliceEntity alice) {
		this.alice = alice;
		this.setFlags(EnumSet.of(Flag.MOVE, Flag.JUMP));
	}

	private boolean isPossible() {
		AliceBrain brain = this.alice.brain();
		return brain != null && this.alice.onGround() && !this.alice.isInWater() && !this.alice.isPassenger() && !brain.surroundings().danger() && !this.alice.isOnFire();
	}

	private boolean playerRests(@Nullable ServerPlayer player, int seconds) {
		return player != null && (player.isSleeping() || this.alice.brain().activityOf(player).stillFor() > seconds);
	}

	@Override
	public boolean canUse() {
		if (!this.isPossible()) {
			return false;
		}
		if (this.alice.wantsToSit()) {
			this.until = 0;
			return true;
		}
		if (this.alice.tickCount < this.nextThought || this.alice.brain().conversation() != null) {
			return false;
		}
		this.nextThought = this.alice.tickCount + 200 + this.alice.getRandom().nextInt(300);
		Surroundings around = this.alice.brain().surroundings();
		ServerPlayer player = this.alice.brain().companion();
		boolean waiting = player == null || player.distanceToSqr(this.alice) > 400.0;
		float inclination = (this.playerRests(player, 45) ? 0.7f : waiting ? 0.35f : 0.0f) + (around.campfireNear() ? 0.35f : 0.0f) + (around.night() ? 0.15f : 0.0f);
		if (around.raining() && around.openSky()) {
			inclination *= 0.2f;
		}
		this.until = this.alice.tickCount + 700 + this.alice.getRandom().nextInt(1400);
		return this.alice.getRandom().nextFloat() < inclination;
	}

	@Override
	public boolean canContinueToUse() {
		if (!this.isPossible()) {
			return false;
		}
		if (this.alice.wantsToSit()) {
			return true;
		}
		ServerPlayer player = this.alice.brain().companion();
		boolean left = player != null && this.alice.brain().data().mode() == net.alicemod.entity.CompanionMode.FOLLOW && player.distanceToSqr(this.alice) > GET_UP_DISTANCE * GET_UP_DISTANCE;
		return !left && (this.alice.tickCount < this.until || this.playerRests(player, 45) || this.alice.getPosture() == Posture.DOZING && this.alice.brain().surroundings().night());
	}

	@Override
	public void start() {
		this.alice.getNavigation().stop();
		this.alice.setPosture(Posture.SITTING);
	}

	@Override
	public void tick() {
		AliceBrain brain = this.alice.brain();
		ServerPlayer player = brain.companion();
		boolean late = brain.surroundings().phase().equals("midnight") || player != null && player.isSleeping();
		boolean quiet = brain.conversation() == null && !brain.speech().isTalking() && brain.speech().silence() > 300;
		boolean undisturbed = player == null || player.isSleeping() || brain.activityOf(player).stillFor() > 30 || player.distanceToSqr(this.alice) > 100.0;
		this.alice.setPosture(late && quiet && undisturbed ? Posture.DOZING : Posture.SITTING);
	}

	@Override
	public void stop() {
		this.alice.setPosture(Posture.STANDING);
		this.nextThought = this.alice.tickCount + 600;
	}
}
