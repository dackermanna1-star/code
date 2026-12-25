package net.alicemod.dialogue;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import net.alicemod.AliceConfig;
import net.alicemod.brain.AliceBrain;
import net.alicemod.brain.WorldClock;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.dialogue.provider.ResponseProviders;
import net.alicemod.dialogue.provider.ResponseReply;
import net.alicemod.dialogue.provider.ResponseRequest;
import net.alicemod.dialogue.understanding.Interpretation;
import net.alicemod.dialogue.understanding.TextUnderstanding;
import net.alicemod.memory.Memory;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.network.DialogueClosePayload;
import net.alicemod.network.DialoguePayload;
import net.alicemod.speech.SpeechScript;
import net.alicemod.world.GiftTaste;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.level.ServerPlayer;
import org.jspecify.annotations.Nullable;

/** One talk between Alice and a player through the dialogue window, from hello to goodbye. */
public final class Conversation {
	private static final double MAX_DISTANCE = 9.0;
	private static final int MAX_TYPED = 200;

	private final AliceBrain brain;
	private final ServerPlayer player;
	private final PlayerMemory memory;
	private final Responder responder;
	private final List<String> transcript = new ArrayList<>();
	private List<Offer> offers = List.of();
	private @Nullable String awaiting;
	private int sequence;
	private int turns;
	private boolean ended;
	private @Nullable Runnable scheduled;
	private int scheduledFor;
	private boolean thinking;

	public Conversation(AliceBrain brain, ServerPlayer player) {
		this.brain = brain;
		this.player = player;
		this.memory = brain.memoryOf(player);
		this.responder = new Responder(brain, player);
	}

	public ServerPlayer player() {
		return this.player;
	}

	public boolean isOver() {
		return this.ended;
	}

	public int turns() {
		return this.turns;
	}

	/** The current buttons, for tests and tools. */
	public List<Offer> offers() {
		return this.offers;
	}

	public int sequence() {
		return this.sequence;
	}

	/** @param opening a topic to start from, or null for a greeting that fits the moment */
	public void open(@Nullable String opening, Map<String, String> facts) {
		this.memory.countConversation();
		if (opening != null && this.say(opening, facts)) {
			return;
		}
		this.say(this.memory.introduced() ? "greet" : "intro", Map.of());
	}

	/** Repeats a remark she just made in passing as the start of a proper talk. */
	public void openWith(Response remark) {
		this.memory.countConversation();
		Response reply = this.responder.respond(remark.topic() + ".more", Map.of(), false, false);
		if (reply == null) {
			this.awaiting = remark.awaiting();
			this.show(remark, false);
		} else {
			this.show(reply, true);
		}
	}

	public void tick() {
		if (this.ended) {
			return;
		}
		if (this.player.isRemoved() || !this.player.isAlive() || this.player.level() != this.brain.body().level() || this.player.distanceToSqr(this.brain.body()) > MAX_DISTANCE * MAX_DISTANCE) {
			this.close();
			return;
		}
		if (this.scheduled != null && this.brain.body().tickCount >= this.scheduledFor) {
			Runnable task = this.scheduled;
			this.scheduled = null;
			this.thinking = false;
			task.run();
		}
	}

	/** Lets her take a beat before answering. */
	private void after(int ticks, Runnable task) {
		this.scheduled = task;
		this.scheduledFor = this.brain.body().tickCount + ticks;
		this.thinking = true;
	}

	// --- what the player does ---------------------------------------------------------------

	public void choose(int sequence, int index) {
		if (this.ended || this.thinking || sequence != this.sequence || index < 0 || index >= this.offers.size()) {
			return;
		}
		Offer offer = this.offers.get(index);
		this.transcript.add(this.player.getPlainTextName() + ": " + offer.label());
		if (offer.target() == null) {
			this.understand(offer.label());
			return;
		}
		this.awaiting = null;
		this.memory.markSaid(offer.id(), this.brain.time());
		this.brain.apply(offer.effects(), this.player);
		boolean end = offer.effects().stream().anyMatch(e -> e.type() == Effect.Type.END);
		if (offer.target().equals("end") || end && offer.target().isEmpty()) {
			this.end();
			return;
		}
		String target = offer.target().isEmpty() ? "ack" : offer.target();
		this.after(4 + this.brain.body().getRandom().nextInt(6), () -> {
			this.say(target, Map.of());
			if (end) {
				this.close();
			}
		});
	}

	public void type(int sequence, String text) {
		String clean = text.strip().replaceAll("\\p{Cntrl}", "");
		if (this.ended || this.thinking || sequence != this.sequence || clean.isEmpty()) {
			return;
		}
		if (clean.length() > MAX_TYPED) {
			clean = clean.substring(0, MAX_TYPED);
		}
		int offered = TextUnderstanding.matchOffered(clean, this.offers.stream().map(Offer::label).toList());
		if (offered >= 0 && this.offers.get(offered).target() != null) {
			this.choose(sequence, offered);
			return;
		}
		this.transcript.add(this.player.getPlainTextName() + ": " + clean);
		this.understand(clean);
	}

	private void understand(String text) {
		if (ResponseProviders.hasExternal(AliceConfig.get().disabledResponseProviders)) {
			this.askProviders(text);
			return;
		}
		// Longer messages take her a little longer to take in.
		this.brain.emotions().feel(Emotion.THINKING, 0.5f, 30, 1);
		this.after(10 + Math.min(14, text.length() / 6), () -> this.answerOffline(text));
	}

