package net.alicemod.brain;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.WeakHashMap;
import net.alicemod.AliceConfig;
import net.alicemod.character.Emotion;
import net.alicemod.character.Gesture;
import net.alicemod.character.Posture;
import net.alicemod.dialogue.Conversation;
import net.alicemod.dialogue.Effect;
import net.alicemod.dialogue.Facts;
import net.alicemod.dialogue.Responder;
import net.alicemod.dialogue.Response;
import net.alicemod.entity.AliceEntity;
import net.alicemod.entity.CompanionMode;
import net.alicemod.memory.Bond;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.memory.RelationshipLevel;
import net.alicemod.util.Names;
import net.alicemod.world.AliceSavedData;
import net.alicemod.world.GiftTaste;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import org.jspecify.annotations.Nullable;

/**
 * Coordinates everything that makes her a person rather than a mob: senses, feelings, attention,
 * speech, reactions, initiative and the current conversation. The parts do the work; this class
 * only connects them and keeps the overview.
 */
public final class AliceBrain {
	private static final double NEAR = 16.0;

	private final AliceEntity body;
	private final AliceSavedData data;
	private final EmotionEngine emotions;
	private final EnvironmentSensor sensor;
	private final GazeDirector gaze;
	private final SpeechController speech;
	private final ReactionDirector reactions;
	private final Initiative initiative;
	private final Noticing noticing;
	private final Map<UUID, Long> lastTalk = new HashMap<>();
	private final Map<UUID, Long> lastTalkDay = new HashMap<>();
	private static final Map<ServerPlayer, PlayerActivity> ACTIVITIES = new WeakHashMap<>();
	private @Nullable Conversation conversation;
	private @Nullable GlobalPos guideTarget;

	public AliceBrain(AliceEntity body, AliceSavedData data) {
		this.body = body;
		this.data = data;
		this.emotions = new EmotionEngine(body, data);
		this.sensor = new EnvironmentSensor(body);
		this.gaze = new GazeDirector(body);
		this.speech = new SpeechController(body);
		this.reactions = new ReactionDirector(this);
		this.initiative = new Initiative(this);
		this.noticing = new Noticing(this);
	}

	public void tick() {
		ServerPlayer companion = this.companion();
		int now = this.body.tickCount;
		if (this.sensor.tick()) {
			this.noticing.compare(this.sensor.current(), companion);
		}
		if (now % 20 == 0) {
			this.everySecond(companion);
		}
		this.reactions.tick();
		if (this.conversation != null) {
			this.conversation.tick();
			if (this.conversation.isOver()) {
				this.initiative.rest(700);
				this.conversation = null;
			}
		}
		this.initiative.tick(companion, this.surroundings());
		boolean seated = this.body.getPosture().isSeated();
		this.emotions.tick(this.surroundings(), companion == null ? 0 : this.memoryOf(companion).level().ordinal(), seated);
		this.gaze.tick(this.talkingWith(), companion, this.surroundings(), this.body.getPosture() == Posture.DOZING);
		if (!seated) {
			this.body.setPosture(this.standingPosture());
		}
	}

	private Posture standingPosture() {
		if (this.conversation != null) {
			return Posture.LISTENING;
		}
		Surroundings around = this.surroundings();
		return around.danger() || around.underground() && around.light() < 5 || around.land().equals("deep dark") ? Posture.CAUTIOUS : Posture.STANDING;
	}

