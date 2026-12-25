package net.alicemod.dialogue;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * One way of saying something. {@code variables} are the {names} it cannot do without; a line whose
 * variables are unknown is never picked.
 *
 * @param ask the fact the player's next words answer, if this line is a question
 * @param next a topic that carries this one on, offered as "go on"
 */
public record Line(
	int id, String topic, Condition when, String text, List<String> variables, List<Reply> replies, List<Effect> effects,
	boolean once, float weight, @Nullable String ask, @Nullable String next
) {
	/** An answer the player can give. An empty target means she reacts with a short acknowledgement. */
	public record Reply(Condition when, List<String> variants, List<String> variables, String target, List<Effect> effects, float weight) {
	}

	public boolean isAvailable(Facts facts) {
		return this.when.test(facts) && this.variables.stream().allMatch(facts::has);
	}

	public int specificity() {
		return this.when.specificity() + this.variables.size();
	}
}
