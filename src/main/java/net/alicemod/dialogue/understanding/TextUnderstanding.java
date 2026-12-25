package net.alicemod.dialogue.understanding;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import net.alicemod.dialogue.DialogueLibrary;
import net.alicemod.dialogue.Topic;
import net.alicemod.memory.Memory;
import net.alicemod.memory.PlayerMemory;
import org.jspecify.annotations.Nullable;

/**
 * Works out what a typed message is about using phrases, key words, known subjects and what she
 * remembers. Runs offline and never pretends: when nothing fits, it says so and she admits it.
 */
public final class TextUnderstanding {
	private static final double CONFIDENT = 2.2;
	private static final double PLAUSIBLE = 1.0;
	private static final Set<String> QUESTION_WORDS = Set.of(
		"what", "who", "where", "when", "why", "how", "which", "do", "does", "did", "can", "could", "are", "is", "will", "would", "have", "has", "should", "am", "was", "were"
	);
	private static final Set<String> SMALL_WORDS = Set.of(
		"a", "an", "the", "i", "you", "it", "is", "are", "am", "to", "of", "and", "or", "in", "on", "at", "do", "does", "did", "me", "my", "your", "this", "that", "be", "with", "for", "about", "tell", "what", "how"
	);

	private static final Set<String> VAGUE = Set.of("it", "this", "that", "these", "those", "them", "you", "your", "here", "there", "so");

	private TextUnderstanding() {
	}

	/** Index of the offered answer this message is a way of saying, or -1. */
	public static int matchOffered(String text, List<String> offered) {
		String said = TextNormalizer.withoutAddress(TextNormalizer.normalize(text));
		Set<String> words = new HashSet<>(List.of(said.split(" ")));
		int best = -1;
		double bestScore = 0.62;
		for (int i = 0; i < offered.size(); i++) {
			String option = TextNormalizer.withoutAddress(TextNormalizer.normalize(offered.get(i)));
			if (option.equals(said)) {
				return i;
			}
			double hits = 0.0;
			double total = 0.0;
			for (String word : new HashSet<>(List.of(option.split(" ")))) {
				double weight = SMALL_WORDS.contains(word) ? 0.25 : 1.0;
				total += weight;
				hits += words.contains(word) ? weight : 0.0;
			}
			double extra = words.stream().filter(w -> !SMALL_WORDS.contains(w)).count();
			double score = total == 0.0 ? 0.0 : hits / Math.max(total, extra);
			if (hits >= 1.0 && score > bestScore) {
				bestScore = score;
				best = i;
			}
		}
		return best;
	}