	private void everySecond(@Nullable ServerPlayer companion) {
		long day = WorldClock.day(this.level());
		for (ServerPlayer player : this.level().players()) {
			if (player.isSpectator() || player.distanceToSqr(this.body) > NEAR * NEAR) {
				continue;
			}
			PlayerMemory memory = this.memoryOf(player);
			memory.setName(player.getPlainTextName());
			boolean newDay = memory.spendTime(20, day, this.time());
			memory.gain(Bond.Source.COMPANY, Bond.Axis.FAMILIARITY, 0.0045f, day);
			memory.gain(Bond.Source.COMPANY, Bond.Axis.TRUST, 0.0012f, day);
			if (newDay && memory.daysTogether() > 1) {
				memory.gain(Bond.Source.NEW_DAY, Bond.Axis.TRUST, 1.2f, day);
				memory.gain(Bond.Source.NEW_DAY, Bond.Axis.AFFECTION, 0.6f, day);
			}
			if (this.body.tickCount % 100 == 0) {
				this.checkRelationship(player, memory);
			}
		}
		if (companion != null) {
			this.noticing.checkCompanion(companion);
		}
		this.data.setMood(this.emotions.valence(), this.emotions.arousal());
		this.data.setPosition(GlobalPos.of(this.level().dimension(), this.body.blockPosition()));
	}

	private void checkRelationship(ServerPlayer player, PlayerMemory memory) {
		RelationshipLevel previous = memory.updateLevel();
		if (previous == null) {
			return;
		}
		if (memory.level().ordinal() > previous.ordinal()) {
			this.remember(player, MemoryKind.MILESTONE, memory.level().id().replace('_', ' '));
			this.reactions.react("bond_" + memory.level().id(), Map.of(), player);
		} else {
			this.emotions.nudge(-0.25f, 0.0f);
		}
	}

	// --- talking ----------------------------------------------------------------------------

	public @Nullable Conversation conversation() {
		return this.conversation;
	}

	/** The player she is in a conversation with. */
	public @Nullable ServerPlayer talkingWith() {
		return this.conversation == null ? null : this.conversation.player();
	}

	public void startConversation(ServerPlayer player) {
		if (this.conversation != null && !this.conversation.isOver()) {
			if (this.conversation.player() != player) {
				this.remark(player, "busy", Map.of(), true);
			}
			return;
		}
		if (this.surroundings().nearestHostileDistance() < 7.0) {
			this.remark(player, "not_now", Map.of(), true);
			return;
		}
		boolean first = !this.memoryOf(player).introduced();
		this.gaze.attend(player, 60, 1);
		this.body.getNavigation().stop();
		this.conversation = new Conversation(this, player);
		Initiative.Invitation invitation = this.initiative.accept(player);
		if (first) {
			this.conversation.open("intro", Map.of());
		} else if (invitation != null && invitation.remark().next() != null) {
			this.conversation.open(invitation.remark().next(), Map.of());
		} else if (invitation != null) {
			this.conversation.openWith(invitation.remark());
		} else {
			this.conversation.open(null, Map.of());
		}
		this.lastTalk.put(player.getUUID(), this.time());
		this.lastTalkDay.put(player.getUUID(), WorldClock.day(this.level()));
	}

	/** Says something in passing to whoever is around. Returns false if nothing suitable came to mind. */
	public boolean remark(String topic, Map<String, String> facts, boolean important) {
		ServerPlayer listener = this.companion();
		if (listener == null || listener.level() != this.level() || listener.distanceToSqr(this.body) > 28.0 * 28.0) {
			listener = this.level().getNearestPlayer(this.body, 24.0) instanceof ServerPlayer near ? near : null;
		}
		return listener != null && this.remark(listener, topic, facts, important);
	}

	public boolean remark(ServerPlayer listener, String topic, Map<String, String> facts, boolean important) {
		Response response = this.responderFor(listener).respond(topic, facts, true, !important || topic.startsWith("idle"));
		if (response == null) {
			return false;
		}
		this.speech.say(response.script(), this.emotions, null, response.awaiting() != null || response.next() != null ? listener : null);
		this.apply(response.effects(), listener);
		this.initiative.invite(listener, response);
		if (this.gaze != null) {
			this.gaze.attend(listener, Math.min(50, response.script().durationTicks()), 0);
		}
		return true;
	}

	/** Someone addressed her in the public chat. */
	public void hear(ServerPlayer player, String text) {
		if (this.conversation != null && this.conversation.player() == player) {
			this.conversation.type(this.conversation.sequence(), text);
			return;
		}
		Responder responder = this.responderFor(player);
		var meaning = responder.understand(text, null);
		if (meaning.topic().equals("!gift") && GiftTaste.isGift(player.getMainHandItem()) && player.distanceToSqr(this.body) < 25.0) {
			this.takeGift(player);
			return;
		}
		if (!this.remark(player, meaning.topic(), meaning.variables(), true)) {
			this.remark(player, "fallback", meaning.variables(), true);
		}
	}

