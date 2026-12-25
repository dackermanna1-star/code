package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import net.alicemod.brain.AliceBrain;
import net.alicemod.brain.WorldClock;
import net.alicemod.dialogue.understanding.Interpretation;
import net.alicemod.dialogue.understanding.TextUnderstanding;
import net.alicemod.memory.Bond;
import net.alicemod.memory.Memory;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.speech.SpeechScript;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import org.jspecify.annotations.Nullable;

/**
 * Composes what Alice says about a topic to one player: picks a line that fits the situation,
 * fills it in, sometimes adds a question of her own, and works out sensible things to answer.
 */
public final class Responder {
	private static final int OFFERS = 4;
	private static final String[] STORY_PROMPTS = {"Go on.", "And then?", "What happened next?", "Tell me the rest."};
	private static final String[] PROMPTS = {"Go on.", "I'm listening.", "What is it?", "Yes?"};

	private final AliceBrain brain;
	private final ServerPlayer player;
	private final PlayerMemory memory;
	private final RandomSource random;
	/** What was talked about in this conversation, so that it is not offered again straight away. */
	private final Set<String> visited = new HashSet<>();
	private int sinceQuestion;

	public Responder(AliceBrain brain, ServerPlayer player) {
		this.brain = brain;
		this.player = player;
		this.memory = brain.memoryOf(player);
		this.random = brain.body().getRandom();
	}

	/** @param casual true for remarks in passing, which carry no question of their own and no answers */
	public @Nullable Response respond(String topicId, Map<String, String> extra, boolean casual, boolean freshOnly) {
		DialogueLibrary library = DialogueLibrary.current();
		Map<String, String> variables = new HashMap<>(extra);
		String resolved = this.resolve(topicId, variables);
		Facts facts = this.brain.facts(this.player).putAll(variables);
		Topic topic = library.topic(resolved);
		long now = this.brain.time();
		Line line = freshOnly ? LinePicker.pickFresh(topic, facts, this.memory, now, this.random) : LinePicker.pick(topic, facts, this.memory, now, this.random);
		if (line == null) {
			return null;
		}
		this.memory.markSaid(line.id(), now);
		this.visited.add(topicId);
		this.noteTopic(resolved, now);

		String markup = LineText.fill(line.text(), facts, this.random);
		String awaiting = line.ask();
		List<Line.Reply> replies = line.replies();
		String next = line.next();
		this.sinceQuestion++;
		if (!casual && awaiting == null && next == null && replies.isEmpty() && this.sinceQuestion >= 2 && !topic.attributes().containsKey("closed") && this.random.nextFloat() < 0.5f) {
			Line question = this.question(library, facts, now);
			if (question != null) {
				this.memory.markSaid(question.id(), now);
				markup = markup + "[..] " + LineText.fill(question.text(), facts, this.random);
				awaiting = question.ask();
				replies = question.replies();
			}
		}
		if (awaiting != null) {
			this.sinceQuestion = 0;
		}
		SpeechScript script = SpeechScript.parse(markup);
		List<Offer> offers = casual ? List.of() : this.offers(library, facts, replies, next, now);
		return new Response(resolved, script, offers, line.effects(), awaiting, next);
	}

	/** Things she wonders about and does not know yet. */
	private @Nullable Line question(DialogueLibrary library, Facts facts, long now) {
		return LinePicker.pick(library.topic("ask"), facts, this.memory, now, this.random, true, line -> line.ask() == null || this.memory.fact(line.ask()) == null);
	}

	private void noteTopic(String topic, long now) {
		this.visited.add(topic);
		String root = topic.contains(".") ? topic.substring(0, topic.indexOf('.')) : topic;
		long day = WorldClock.day(this.brain.body().level());
		PlayerMemory.TopicRecord before = this.memory.topic(root);
		if (before == null || before.lastDay() != day) {
			// Only the first time a subject comes up on a day brings them closer.
			this.memory.gain(Bond.Source.TALK, Bond.Axis.FAMILIARITY, 0.4f, day);
			this.memory.gain(Bond.Source.TALK, Bond.Axis.AFFECTION, 0.18f, day);
		}
		this.memory.touchTopic(root, day, now);
		if (!root.equals(topic)) {
			this.memory.touchTopic(topic, day, now);
		}
	}

	/** Replaces the virtual topics by real ones about a particular memory. */
	private String resolve(String topic, Map<String, String> variables) {
		long now = this.brain.time();
		switch (topic) {
			case "!recall" -> {
				Memory memory = this.memory.recall(this.random, now, m -> true);
				if (memory == null) {
					return this.memory.statements().isEmpty() ? "recall.nothing" : this.resolve("!quote", variables);
				}
				return this.describe(memory, variables);
			}
			case "!quote" -> {
				List<PlayerMemory.Statement> statements = this.memory.statements().stream().filter(s -> now - s.time() > 6000).toList();
				if (statements.isEmpty()) {
					return "recall.nothing";
				}
				PlayerMemory.Statement statement = statements.get(this.random.nextInt(statements.size()));
				variables.put("quote", statement.text());
				variables.put("ago", WorldClock.ago(statement.day(), WorldClock.day(this.brain.body().level())));
				return "recall.statement";
			}
			case "!again" -> {
				variables.put("last_text", this.brain.speech().lastText());
				return "repeat";
			}
			default -> {
				String found = variables.get("memory_found");
				if (found != null && !found.isEmpty() && topic.startsWith("recall.")) {
					return this.describe(this.memory.memories().get(Integer.parseInt(found)), variables);
				}
				return topic;
			}
		}
	}

