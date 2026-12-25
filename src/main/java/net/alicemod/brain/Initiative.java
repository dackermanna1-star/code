package net.alicemod.brain;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.character.Posture;
import net.alicemod.dialogue.Response;
import net.alicemod.memory.Memory;
import net.alicemod.memory.PlayerMemory;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import org.jspecify.annotations.Nullable;

/**
 * What she does of her own accord: small gestures while standing around, remarks, questions,
 * jokes and "do you remember..." when a quiet moment allows it. If nobody answers, she takes the
 * hint and starts fewer conversations.
 */
public final class Initiative {
	/** Something she said that invites an answer, waiting for the player to walk up and give one. */
	public record Invitation(ServerPlayer player, Response remark, int until) {
	}

	private final AliceBrain brain;
	private final RandomSource random;
	private int nextRemark;
	private int nextGesture = 100;
	/** Small movements that also work while sitting on the ground. */
	private static final Set<Gesture> SEATED = Set.of(Gesture.TUCK_HAIR, Gesture.LOOK_AROUND, Gesture.LOOK_UP, Gesture.STRETCH, Gesture.YAWN, Gesture.SHIVER, Gesture.ADJUST_SLEEVE, Gesture.RUB_ARM);

	private @Nullable Invitation invitation;

	public Initiative(AliceBrain brain) {
		this.brain = brain;
		this.random = brain.body().getRandom();
		this.nextRemark = 900 + this.random.nextInt(900);
	}

	public void tick(@Nullable ServerPlayer companion, Surroundings around) {
		int now = this.brain.body().tickCount;
		if (this.invitation != null && now > this.invitation.until) {
			this.feelIgnored(this.invitation);
			this.invitation = null;
		}
		boolean busy = this.brain.conversation() != null || around.danger();
		if (now >= this.nextGesture) {
			this.nextGesture = now + 130 + this.random.nextInt(260);
			if (!busy && !this.brain.speech().isTalking() && this.brain.body().getPosture() != Posture.DOZING && this.brain.body().getNavigation().isDone()) {
				Gesture gesture = this.idleGesture(around);
				if (!this.brain.body().getPosture().isSeated() || SEATED.contains(gesture)) {
					this.brain.body().playGesture(gesture);
				}
			}
		}
		if (now < this.nextRemark) {
			return;
		}
		float chattiness = this.brain.chattiness();
		if (busy || companion == null || chattiness <= 0.0f || companion.distanceToSqr(this.brain.body()) > 11.0 * 11.0 || this.brain.speech().silence() < 500
			|| this.brain.activityOf(companion).strength(Activity.FIGHTING) > 3.0 || companion.isSleeping()) {
			this.nextRemark = now + 100;
			return;
		}
		PlayerMemory memory = this.brain.memoryOf(companion);
		this.speakUp(companion, memory);
		float patience = 1.0f + Math.min(memory.ignored(), 5) * 0.5f;
		this.nextRemark = now + Math.round((1500 + this.random.nextInt(2100)) * patience / chattiness);
	}

	private void speakUp(ServerPlayer companion, PlayerMemory memory) {
		if (!memory.introduced()) {
			// Somebody has to begin.
			this.brain.remark(companion, "idle.stranger", Map.of(), true);
			return;
		}
		float roll = this.random.nextFloat();
		if (roll < 0.2f) {
			Memory recalled = memory.recall(this.random, this.brain.time(), m -> m.importance() > 0.35f);
			if (recalled != null) {
				Map<String, String> facts = new HashMap<>();
				String topic = this.brain.responderFor(companion).describe(recalled, facts);
				if (this.brain.remark(companion, topic, facts, true)) {
					return;
				}
			}
		}
		String pool = roll < 0.34f ? "idle.question" : roll < 0.44f ? "idle.joke" : roll < 0.52f ? "idle.story" : roll < 0.62f ? "idle.feeling" : "idle.observation";
		if (!this.brain.remark(companion, pool, Map.of(), true)) {
			this.brain.remark(companion, "idle.observation", Map.of(), true);
		}
	}

	private Gesture idleGesture(Surroundings around) {
		float roll = this.random.nextFloat();
		if (around.cold() && roll < 0.35f) {
			return Gesture.SHIVER;
		}
		if (around.hot() && !around.night() && roll < 0.3f) {
			return Gesture.SHIELD_EYES;
		}
		if (this.brain.emotions().arousal() < -0.45f && roll < 0.45f) {
			return Gesture.YAWN;
		}
		if ((around.high() || around.night() && around.openSky()) && roll < 0.3f) {
			return Gesture.LOOK_UP;
		}
		Gesture[] usual = {
			Gesture.TUCK_HAIR, Gesture.SHIFT_WEIGHT, Gesture.LOOK_AROUND, Gesture.ADJUST_SLEEVE, Gesture.STRETCH, Gesture.HANDS_TOGETHER, Gesture.HANDS_ON_HIPS, Gesture.RUB_ARM, Gesture.LOOK_AROUND, Gesture.SHIFT_WEIGHT
		};
		return usual[this.random.nextInt(usual.length)];
	}

	private void feelIgnored(Invitation missed) {
		PlayerMemory memory = this.brain.memoryOf(missed.player);
		if (missed.player.isRemoved() || missed.player.distanceToSqr(this.brain.body()) > 400.0) {
			return;
		}
		memory.countIgnored();
		this.brain.emotions().nudge(-0.05f, -0.03f);
		this.brain.emotions().feel(Emotion.DISAPPOINTED, 0.6f, 60, 1);
		this.brain.gaze().attend(missed.player.blockPosition().below(), 40, 0);
		if (memory.ignored() >= 2) {
			this.brain.reactions().react("ignored");
		}
	}

	void invite(ServerPlayer player, Response remark) {
		if (remark.awaiting() != null || remark.next() != null) {
			this.invitation = new Invitation(player, remark, this.brain.body().tickCount + remark.script().durationTicks() + 900);
		}
	}

	/** Takes the open invitation, if there is one for this player. */
	public @Nullable Invitation accept(ServerPlayer player) {
		Invitation open = this.invitation;
		if (open == null || open.player != player) {
			return null;
		}
		this.invitation = null;
		return open;
	}

	/** Postpones her next idea, because something else has just been going on. */
	public void rest(int ticks) {
		this.nextRemark = Math.max(this.nextRemark, this.brain.body().tickCount + ticks);
	}

	/** Lets her speak up at the next opportunity. */
	public void hurry() {
		this.nextRemark = 0;
	}
}