	public Responder responderFor(ServerPlayer player) {
		return new Responder(this, player);
	}

	public Facts facts(ServerPlayer player) {
		return FactsBuilder.build(this, player, this.memoryOf(player));
	}

	public long minutesSinceTalk(ServerPlayer player) {
		Long last = this.lastTalk.get(player.getUUID());
		return last == null ? 9999 : (this.time() - last) / 1200;
	}

	public boolean isFirstTalkToday(ServerPlayer player) {
		return this.lastTalkDay.getOrDefault(player.getUUID(), -1L) != WorldClock.day(this.level());
	}

	// --- consequences -----------------------------------------------------------------------

	public void apply(List<Effect> effects, ServerPlayer player) {
		PlayerMemory memory = this.memoryOf(player);
		long day = WorldClock.day(this.level());
		for (Effect effect : effects) {
			switch (effect.type()) {
				case BOND -> {
					Bond.Axis axis = Bond.Axis.valueOf(effect.key().toUpperCase(java.util.Locale.ROOT));
					if (effect.amount() >= 0.0f) {
						memory.gain(Bond.Source.TALK, axis, effect.amount() * 0.5f, day);
					} else {
						memory.lose(axis, effect.amount());
					}
				}
				case SET -> memory.setFact(effect.key(), effect.value());
				case FORGET -> memory.forgetFact(effect.key());
				case MOOD -> {
					Emotion emotion = Emotion.byName(effect.key());
					if (emotion != null) {
						this.emotions.feel(emotion, 0.9f, 120, 1);
					}
				}
				case REMEMBER -> {
					MemoryKind kind = MemoryKind.byName(effect.key());
					if (kind != null) {
						this.remember(player, kind, effect.value());
					}
				}
				case DO -> this.act(effect.key(), player, memory);
				case END -> {
				}
			}
		}
	}

	private void act(String action, ServerPlayer player, PlayerMemory memory) {
		switch (action) {
			case "follow" -> {
				this.data.setCompanion(player.getUUID());
				this.data.setMode(CompanionMode.FOLLOW);
				this.body.standUp();
			}
			case "stay" -> {
				this.data.setMode(CompanionMode.STAY);
				this.body.setAnchor(this.body.blockPosition());
			}
			case "come" -> {
				this.body.standUp();
				this.body.comeTo(player);
			}
			case "sit" -> this.body.sitDown(1200);
			case "stand" -> this.body.standUp();
			case "guide_home" -> this.guide(this.homeOf(player), player);
			case "guide_death" -> this.guide(memory.deathPlace(), player);
			case "point_home" -> this.pointTo(this.homeOf(player));
			case "point_death" -> this.pointTo(memory.deathPlace());
			case "set_home" -> memory.setHome(GlobalPos.of(this.level().dimension(), player.blockPosition()));
			case "look_player" -> this.gaze.attend(player, 80, 2);
			case "introduce" -> {
				if (!memory.introduced()) {
					memory.markIntroduced(WorldClock.day(this.level()));
					this.remember(player, MemoryKind.FIRST_MEETING, "the day we met");
				}
			}
			case "gift" -> this.takeGift(player);
			case "forgive" -> this.emotions.nudge(0.3f, 0.0f);
			default -> {
			}
		}
	}

	/** Takes what the player holds out to her. */
	public void takeGift(ServerPlayer player) {
		ItemStack held = player.getMainHandItem();
		if (!held.isEmpty()) {
			this.noticing.receiveGift(player, held.split(1));
		}
	}

	private void guide(@Nullable GlobalPos target, ServerPlayer player) {
		if (target != null && target.dimension() == this.level().dimension()) {
			this.guideTarget = target;
			this.data.setCompanion(player.getUUID());
			this.data.setMode(CompanionMode.GUIDE);
			this.body.standUp();
		}
	}