	private void answerOffline(String text) {
		Interpretation meaning = this.responder.understand(text, this.awaiting);
		this.awaiting = null;
		if (meaning.topic().equals("bye")) {
			this.end();
		} else if (!this.say(meaning.topic(), meaning.variables())) {
			this.say("fallback", meaning.variables());
		}
	}

	private void askProviders(String text) {
		this.thinking = true;
		this.brain.emotions().feel(Emotion.THINKING, 0.8f, 240, 1);
		this.brain.body().playGesture(Gesture.THINK);
		// Learn from the message offline first, so her memory does not depend on the provider.
		Interpretation offline = this.responder.understand(text, this.awaiting);
		this.awaiting = null;
		ResponseProviders.ask(this.request(text), AliceConfig.get().disabledResponseProviders)
			.thenAcceptAsync(reply -> this.answerFromProvider(reply, offline), this.brain.level().getServer());
	}

	private void answerFromProvider(Optional<ResponseReply> reply, Interpretation offline) {
		if (this.ended) {
			return;
		}
		this.thinking = false;
		if (reply.isEmpty()) {
			if (!this.say(offline.topic(), offline.variables())) {
				this.say("fallback", offline.variables());
			}
			return;
		}
		ResponseReply answer = reply.get();
		if (answer.topic() != null) {
			this.say(answer.topic(), offline.variables());
			return;
		}
		List<Offer> suggestions = answer.suggestions().stream().filter(s -> !s.isBlank()).limit(4).map(s -> new Offer(0, s.strip(), null, List.of())).toList();
		this.show(new Response("provider", SpeechScript.parse(answer.speech()), suggestions, List.of(), null, null), true);
	}

	private ResponseRequest request(String text) {
		long today = WorldClock.day(this.brain.body().level());
		List<String> memories = this.memory.memories().stream().sorted(Comparator.comparingDouble(Memory::importance).reversed()).limit(12)
			.map(m -> m.kind.id().replace('_', ' ') + ": " + m.subject + (m.where.isEmpty() ? "" : " in " + m.where) + ", " + WorldClock.ago(m.day, today)).toList();
		Facts facts = this.brain.facts(this.player);
		this.memory.facts().forEach((key, value) -> facts.put("fact." + key, value));
		return new ResponseRequest(
			text, facts.get("player") == null ? this.player.getPlainTextName() : facts.get("player"), this.memory.level(), this.brain.emotions().shown(), facts.asMap(),
			List.copyOf(this.transcript), memories, this.memory.statements().stream().map(PlayerMemory.Statement::text).toList()
		);
	}

	public void changeTopic(int sequence) {
		if (this.ended || this.thinking || sequence != this.sequence) {
			return;
		}
		Response prompt = this.responder.respond("change_topic", Map.of(), true, false);
		List<Offer> choices = this.responder.topicChoices();
		if (prompt != null && !choices.isEmpty()) {
			this.awaiting = null;
			this.show(new Response(prompt.topic(), prompt.script(), choices, List.of(), null, null), false);
		}
	}

	// --- what she does ----------------------------------------------------------------------

	/** Something came up while they were talking, for instance a present. */
	public void bringUp(String topic, Map<String, String> facts) {
		this.scheduled = null;
		this.thinking = false;
		this.awaiting = null;
		this.say(topic, facts);
	}

	private boolean say(String topic, Map<String, String> facts) {
		if (topic.equals("!gift")) {
			if (!GiftTaste.isGift(this.player.getMainHandItem())) {
				return this.say("cmd.give", facts);
			}
			this.brain.takeGift(this.player);
			return true;
		}
		Map<String, String> known = new HashMap<>(facts);
		known.put("turn", Integer.toString(this.turns));
		Response response = this.responder.respond(topic, known, false, false);
		if (response == null) {
			return false;
		}
		this.show(response, true);
		return true;
	}

	private void show(Response response, boolean effects) {
		this.sequence++;
		this.turns++;
		this.offers = response.offers();
		this.awaiting = response.awaiting();
		this.transcript.add("Alice: " + response.script().text());
		while (this.transcript.size() > 40) {
			this.transcript.removeFirst();
		}
		if (effects) {
			this.brain.apply(response.effects(), this.player);
		}
		this.brain.speech().say(response.script(), this.brain.emotions(), this.player, null);
		if (ServerPlayNetworking.canSend(this.player, DialoguePayload.TYPE)) {
			ServerPlayNetworking.send(this.player, new DialoguePayload(
				this.brain.body().getId(), this.sequence, response.script(), this.offers.stream().map(Offer::label).toList(), response.awaiting() != null, this.memory.level().ordinal()
			));
		}
	}

	/** Something urgent: she breaks off, says it out loud and the window closes. */
	public void interrupt(String topic, Map<String, String> facts) {
		this.close();
		this.brain.remark(topic, facts, true);
	}

	/** The player says goodbye. */
	public void end() {
		if (!this.ended) {
			this.close();
			if (this.turns > 0) {
				this.brain.remark("bye", Map.of("turns", Integer.toString(this.turns)), true);
			}
		}
	}

	public void close() {
		if (this.ended) {
			return;
		}
		this.ended = true;
		if (!this.player.isRemoved() && ServerPlayNetworking.canSend(this.player, DialogueClosePayload.TYPE)) {
			ServerPlayNetworking.send(this.player, new DialogueClosePayload(this.brain.body().getId()));
		}
	}
}
