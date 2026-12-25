package net.alicemod.dialogue.understanding;

import java.util.Set;

/** A rough reading of whether a message is friendly, unhappy or neither. */
public enum Sentiment {
	POSITIVE, NEGATIVE, NEUTRAL;

	private static final Set<String> GOOD = Set.of(
		"love", "like", "great", "good", "nice", "awesome", "amazing", "cool", "fun", "happy", "beautiful", "pretty", "best", "wonderful", "thanks", "thank", "yay", "glad", "enjoy", "enjoyed",
		"sweet", "cute", "perfect", "fantastic", "excellent", "excited", "lovely", "yes", "adore", "brilliant", "favorite", "proud", "win", "won"
	);
	private static final Set<String> BAD = Set.of(
		"hate", "bad", "awful", "terrible", "boring", "sad", "angry", "ugly", "worst", "annoying", "stupid", "dumb", "scared", "afraid", "tired", "lonely", "horrible", "sucks", "died", "lost", "dislike",
		"disgusting", "gross", "useless", "sick", "upset", "miserable", "no", "never", "broke", "ruined", "hurt", "hurts"
	);
	private static final Set<String> NEGATIONS = Set.of("not", "no", "never", "hardly");

	public static Sentiment of(String normalized) {
		int score = 0;
		String[] words = normalized.split(" ");
		for (int i = 0; i < words.length; i++) {
			int value = GOOD.contains(words[i]) ? 1 : BAD.contains(words[i]) ? -1 : 0;
			if (value != 0) {
				boolean negated = i > 0 && NEGATIONS.contains(words[i - 1]) || i > 1 && NEGATIONS.contains(words[i - 2]);
				score += negated ? -value : value;
			}
		}
		return score > 0 ? POSITIVE : score < 0 ? NEGATIVE : NEUTRAL;
	}
}