	public String describe(Memory memory, Map<String, String> variables) {
		memory.markRecalled(this.brain.time());
		variables.put("what", memory.subject);
		variables.put("where", memory.where);
		variables.put("ago", WorldClock.ago(memory.day, WorldClock.day(this.brain.body().level())));
		variables.put("times", Integer.toString(memory.count()));
		return "recall." + memory.kind.id();
	}

	// --- answers ----------------------------------------------------------------------------

	private List<Offer> offers(DialogueLibrary library, Facts facts, List<Line.Reply> own, @Nullable String next, long now) {
		List<Offer> offers = new ArrayList<>();
		for (Line.Reply reply : own) {
			if (reply.when().test(facts) && reply.variables().stream().allMatch(facts::has) && offers.size() < OFFERS) {
				offers.add(this.offer(reply, facts));
			}
		}
		if (next != null) {
			String[] prompts = next.startsWith("story.") ? STORY_PROMPTS : PROMPTS;
			String label = prompts[this.random.nextInt(prompts.length)];
			offers.add(new Offer(0, label, next, List.of()));
		}
		int wanted = own.size() >= 3 ? OFFERS : own.size() == 2 ? 3 : OFFERS;
		if (offers.size() < wanted) {
			Set<String> taken = new HashSet<>();
			offers.forEach(o -> taken.add(family(o.target())));
			this.fromBank(library.topic("options"), facts, wanted - offers.size(), taken, now, offers);
		}
		return offers;
	}

	/** The subjects offered by "change the subject". */
	public List<Offer> topicChoices() {
		List<Offer> offers = new ArrayList<>();
		this.fromBank(DialogueLibrary.current().topic("topics"), this.brain.facts(this.player), 6, new HashSet<>(), this.brain.time(), offers);
		return offers;
	}

	private void fromBank(@Nullable Topic bank, Facts facts, int count, Set<String> taken, long now, List<Offer> out) {
		if (bank == null) {
			return;
		}
		record Scored(Line.Reply reply, double score) {
		}
		List<Scored> scored = new ArrayList<>();
		for (Line line : bank.lines()) {
			for (Line.Reply reply : line.replies()) {
				if (!reply.when().test(facts) || !reply.variables().stream().allMatch(facts::has)) {
					continue;
				}
				double score = Math.pow(1.7, Math.min(4, reply.when().specificity())) * (0.4 + this.random.nextDouble());
				Long shown = this.memory.lastSaid(idOf(reply));
				if (shown != null) {
					// The longer ago she was offered this, the more likely it comes up again.
					score *= Math.clamp((now - shown) / 24000.0, 0.01, 0.9);
				}
				if (this.visited.contains(reply.target())) {
					score *= 0.02;
				}
				scored.add(new Scored(reply, score));
			}
		}
		scored.sort(Comparator.comparingDouble(Scored::score).reversed());
		for (Scored candidate : scored) {
			if (count <= 0) {
				return;
			}
			if (taken.add(family(candidate.reply.target()))) {
				out.add(this.offer(candidate.reply, facts));
				this.memory.markSaid(idOf(candidate.reply), now);
				count--;
			}
		}
	}

	private static String family(@Nullable String target) {
		if (target == null) {
			return "";
		}
		int dot = target.startsWith("day.") || target.startsWith("opinion.") ? -1 : target.indexOf('.');
		return dot < 0 ? target : target.substring(0, dot);
	}

	private static int idOf(Line.Reply reply) {
		return ("offer" + reply.target() + reply.variants().getFirst()).hashCode();
	}

	private Offer offer(Line.Reply reply, Facts facts) {
		String label = reply.variants().get(this.random.nextInt(reply.variants().size()));
		return new Offer(idOf(reply), LineText.fill(label, facts, this.random), reply.target(), reply.effects());
	}

	// --- typed text -------------------------------------------------------------------------

	/** Understands typed text offline and remembers what is worth remembering. */
	public Interpretation understand(String text, @Nullable String awaiting) {
		Interpretation meaning = TextUnderstanding.interpret(DialogueLibrary.current(), text, awaiting, this.memory);
		long day = WorldClock.day(this.brain.body().level());
		if (meaning.saveAs() != null && meaning.saved() != null) {
			boolean isNew = !meaning.saved().equals(this.memory.fact(meaning.saveAs()));
			if (meaning.saveAs().equals("likes") || meaning.saveAs().equals("dislikes")) {
				this.memory.addToFact(meaning.saveAs(), meaning.saved());
			} else {
				this.memory.setFact(meaning.saveAs(), meaning.saved());
			}
			if (isNew) {
				this.memory.gain(Bond.Source.SHARING, Bond.Axis.FAMILIARITY, 1.3f, day);
				this.memory.gain(Bond.Source.SHARING, Bond.Axis.AFFECTION, 0.6f, day);
			}
		}
		if (meaning.statement() && text.strip().length() >= 8 && !text.strip().endsWith("?")) {
			this.memory.addStatement(text.strip(), meaning.topic(), day, this.brain.time());
		}
		return meaning;
	}
}