	public @Nullable GlobalPos guideTarget() {
		return this.guideTarget;
	}

	private void pointTo(@Nullable GlobalPos target) {
		if (target != null && target.dimension() == this.level().dimension()) {
			double dx = target.pos().getX() - this.body.getX();
			double dz = target.pos().getZ() - this.body.getZ();
			double length = Math.max(1.0, Math.sqrt(dx * dx + dz * dz));
			BlockPos there = BlockPos.containing(this.body.getX() + dx / length * 14.0, this.body.getEyeY(), this.body.getZ() + dz / length * 14.0);
			this.body.faceTowards(there);
			this.gaze.attend(there, 40, 2);
			this.body.playGesture(Gesture.POINT);
		}
	}

	public void remember(ServerPlayer player, MemoryKind kind, String subject) {
		Level level = this.level();
		Surroundings around = this.surroundings();
		String where = !around.structure().isEmpty() ? "the " + around.structure() : around.underground() ? "the caves" : "the " + around.biome();
		this.memoryOf(player).remember(PlayerMemory.at(kind, subject, where, WorldClock.day(level), this.time(), level.dimension().identifier().toString(), player.blockPosition()));
	}

	// --- shared state -----------------------------------------------------------------------

	public AliceEntity body() {
		return this.body;
	}

	public ServerLevel level() {
		return (ServerLevel) this.body.level();
	}

	public long time() {
		return this.level().getServer().overworld().getGameTime();
	}

	public AliceSavedData data() {
		return this.data;
	}

	/** How readily she speaks up: the server's setting, and what her companion asked for ("talk less"). */
	public float chattiness() {
		float base = AliceConfig.get().chattiness;
		ServerPlayer companion = this.companion();
		String wish = companion == null ? null : this.memoryOf(companion).fact("chatter");
		return "less".equals(wish) ? base * 0.35f : "more".equals(wish) ? base * 1.6f : base;
	}

	public PlayerMemory memoryOf(ServerPlayer player) {
		return this.data.player(player.getUUID());
	}

	public static PlayerActivity activity(ServerPlayer player) {
		return ACTIVITIES.computeIfAbsent(player, p -> new PlayerActivity());
	}

	public PlayerActivity activityOf(ServerPlayer player) {
		return activity(player);
	}

	/** The player she travels with, if they are in this dimension. */
	public @Nullable ServerPlayer companion() {
		UUID id = this.data.companion();
		return id != null && this.level().getPlayerByUUID(id) instanceof ServerPlayer player && player.isAlive() && !player.isSpectator() ? player : null;
	}

	public @Nullable GlobalPos homeOf(ServerPlayer player) {
		GlobalPos told = this.memoryOf(player).home();
		if (told != null) {
			return told;
		}
		ServerPlayer.RespawnConfig bed = player.getRespawnConfig();
		return bed == null ? null : GlobalPos.of(bed.respawnData().dimension(), bed.respawnData().pos());
	}

	/** The hostile she worries about most: a creeper close by, otherwise the nearest one. */
	public @Nullable LivingEntity mainThreat() {
		List<LivingEntity> hostiles = this.surroundings().hostiles();
		for (LivingEntity hostile : hostiles) {
			if (hostile instanceof Creeper && hostile.isAlive() && hostile.distanceToSqr(this.body) < 81.0) {
				return hostile;
			}
		}
		return hostiles.isEmpty() || !hostiles.getFirst().isAlive() ? null : hostiles.getFirst();
	}

	public Surroundings surroundings() {
		return this.sensor.current();
	}

	public EmotionEngine emotions() {
		return this.emotions;
	}

	public GazeDirector gaze() {
		return this.gaze;
	}

	public SpeechController speech() {
		return this.speech;
	}

	public ReactionDirector reactions() {
		return this.reactions;
	}

	public Initiative initiative() {
		return this.initiative;
	}

	public Noticing noticing() {
		return this.noticing;
	}
}
