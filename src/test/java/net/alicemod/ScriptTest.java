package net.alicemod;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import net.alicemod.character.Emotion;
import net.alicemod.dialogue.DialogueLibrary;
import net.alicemod.dialogue.Facts;
import net.alicemod.dialogue.Line;
import net.alicemod.dialogue.Topic;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.RelationshipLevel;
import net.alicemod.speech.SpeechScript;
import org.junit.jupiter.api.Test;

/** Checks the writing itself: that it parses, leads somewhere and covers everything the code asks for. */
class ScriptTest {
	private static final Set<String> KNOWN = Set.of((
		"time night day day_number weather raining thunder snowing biome land dim cold hot underground deep indoors high outside dark water lava campfire structure danger hostiles hostile animal "
			+ "player knows_name hp hurt hungry armored sneaking swimming riding holding holding_kind can_gift doing last_crafted last_killed bond trust affection days minutes conversations deaths gifts "
			+ "memories statements places introduced ignored hurt_her sore since_talk first_today emotion mood resting wounded mode companion carrying knows_home home home_dir home_dist at_home "
			+ "knows_death death death_dir death_dist at_death christmas new_year halloween turn "
			// Supplied with particular topics.
			+ "answer value old_value subject what where ago times quote last_text turns item gift_kind given_before kills cause thing find trouble said_text"
	).split(" "));
	private static final Pattern FAMILY = Pattern.compile("(fact|said|has|visited|did|total)[._].+");

	@Test
	void scriptsAreValid() {
		assertEquals(List.of(), Scripts.load().validate());
	}

	@Test
	void thereIsPlentyToSay() {
		DialogueLibrary library = Scripts.load();
		System.out.println(library.lineCount() + " lines, " + library.topics().size() + " topics, " + library.intents().size() + " intents");
		assertTrue(library.lineCount() > 1000);
	}

	@Test
	void everyFactExists() {
		Set<String> unknown = new TreeSet<>();
		for (Topic topic : Scripts.load().topics().values()) {
			for (Line line : topic.lines()) {
				List<String> names = new ArrayList<>(line.when().names());
				names.addAll(line.variables());
				line.replies().forEach(r -> {
					names.addAll(r.when().names());
					names.addAll(r.variables());
				});
				for (String name : names) {
					if (!KNOWN.contains(name) && !FAMILY.matcher(name).matches()) {
						unknown.add(topic.id() + ": " + name);
					}
				}
			}
		}
		assertEquals(Set.of(), unknown);
	}

	/** Every topic named in the code, including the reactions, has been written. */
	@Test
	void codeAndWritingAgree() throws IOException {
		DialogueLibrary library = Scripts.load();
		Set<String> wanted = new TreeSet<>(Set.of(
			"greet", "intro", "bye", "busy", "not_now", "ack", "fallback", "fallback.question", "change_topic", "ask", "options", "topics", "answered", "answered.none", "repeat", "recall.nothing", "recall.unknown",
			"recall.statement", "statement.positive", "statement.negative", "statement.neutral", "sentiment.positive", "sentiment.negative", "agree.like", "agree.dislike", "disagree.like", "disagree.dislike",
			"gift.loved", "gift.liked", "gift.neutral", "gift.disliked", "gift.repeat", "idle.observation", "idle.question", "idle.joke", "idle.story", "idle.feeling", "react.reunion"
		));
		for (MemoryKind kind : MemoryKind.values()) {
			wanted.add("recall." + kind.id());
		}
		for (RelationshipLevel level : RelationshipLevel.values()) {
			if (level != RelationshipLevel.STRANGER) {
				wanted.add("react.bond_" + level.id());
			}
		}
		Pattern reaction = Pattern.compile("(?:react|witness|announceArrival)\\((?:player, |companion, )?\"([a-z_]+[a-z])\"");
		Pattern choice = Pattern.compile("(?:react|witness)\\((?:player, )?[^\"\\n]*\\? \"([a-z_]+)\" : \"([a-z_]+)\"");
		for (Path source : Scripts.sources()) {
			String code = Files.readString(source);
			Matcher matcher = reaction.matcher(code);
			while (matcher.find()) {
				wanted.add("react." + matcher.group(1));
			}
			matcher = choice.matcher(code);
			while (matcher.find()) {
				wanted.add("react." + matcher.group(1));
				wanted.add("react." + matcher.group(2));
			}
		}
		wanted.removeIf(id -> library.topic(id) != null);
		assertEquals(Set.of(), wanted);
	}

