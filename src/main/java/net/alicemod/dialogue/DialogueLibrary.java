package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import net.alicemod.character.Emotion;
import net.alicemod.dialogue.understanding.Intent;
import net.alicemod.speech.SpeechScript;
import org.jspecify.annotations.Nullable;

/** All of Alice's writing, ready to be searched. Immutable; replaced as a whole on /reload. */
public final class DialogueLibrary {
	/** Targets handled in code because they depend on what she remembers. */
	public static final Set<String> VIRTUAL_TOPICS = Set.of("!recall", "!quote", "!again", "!gift");

	private static volatile DialogueLibrary current = new DialogueLibrary(Map.of(), List.of(), List.of());

	private final Map<String, Topic> topics;
	private final List<Intent> intents;
	private final List<String> problems;
	/** Word or phrase to the subject topic it names, e.g. "creepers" to "opinion.creeper". */
	private final Map<String, String> subjects = new HashMap<>();
	private int longestSubject = 1;

	DialogueLibrary(Map<String, Topic> topics, List<Intent> intents, List<String> problems) {
		this.topics = topics;
		this.intents = intents;
		this.problems = problems;
		for (Topic topic : topics.values()) {
			for (String word : topic.text("about", "").split(",")) {
				if (!word.isEmpty()) {
					String phrase = word.replace('_', ' ');
					this.subjects.put(phrase, topic.id());
					this.longestSubject = Math.max(this.longestSubject, phrase.split(" ").length);
				}
			}
		}
	}

	public static DialogueLibrary current() {
		return current;
	}

	public static void install(DialogueLibrary library) {
		current = library;
	}

	public @Nullable Topic topic(String id) {
		return this.topics.get(id);
	}

	public Map<String, Topic> topics() {
		return this.topics;
	}

	public List<Intent> intents() {
		return this.intents;
	}

	public @Nullable String subject(String phrase) {
		return this.subjects.get(phrase);
	}

	public int longestSubject() {
		return this.longestSubject;
	}

	public int lineCount() {
		return this.topics.values().stream().mapToInt(t -> t.lines().size()).sum();
	}

	/** Everything wrong with the scripts: syntax, unknown tags and links to topics that do not exist. */
	public List<String> validate() {
		Set<String> found = new TreeSet<>(this.problems);
		Map<Integer, Line> seen = new HashMap<>();
		for (Topic topic : this.topics.values()) {
			if (topic.lines().isEmpty()) {
				found.add("topic " + topic.id() + " has no lines");
			}
			String emotion = topic.text("emotion", "");
			if (!emotion.isEmpty() && Emotion.byName(emotion) == null) {
				found.add("topic " + topic.id() + " uses unknown emotion " + emotion);
			}
			for (Line line : topic.lines()) {
				if (seen.put(line.id(), line) != null) {
					found.add("duplicate line in " + topic.id() + ": " + line.text());
				}
				String shown = SpeechScript.parse(line.text().replaceAll("<([^<>|]*)[^<>]*>", "$1")).text();
				if (shown.contains("[") || shown.contains("]")) {
					found.add("unknown tag in " + topic.id() + ": " + line.text());
				}
				if (line.next() != null && !this.topics.containsKey(line.next())) {
					found.add(topic.id() + " continues with missing topic " + line.next());
				}
				for (Line.Reply reply : line.replies()) {
					if (!reply.target().isEmpty() && !reply.target().equals("end") && !VIRTUAL_TOPICS.contains(reply.target()) && !this.topics.containsKey(reply.target())) {
						found.add(topic.id() + " has an answer leading to missing topic " + reply.target());
					}
				}
			}
		}
		for (Intent intent : this.intents) {
			if (!VIRTUAL_TOPICS.contains(intent.topic()) && !this.topics.containsKey(intent.topic())) {
				found.add("intent leads to missing topic " + intent.topic());
			}
		}
		return new ArrayList<>(found);
	}
}