	/** @param awaiting the fact her last question was about, or null */
	public static Interpretation interpret(DialogueLibrary library, String text, @Nullable String awaiting, PlayerMemory memory) {
		String normalized = TextNormalizer.normalize(text);
		String core = TextNormalizer.withoutAddress(normalized);
		Sentiment sentiment = Sentiment.of(core);
		boolean question = text.strip().endsWith("?") || QUESTION_WORDS.contains(core.split(" ")[0]) && !core.startsWith("do not ");
		Map<String, String> variables = new HashMap<>();
		variables.put("said_text", text.strip());

		Intent.Match match = null;
		boolean asked = text.strip().endsWith("?");
		for (Intent intent : library.intents()) {
			if (asked && intent.attributes().containsKey("question")) {
				continue;
			}
			Intent.Match candidate = intent.match(core);
			if (candidate != null && intent.attributes().containsKey("save") && VAGUE.contains(trimValue(candidate.captures().getOrDefault("value", "something")).split(" ")[0])) {
				// "I love it" says nothing worth keeping.
				continue;
			}
			if (candidate != null && (match == null || candidate.score() > match.score())) {
				match = candidate;
			}
		}

		// An answer to her own question, unless the player is clearly asking or ordering something else.
		String answer = awaiting == null || question ? null : answerValue(core);
		boolean named = awaiting != null && match != null && awaiting.equals(match.intent().attributes().get("save")) && match.captures().containsKey("value");
		if (awaiting != null && !question && !named && (answer == null || match == null || match.score() < 3.6 || match.intent().attributes().containsKey("answer"))) {
			if (answer == null) {
				return result(library, List.of("answered." + awaiting + ".none", "answered.none"), variables, null, null, false, sentiment, true);
			}
			variables.put("answer", answer);
			String subject = findSubject(library, core);
			if (subject != null) {
				variables.put("subject", library.topic(subject).label().toLowerCase(java.util.Locale.ROOT));
			}
			return result(library, List.of("answered." + awaiting, "answered"), variables, awaiting, answer, true, sentiment, true);
		}

		String subject = findSubject(library, core);
		if (match != null && (named || match.score() >= (subject == null ? PLAUSIBLE : CONFIDENT))) {
			variables.putAll(match.captures());
			if (match.captures().containsKey("thing") && match.intent().topic().equals("player.fav")) {
				String favourite = memory.fact("fav_" + match.captures().get("thing").replace(' ', '_'));
				if (favourite != null) {
					variables.put("value", favourite);
				}
			}
			Map<String, String> attributes = match.intent().attributes();
			String saveAs = attributes.get("save");
			String value = match.captures().get("value");
			if (saveAs != null && value != null) {
				if (saveAs.contains("*") && match.captures().containsKey("thing")) {
					saveAs = saveAs.replace("*", match.captures().get("thing").replace(' ', '_'));
				}
				value = trimValue(value);
				variables.put("value", value);
				String before = memory.fact(saveAs);
				if (before != null && !before.equals(value)) {
					variables.put("old_value", before);
				}
				if (saveAs.equals(awaiting)) {
					// "My name is Robin" is as good an answer as "Robin".
					variables.put("answer", value);
					return result(library, List.of("answered." + awaiting, match.intent().topic()), variables, saveAs, value, true, sentiment, true);
				}
			} else {
				saveAs = null;
			}
			// "I love creepers" deserves her opinion on creepers more than a general "noted".
			if (subject != null && attributes.containsKey("subject")) {
				variables.put("subject", library.topic(subject).label().toLowerCase(java.util.Locale.ROOT));
				return new Interpretation(stanceTopic(library.topic(subject), attributes.get("subject")), variables, saveAs, value, true, sentiment, true);
			}
			return new Interpretation(match.intent().topic(), variables, saveAs, value, attributes.containsKey("statement"), sentiment, match.score() >= CONFIDENT);
		}
		boolean recalling = core.contains("remember") || core.contains("recall") || core.contains("that time");
		Memory found = recalling ? memory.findMemory(core) : null;
		if (subject != null && found == null) {
			return new Interpretation(subject, variables, null, null, !question, sentiment, true);
		}
		if (recalling) {
			variables.put("memory_found", found == null ? "" : Integer.toString(memory.memories().indexOf(found)));
			return new Interpretation(found == null ? "recall.unknown" : "recall." + found.kind.id(), variables, null, null, false, sentiment, true);
		}
		if (question) {
			return new Interpretation("fallback.question", variables, null, null, false, sentiment, false);
		}
		int words = core.isEmpty() ? 0 : core.split(" ").length;
		if (words >= 4 && (core.startsWith("i ") || core.startsWith("my ") || core.startsWith("we ") || core.contains(" i "))) {
			return new Interpretation("statement." + sentiment.name().toLowerCase(java.util.Locale.ROOT), variables, null, null, true, sentiment, false);
		}
		if (sentiment != Sentiment.NEUTRAL) {
			return new Interpretation("sentiment." + sentiment.name().toLowerCase(java.util.Locale.ROOT), variables, null, null, false, sentiment, false);
		}
		return new Interpretation("fallback", variables, null, null, words >= 4, sentiment, false);
	}

	/** Whether she sees it like the player does, going by the stance written on her own opinion. */
	private static String stanceTopic(Topic subject, String playerStance) {
		float hers = subject.number("stance", 0.0f);
		boolean likes = playerStance.equals("like");
		if (hers == 0.0f) {
			return subject.id();
		}
		return likes == hers > 0.0f ? (likes ? "agree.like" : "agree.dislike") : (likes ? "disagree.like" : "disagree.dislike");
	}

	private static Interpretation result(
		DialogueLibrary library, List<String> topics, Map<String, String> variables, @Nullable String saveAs, @Nullable String saved, boolean statement, Sentiment sentiment, boolean confident
	) {
		String topic = topics.stream().filter(id -> library.topic(id) != null).findFirst().orElse("fallback");
		return new Interpretation(topic, variables, saveAs, saved, statement, sentiment, confident);
	}

	/** The longest known subject named in the text. */
	public static @Nullable String findSubject(DialogueLibrary library, String core) {
		String[] words = core.split(" ");
		for (int length = Math.min(library.longestSubject(), words.length); length > 0; length--) {
			for (int start = 0; start + length <= words.length; start++) {
				String subject = library.subject(String.join(" ", List.of(words).subList(start, start + length)));
				if (subject != null) {
					return subject;
				}
			}
		}
		return null;
	}

	/** Strips the usual lead-in from an answer; null when the player declines to answer. */
	private static @Nullable String answerValue(String core) {
		if (core.isEmpty() || core.matches("(i )?(do not|dont) (know|care|have one|have any|want to say|want to talk about it)|no|none|nothing|not sure|no idea|never mind|nevermind|skip|pass|nobody|not really|whatever")) {
			return null;
		}
		return trimValue(core.replaceFirst("^(i want to|i would like to|i am going to|i will|i think|i guess|i would say|probably|maybe|definitely|honestly|that would be|it is|it would be|it has to be|my favorite( \\S+)? is|i like|i love|i prefer|i want|i am|to|the) ", ""));
	}

	private static String trimValue(String value) {
		String trimmed = value.replaceFirst(" (because|since|but|so|and i|and my|and it|and the|and you|what is|who are|how are|what about you|how about you|you|too|though|right now|now|today|a lot|very much|most)( .*)?$", "").trim();
		return trimmed.isEmpty() ? value : trimmed;
	}
}