	/** Nothing was written that can never be heard. */
	@Test
	void everyTopicCanBeReached() throws IOException {
		DialogueLibrary library = Scripts.load();
		Set<String> reached = new HashSet<>();
		Deque<String> open = new ArrayDeque<>();
		StringBuilder code = new StringBuilder();
		for (Path source : Scripts.sources()) {
			code.append(Files.readString(source));
		}
		for (String id : library.topics().keySet()) {
			String name = id.startsWith("react.") ? id.substring(6) : id;
			boolean composed = Stream.of("recall.", "answered", "gift.", "statement.", "sentiment.", "react.bond_", "react.interest_", "react.arrive_", "opinion.", "learned.").anyMatch(id::startsWith);
			if (composed || code.indexOf("\"" + name + "\"") >= 0) {
				open.add(id);
			}
		}
		library.intents().forEach(i -> open.add(i.topic()));
		while (!open.isEmpty()) {
			String id = open.poll();
			Topic topic = library.topic(id);
			if (topic == null || !reached.add(id)) {
				continue;
			}
			for (Line line : topic.lines()) {
				if (line.next() != null) {
					open.add(line.next());
				}
				line.replies().forEach(r -> open.add(r.target()));
			}
		}
		Set<String> silent = new TreeSet<>(library.topics().keySet());
		silent.removeAll(reached);
		assertEquals(Set.of(), silent);
	}

	/** In a bare situation with nothing special going on, everything asked for still gets an answer. */
	@Test
	void conversationTopicsAlwaysHaveALine() {
		DialogueLibrary library = Scripts.load();
		Facts plain = new Facts().put("player", "Robin").put("biome", "plains").put("land", "plains").put("time", "noon").put("day", "true").put("mood", "fine").put("mode", "follow").put("doing", "nothing")
			.put("bond", 0).put("weather", "clear").put("dim", "overworld").put("holding", "stick");
		Set<String> stuck = new TreeSet<>();
		Set<String> targets = new HashSet<>();
		library.intents().forEach(i -> targets.add(i.topic()));
		for (Topic topic : library.topics().values()) {
			for (Line line : topic.lines()) {
				line.replies().stream().filter(r -> r.when().equals(net.alicemod.dialogue.Condition.ALWAYS)).forEach(r -> targets.add(r.target()));
				if (line.next() != null) {
					targets.add(line.next());
				}
			}
		}
		Facts supplied = plain.put("answer", "x").put("value", "x").put("subject", "x").put("what", "x").put("where", "x").put("ago", "x").put("times", 1).put("item", "x").put("last_text", "x").put("fact.fav_color", "x");
		for (String target : targets) {
			Topic topic = library.topic(target);
			if (topic != null && topic.lines().stream().noneMatch(l -> l.isAvailable(supplied))) {
				stuck.add(target);
			}
		}
		assertEquals(Set.of(), stuck);
	}

	@Test
	void linesFitTheWindow() {
		Set<String> problems = new TreeSet<>();
		Map<String, Integer> emotions = new HashMap<>();
		for (Topic topic : Scripts.load().topics().values()) {
			if (topic.id().equals("options") || topic.id().equals("topics")) {
				continue;
			}
			for (Line line : topic.lines()) {
				SpeechScript script = SpeechScript.parse(line.text());
				if (script.text().length() > 215) {
					problems.add(topic.id() + ": " + script.text().length() + " characters");
				}
				script.cues().stream().filter(c -> c.type() == SpeechScript.CueType.EMOTION).forEach(c -> emotions.merge(Emotion.byIndex(c.value()).id(), 1, Integer::sum));
			}
		}
		assertEquals(Set.of(), problems);
		System.out.println("emotions in the writing: " + emotions);
		assertTrue(emotions.size() >= 23, "only " + emotions.keySet());
	}
}
