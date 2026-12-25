package net.alicemod.brain;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.dialogue.DialogueLibrary;
import net.alicemod.dialogue.Topic;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import org.jspecify.annotations.Nullable;

/**
 * Turns events into behaviour. Every reaction is a topic called {@code react.<name>} whose header says how
 * it feels and how often it may be spoken about: {@code priority} 0 is small talk, 1 a normal remark, 2
 * important, 3 a warning that interrupts anything. Her face and body always react; words are
 * rationed, because a companion who comments on everything is worse than a silent one.
 */
public final class ReactionDirector {
	/** Ticks of silence wanted before speaking again, by priority. */
	private static final int[] QUIET_TIME = {1100, 460, 60, 0};

	private record Pending(String id, Map<String, String> facts, @Nullable Entity entity, @Nullable BlockPos pos, int due, int patience) {
		private Pending later(int ticks) {
			return new Pending(this.id, this.facts, this.entity, this.pos, this.due + ticks, this.patience - ticks);
		}
	}

	private final AliceBrain brain;
	private final RandomSource random;
	private final Map<String, Long> nextAllowed = new HashMap<>();
	private final List<Pending> pending = new ArrayList<>();
	private String last = "";

	public ReactionDirector(AliceBrain brain) {
		this.brain = brain;
		this.random = brain.body().getRandom();
	}

	public void react(String id) {
		this.react(id, Map.of(), null, null);
	}

	public void react(String id, Map<String, String> facts) {
		this.react(id, facts, null, null);
	}

	public void react(String id, Map<String, String> facts, @Nullable Entity entity) {
		this.react(id, facts, entity, null);
	}

	/** {@code entity} or {@code pos} is what she turns to. */
	public void react(String id, Map<String, String> facts, @Nullable Entity entity, @Nullable BlockPos pos) {
		Topic topic = DialogueLibrary.current().topic("react." + id);
		long now = this.brain.time();
		if (topic == null || now < this.nextAllowed.getOrDefault(id, 0L)) {
			return;
		}
		this.nextAllowed.put(id, now + Math.round(topic.number("cooldown", 60) * 20.0f));
		int priority = (int) topic.number("priority", 1);
		// People need a moment to take something in. Danger is faster.
		int delay = Math.round(topic.number("delay", priority >= 3 ? 2 : 6 + this.random.nextInt(12)));
		this.pending.add(new Pending(id, facts, entity, pos, this.brain.body().tickCount + delay, Math.round(topic.number("insist", 0) * 20.0f)));
	}

	public void tick() {
		if (this.pending.isEmpty()) {
			return;
		}
		int now = this.brain.body().tickCount;
		for (Pending reaction : List.copyOf(this.pending)) {
			if (now >= reaction.due) {
				this.pending.remove(reaction);
				if (reaction.patience > 0 && this.brain.speech().isTalking()) {
					// Worth finishing the sentence for.
					this.pending.add(reaction.later(10));
				} else {
					this.perform(reaction);
				}
			}
		}
	}

	private void perform(Pending reaction) {
		Topic topic = DialogueLibrary.current().topic("react." + reaction.id);
		if (topic == null) {
			return;
		}
		this.last = reaction.id;
		int priority = Math.clamp((int) topic.number("priority", 1), 0, 3);
		Emotion emotion = Emotion.byName(topic.text("emotion", ""));
		if (emotion != null) {
			this.brain.emotions().feel(emotion, topic.number("intensity", 0.9f), 50 + priority * 25, Math.max(1, priority));
		}
		int attention = Math.round(topic.number("look", 3.0f) * 20.0f);
		if (reaction.entity != null && reaction.entity.isAlive()) {
			this.brain.gaze().attend(reaction.entity, attention, priority);
		} else if (reaction.pos != null) {
			this.brain.gaze().attend(reaction.pos, attention, priority);
		}
		boolean seated = this.brain.body().getPosture().isSeated();
		Gesture gesture = Gesture.byName(topic.text("gesture", ""));
		if (gesture != null && !seated) {
			this.brain.body().playGesture(gesture);
		}
		if (!this.mayTalk(topic, priority)) {
			return;
		}
		if (this.brain.conversation() != null) {
			if (priority >= 3) {
				this.brain.conversation().interrupt("react." + reaction.id, reaction.facts);
			}
			return;
		}
		this.brain.remark("react." + reaction.id, reaction.facts, priority >= 2);
	}

	private boolean mayTalk(Topic topic, int priority) {
		float chattiness = this.brain.chattiness();
		if (priority >= 3 || topic.number("insist", 0) > 0 && !this.brain.speech().isTalking()) {
			return true;
		}
		if (chattiness <= 0.0f || this.random.nextFloat() > topic.number("chance", 0.8f) * Math.min(1.0f, 0.4f + chattiness * 0.6f)) {
			return false;
		}
		return !this.brain.speech().isTalking() && this.brain.speech().silence() > QUIET_TIME[priority] / Math.max(0.25f, chattiness);
	}

	/** Name of the last reaction that was carried out. */
	public String last() {
		return this.last;
	}

	/** Keeps a reaction quiet for a while, for instance because she already talked about it. */
	public void suppress(String id, int ticks) {
		this.nextAllowed.put(id, this.brain.time() + ticks);
	}
}
