package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import net.alicemod.dialogue.understanding.Intent;
import org.jspecify.annotations.Nullable;

/**
 * Reads the plain-text dialogue files in {@code data/<namespace>/alice/dialogue}.
 *
 * <pre>
 * # a comment
 * @topic weather.rain "The rain" cooldown=60
 * - (land=desert) [surprised]Rain! In a desert!
 * - [happy]I like the sound of it. | affection+1 once
 *   > Me too. -> weather.rain.agree ; affection+1
 *   > (bond>=2) You would. / Of course you do. -> weather.rain.tease
 *
 * @intent weather.rain
 * ~ (do|did) you like * rain
 * + rain:2 raining:2 wet
 * </pre>
 */
public final class ScriptParser {
	private static final Pattern ATTRIBUTE = Pattern.compile("([a-z_]+)=(\\S+)");
	private static final Pattern LABEL = Pattern.compile("\"([^\"]*)\"");

	private final Map<String, MutableTopic> topics = new LinkedHashMap<>();
	private final List<Intent> intents = new ArrayList<>();
	private final List<String> problems = new ArrayList<>();

	private static final class MutableTopic {
		private final String id;
		private String label = "";
		private final Map<String, String> attributes = new HashMap<>();
		private final List<Line> lines = new ArrayList<>();

		private MutableTopic(String id) {
			this.id = id;
		}
	}

	private static final class PendingLine {
		private Condition when = Condition.ALWAYS;
		private String text = "";
		private final List<Line.Reply> replies = new ArrayList<>();
		private final List<Effect> effects = new ArrayList<>();
		private boolean once;
		private float weight = 1.0f;
		private @Nullable String ask;
		private @Nullable String next;
	}

	public void read(String source, String content) {
		MutableTopic topic = null;
		Intent.Builder intent = null;
		PendingLine pending = null;
		int number = 0;
		for (String raw : content.split("\\R")) {
			number++;
			String line = raw.strip();
			if (line.isEmpty() || line.startsWith("#")) {
				continue;
			}
			try {
				char kind = line.charAt(0);
				if (kind == '@' || kind == '-') {
					this.flush(topic, pending);
					pending = null;
				}
				if (kind == '@') {
					if (intent != null) {
						this.intents.add(intent.build());
						intent = null;
					}
					topic = null;
					String[] words = line.split("\\s+", 3);
					String rest = words.length > 2 ? words[2] : "";
					switch (words[0]) {
						case "@topic" -> topic = this.header(words[1], rest);
						case "@options", "@topics" -> {
							// A bank of answers that belong to no particular line.
							topic = this.header(words[0].substring(1), "");
							pending = new PendingLine();
							pending.text = topic.id + " " + source + " " + number;
						}
						case "@intent" -> intent = new Intent.Builder(words[1], attributes(rest));
						default -> throw new IllegalArgumentException("unknown section " + words[0]);
					}
				} else if (kind == '-' && topic != null) {
					pending = this.line(line.substring(1).strip());
				} else if (kind == '>' && pending != null) {
					pending.replies.add(reply(line.substring(1).strip()));
				} else if (kind == '~' && intent != null) {
					intent.pattern(line.substring(1).strip());
				} else if (kind == '+' && intent != null) {
					intent.keywords(line.substring(1).strip());
				} else {
					throw new IllegalArgumentException("unexpected line");
				}
			} catch (RuntimeException e) {
				this.problems.add(source + ":" + number + ": " + e.getMessage() + " in \"" + line + "\"");
			}
		}
		this.flush(topic, pending);
		if (intent != null) {
			this.intents.add(intent.build());
		}
	}

	private MutableTopic header(String id, String rest) {
		MutableTopic topic = this.topics.computeIfAbsent(id, MutableTopic::new);
		Matcher label = LABEL.matcher(rest);
		if (label.find()) {
			topic.label = label.group(1);
			rest = rest.substring(0, label.start()) + rest.substring(label.end());
		}
		topic.attributes.putAll(attributes(rest));
		return topic;
	}

	private static Map<String, String> attributes(String text) {
		Map<String, String> attributes = new HashMap<>();
		Matcher matcher = ATTRIBUTE.matcher(text);
		while (matcher.find()) {
			attributes.put(matcher.group(1), matcher.group(2));
		}
		return attributes;
	}

	private PendingLine line(String text) {
		PendingLine line = new PendingLine();
		text = condition(text, c -> line.when = c);
		int bar = text.lastIndexOf(" | ");
		if (bar >= 0) {
			for (String word : text.substring(bar + 3).trim().split("\\s+")) {
				if (word.equals("once")) {
					line.once = true;
				} else if (word.startsWith("w=")) {
					line.weight = Float.parseFloat(word.substring(2));
				} else if (word.startsWith("ask=")) {
					line.ask = word.substring(4);
				} else if (word.startsWith("next=")) {
					line.next = word.substring(5);
				} else {
					line.effects.add(Effect.parse(word));
				}
			}
			text = text.substring(0, bar).strip();
		}
		if (text.isEmpty()) {
			throw new IllegalArgumentException("line without text");
		}
		line.text = text;
		return line;
	}

	private static Line.Reply reply(String text) {
		Condition[] when = {Condition.ALWAYS};
		text = condition(text, c -> when[0] = c);
		List<Effect> effects = List.of();
		String target = "";
		int arrow = text.lastIndexOf("->");
		if (arrow >= 0) {
			String rest = text.substring(arrow + 2);
			int semicolon = rest.indexOf(';');
			target = (semicolon < 0 ? rest : rest.substring(0, semicolon)).strip();
			effects = semicolon < 0 ? List.of() : Effect.parseAll(rest.substring(semicolon + 1));
			text = text.substring(0, arrow).strip();
		} else if (text.contains(" ; ")) {
			int semicolon = text.lastIndexOf(" ; ");
			effects = Effect.parseAll(text.substring(semicolon + 3));
			text = text.substring(0, semicolon).strip();
		}
		return new Line.Reply(when[0], List.of(text.split(" / ")), LineText.requiredVariables(text), target, effects, 1.0f);
	}

	private static String condition(String text, java.util.function.Consumer<Condition> sink) {
		if (text.startsWith("(")) {
			int end = text.indexOf(')');
			if (end < 0) {
				throw new IllegalArgumentException("condition is not closed");
			}
			sink.accept(Condition.parse(text.substring(1, end)));
			return text.substring(end + 1).strip();
		}
		return text;
	}

	private void flush(@Nullable MutableTopic topic, @Nullable PendingLine p) {
		if (topic == null || p == null) {
			return;
		}
		int id = (topic.id + "\u0000" + p.text).hashCode();
		topic.lines.add(new Line(
			id, topic.id, p.when, p.text, LineText.requiredVariables(p.text), List.copyOf(p.replies), List.copyOf(p.effects), p.once, p.weight, p.ask, p.next
		));
	}

	public DialogueLibrary build() {
		Map<String, Topic> built = new LinkedHashMap<>();
		this.topics.forEach((id, t) -> built.put(id, new Topic(id, t.label, Map.copyOf(t.attributes), List.copyOf(t.lines))));
		return new DialogueLibrary(built, List.copyOf(this.intents), List.copyOf(this.problems));
	}
}
