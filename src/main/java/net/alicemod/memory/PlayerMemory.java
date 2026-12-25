package net.alicemod.memory;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.StringTag;
import net.minecraft.util.RandomSource;
import org.jspecify.annotations.Nullable;

/** Everything Alice knows and remembers about one player. Saved with the world. */
public final class PlayerMemory {
	private static final int MAX_MEMORIES = 140;
	private static final int MAX_STATEMENTS = 40;
	private static final int MAX_LINE_HISTORY = 2400;
	private static final int MAX_LIST = 12;

	/** Something the player told her in their own words. */
	public record Statement(String text, String topic, long day, long time) {
	}

	/** How often a subject came up and when it last did. */
	public record TopicRecord(int count, long lastTime, long lastDay) {
	}

	private final Runnable onChange;
	private Bond bond = new Bond();
	private RelationshipLevel level = RelationshipLevel.STRANGER;
	private String name = "";
	private boolean introduced;
	private long firstMetDay = -1;
	private long lastSeenTime = -1;
	private long lastSeenRealTime = -1;
	private long lastTogetherDay = Long.MIN_VALUE;
	private int daysTogether;
	private int ticksTogether;
	private int conversations;
	private int sharedExperiences;
	private int deaths;
	private int timesHurtHer;
	private long lastHurtHerTime = Long.MIN_VALUE;
	private int ignored;
	private @Nullable GlobalPos home;
	private @Nullable GlobalPos deathPlace;
	private final Map<String, String> facts = new LinkedHashMap<>();
	private final List<Statement> statements = new ArrayList<>();
	private final Map<String, TopicRecord> topics = new HashMap<>();
	private final List<Memory> memories = new ArrayList<>();
	private final Map<Integer, Long> lines = new LinkedHashMap<>();
	private final Set<String> places = new HashSet<>();
	private final Map<String, Integer> gifts = new HashMap<>();

	public PlayerMemory(Runnable onChange) {
		this.onChange = onChange;
	}

	// --- bond -------------------------------------------------------------------------------

	public Bond bond() {
		return this.bond;
	}

	public RelationshipLevel level() {
		return this.level;
	}

	public void gain(Bond.Source source, Bond.Axis axis, float amount, long day) {
		if (this.bond.gain(source, axis, amount, day) > 0.0f) {
			this.onChange.run();
		}
	}

	public void lose(Bond.Axis axis, float amount) {
		this.bond.lose(axis, amount);
		this.onChange.run();
	}

	/** Re-evaluates the level and returns the previous one if it changed. */
	public @Nullable RelationshipLevel updateLevel() {
		RelationshipLevel next = this.bond.level(this.level, this.daysTogether, this.sharedExperiences);
		if (next == this.level) {
			return null;
		}
		// Upwards one step at a time, so no stage of the friendship is skipped.
		RelationshipLevel previous = this.level;
		this.level = next.ordinal() > previous.ordinal() ? RelationshipLevel.byIndex(previous.ordinal() + 1) : next;
		this.onChange.run();
		return previous;
	}

	/** For the debug command only. */
	public void forceLevel(RelationshipLevel level) {
		this.daysTogether = Math.max(this.daysTogether, level.days);
		this.sharedExperiences = Math.max(this.sharedExperiences, level.sharedExperiences);
		this.bond = new Bond();
		for (Bond.Axis axis : Bond.Axis.values()) {
			for (long day = 0; this.bond.get(axis) < level.score + 1.0f && day < 1000; day++) {
				this.bond.gain(Bond.Source.PROTECTION, axis, 6.0f, day);
			}
		}
		this.level = level;
		this.onChange.run();
	}

	// --- time together ----------------------------------------------------------------------

	/** Returns true on the first moment together of a new in-game day. */
	public boolean spendTime(int ticks, long day, long time) {
		this.ticksTogether += ticks;
		this.lastSeenTime = time;
		this.lastSeenRealTime = System.currentTimeMillis();
		this.onChange.run();
		if (day != this.lastTogetherDay) {
			this.lastTogetherDay = day;
			this.daysTogether++;
			return true;
		}
		return false;
	}

	public int minutesTogether() {
		return this.ticksTogether / 1200;
	}

	public int daysTogether() {
		return this.daysTogether;
	}

	public long lastSeenTime() {
		return this.lastSeenTime;
	}

	/** Wall-clock hours since they were last in the same place, or 0 if they never were. */
	public double realHoursApart() {
		return this.lastSeenRealTime < 0 ? 0.0 : (System.currentTimeMillis() - this.lastSeenRealTime) / 3_600_000.0;
	}

	public boolean introduced() {
		return this.introduced;
	}

	public void markIntroduced(long day) {
		this.introduced = true;
		this.firstMetDay = day;
		this.onChange.run();
	}

	public long firstMetDay() {
		return this.firstMetDay;
	}

	public int conversations() {
		return this.conversations;
	}

	public void countConversation() {
		this.conversations++;
		this.ignored = 0;
		this.onChange.run();
	}

	public int sharedExperiences() {
		return this.sharedExperiences;
	}

	public int deaths() {
		return this.deaths;
	}

	public void countDeath() {
		this.deaths++;
		this.onChange.run();
	}

	public void recordHurtHer(long time) {
		this.timesHurtHer++;
		this.lastHurtHerTime = time;
		this.onChange.run();
	}

	public int timesHurtHer() {
		return this.timesHurtHer;
	}

	public long lastHurtHerTime() {
		return this.lastHurtHerTime;
	}

	/** How many times in a row she started something and got no answer. */
	public int ignored() {
		return this.ignored;
	}

	public void countIgnored() {
		this.ignored++;
		this.onChange.run();
	}

	// --- facts and statements ---------------------------------------------------------------

	public Map<String, String> facts() {
		return Collections.unmodifiableMap(this.facts);
	}

	public @Nullable String fact(String key) {
		return this.facts.get(key);
	}

	public void setFact(String key, String value) {
		this.facts.put(key, value.length() > 80 ? value.substring(0, 80) : value);
		this.onChange.run();
	}

	/** Adds to a comma separated fact such as the list of things they like. */
	public void addToFact(String key, String value) {
		List<String> values = new ArrayList<>(this.facts.containsKey(key) ? List.of(this.facts.get(key).split(", ")) : List.of());
		if (values.contains(value)) {
			return;
		}
		values.add(value);
		while (values.size() > MAX_LIST) {
			values.removeFirst();
		}
		this.facts.put(key, String.join(", ", values));
		this.onChange.run();
	}

	public void forgetFact(String key) {
		this.facts.remove(key);
		this.onChange.run();
	}

	public void addStatement(String text, String topic, long day, long time) {
		this.statements.removeIf(s -> s.text.equalsIgnoreCase(text));
		this.statements.add(new Statement(text.length() > 160 ? text.substring(0, 160) : text, topic, day, time));
		while (this.statements.size() > MAX_STATEMENTS) {
			this.statements.removeFirst();
		}
		this.onChange.run();
	}

	public List<Statement> statements() {
		return Collections.unmodifiableList(this.statements);
	}

	// --- topics and lines -------------------------------------------------------------------

	public void touchTopic(String topic, long day, long time) {
		TopicRecord old = this.topics.get(topic);
		this.topics.put(topic, new TopicRecord(old == null ? 1 : old.count + 1, time, day));
		this.onChange.run();
	}

	public @Nullable TopicRecord topic(String topic) {
		return this.topics.get(topic);
	}

	public Map<String, TopicRecord> topics() {
		return Collections.unmodifiableMap(this.topics);
	}

	public void markSaid(int lineId, long time) {
		this.lines.remove(lineId);
		this.lines.put(lineId, time);
		if (this.lines.size() > MAX_LINE_HISTORY) {
			this.lines.remove(this.lines.keySet().iterator().next());
		}
		this.onChange.run();
	}

	public @Nullable Long lastSaid(int lineId) {
		return this.lines.get(lineId);
	}

	// --- memories ---------------------------------------------------------------------------

	public Memory remember(Memory memory) {
		for (Memory existing : this.memories) {
			if (existing.kind == memory.kind && existing.subject.equals(memory.subject) && memory.day - existing.day < 3 && existing.pos.closerThan(memory.pos, 160.0)) {
				existing.reinforce();
				this.onChange.run();
				return existing;
			}
		}
		this.memories.add(memory);
		if (memory.kind.shared) {
			this.sharedExperiences++;
		}
		if (this.memories.size() > MAX_MEMORIES) {
			this.memories.stream().min(Comparator.comparingDouble(m -> m.importance() + (memory.day - m.day < 3 ? 0.3 : 0.0))).ifPresent(this.memories::remove);
		}
		this.onChange.run();
		return memory;
	}

	public List<Memory> memories() {
		return Collections.unmodifiableList(this.memories);
	}

	public boolean has(MemoryKind kind) {
		return this.memories.stream().anyMatch(m -> m.kind == kind);
	}

	/**
	 * Picks something worth bringing up: important things, not from the last few minutes and not
	 * already talked about recently.
	 */
	public @Nullable Memory recall(RandomSource random, long now, Predicate<Memory> filter) {
		Memory best = null;
		double bestScore = 0.0;
		for (Memory memory : this.memories) {
			if (now - memory.time < 6000 || !filter.test(memory)) {
				continue;
			}
			double fresh = memory.lastRecalled() == Long.MIN_VALUE ? 1.0 : Math.min(1.0, (now - memory.lastRecalled()) / 96000.0) * 0.6;
			if (fresh < 0.15) {
				continue;
			}
			double score = memory.importance() * fresh / (1.0 + memory.recalls() * 0.4) * (0.5 + random.nextDouble());
			if (score > bestScore) {
				bestScore = score;
				best = memory;
			}
		}
		return best;
	}

	public @Nullable Memory findMemory(String normalisedText) {
		return this.memories.stream().filter(m -> m.overlap(normalisedText) > 0).max(Comparator.comparingDouble(m -> m.overlap(normalisedText) + m.importance())).orElse(null);
	}

	/** Returns true the first time the two of them reach a place (biome, structure or dimension). */
	public boolean visit(String place) {
		boolean first = this.places.add(place);
		if (first) {
			this.onChange.run();
		}
		return first;
	}

	public boolean hasVisited(String place) {
		return this.places.contains(place);
	}

	public int placesVisited() {
		return this.places.size();
	}

	/** Counts a gift and returns how many of these she had been given before. */
	public int countGift(String item) {
		int before = this.gifts.getOrDefault(item, 0);
		this.gifts.put(item, before + 1);
		this.onChange.run();
		return before;
	}

	public int totalGifts() {
		return this.gifts.values().stream().mapToInt(Integer::intValue).sum();
	}

	// --- places that matter to the player ---------------------------------------------------

	public @Nullable GlobalPos home() {
		return this.home;
	}

	public void setHome(GlobalPos home) {
		this.home = home;
		this.onChange.run();
	}

	public @Nullable GlobalPos deathPlace() {
		return this.deathPlace;
	}

	public void setDeathPlace(@Nullable GlobalPos pos) {
		this.deathPlace = pos;
		this.onChange.run();
	}

	public String name() {
		return this.name;
	}

	public void setName(String name) {
		if (!name.equals(this.name)) {
			this.name = name;
			this.onChange.run();
		}
	}

	// --- saving -----------------------------------------------------------------------------

	public CompoundTag save() {
		CompoundTag tag = new CompoundTag();
		tag.putString("name", this.name);
		tag.put("bond", this.bond.save());
		tag.putInt("level", this.level.ordinal());
		tag.putBoolean("introduced", this.introduced);
		tag.putLong("first_met", this.firstMetDay);
		tag.putLong("last_seen", this.lastSeenTime);
		tag.putLong("last_seen_real", this.lastSeenRealTime);
		tag.putLong("last_day", this.lastTogetherDay);
		tag.putInt("days", this.daysTogether);
		tag.putInt("ticks", this.ticksTogether);
		tag.putInt("conversations", this.conversations);
		tag.putInt("shared", this.sharedExperiences);
		tag.putInt("deaths", this.deaths);
		tag.putInt("hurt_her", this.timesHurtHer);
		tag.putLong("last_hurt_her", this.lastHurtHerTime);
		tag.putInt("ignored", this.ignored);
		if (this.home != null) {
			tag.store("home", GlobalPos.CODEC, this.home);
		}
		if (this.deathPlace != null) {
			tag.store("death_place", GlobalPos.CODEC, this.deathPlace);
		}
		CompoundTag factTag = new CompoundTag();
		this.facts.forEach(factTag::putString);
		tag.put("facts", factTag);
		ListTag statementTag = new ListTag();
		for (Statement s : this.statements) {
			CompoundTag entry = new CompoundTag();
			entry.putString("text", s.text);
			entry.putString("topic", s.topic);
			entry.putLong("day", s.day);
			entry.putLong("time", s.time);
			statementTag.add(entry);
		}
		tag.put("statements", statementTag);
		CompoundTag topicTag = new CompoundTag();
		this.topics.forEach((id, record) -> topicTag.putLongArray(id, new long[] {record.count, record.lastTime, record.lastDay}));
		tag.put("topics", topicTag);
		ListTag memoryTag = new ListTag();
		this.memories.forEach(m -> memoryTag.add(m.save()));
		tag.put("memories", memoryTag);
		long[] said = new long[this.lines.size() * 2];
		int i = 0;
		for (Map.Entry<Integer, Long> line : this.lines.entrySet()) {
			said[i++] = line.getKey();
			said[i++] = line.getValue();
		}
		tag.putLongArray("lines", said);
		ListTag placeTag = new ListTag();
		this.places.forEach(p -> placeTag.add(StringTag.valueOf(p)));
		tag.put("places", placeTag);
		CompoundTag giftTag = new CompoundTag();
		this.gifts.forEach(giftTag::putInt);
		tag.put("gifts", giftTag);
		return tag;
	}

	public static PlayerMemory load(CompoundTag tag, Runnable onChange) {
		PlayerMemory memory = new PlayerMemory(onChange);
		memory.name = tag.getStringOr("name", "");
		memory.bond = Bond.load(tag.getCompoundOrEmpty("bond"));
		memory.level = RelationshipLevel.byIndex(tag.getIntOr("level", 0));
		memory.introduced = tag.getBooleanOr("introduced", false);
		memory.firstMetDay = tag.getLongOr("first_met", -1);
		memory.lastSeenTime = tag.getLongOr("last_seen", -1);
		memory.lastSeenRealTime = tag.getLongOr("last_seen_real", -1);
		memory.lastTogetherDay = tag.getLongOr("last_day", Long.MIN_VALUE);
		memory.daysTogether = tag.getIntOr("days", 0);
		memory.ticksTogether = tag.getIntOr("ticks", 0);
		memory.conversations = tag.getIntOr("conversations", 0);
		memory.sharedExperiences = tag.getIntOr("shared", 0);
		memory.deaths = tag.getIntOr("deaths", 0);
		memory.timesHurtHer = tag.getIntOr("hurt_her", 0);
		memory.lastHurtHerTime = tag.getLongOr("last_hurt_her", Long.MIN_VALUE);
		memory.ignored = tag.getIntOr("ignored", 0);
		memory.home = tag.read("home", GlobalPos.CODEC).orElse(null);
		memory.deathPlace = tag.read("death_place", GlobalPos.CODEC).orElse(null);
		CompoundTag facts = tag.getCompoundOrEmpty("facts");
		facts.keySet().forEach(key -> memory.facts.put(key, facts.getStringOr(key, "")));
		ListTag statements = tag.getListOrEmpty("statements");
		for (int i = 0; i < statements.size(); i++) {
			CompoundTag s = statements.getCompoundOrEmpty(i);
			memory.statements.add(new Statement(s.getStringOr("text", ""), s.getStringOr("topic", ""), s.getLongOr("day", 0), s.getLongOr("time", 0)));
		}
		CompoundTag topics = tag.getCompoundOrEmpty("topics");
		for (String id : topics.keySet()) {
			long[] values = topics.getLongArray(id).orElse(new long[0]);
			if (values.length == 3) {
				memory.topics.put(id, new TopicRecord((int) values[0], values[1], values[2]));
			}
		}
		ListTag memories = tag.getListOrEmpty("memories");
		for (int i = 0; i < memories.size(); i++) {
			Memory loaded = Memory.load(memories.getCompoundOrEmpty(i));
			if (loaded != null) {
				memory.memories.add(loaded);
			}
		}
		long[] said = tag.getLongArray("lines").orElse(new long[0]);
		for (int i = 0; i + 1 < said.length; i += 2) {
			memory.lines.put((int) said[i], said[i + 1]);
		}
		ListTag places = tag.getListOrEmpty("places");
		for (int i = 0; i < places.size(); i++) {
			memory.places.add(places.getStringOr(i, ""));
		}
		CompoundTag gifts = tag.getCompoundOrEmpty("gifts");
		gifts.keySet().forEach(key -> memory.gifts.put(key, gifts.getIntOr(key, 0)));
		return memory;
	}

	/** Convenience used all over the brain. */
	public static Memory at(MemoryKind kind, String subject, String where, long day, long time, String dimension, BlockPos pos) {
		return new Memory(kind, subject, where, day, time, dimension, pos, kind.importance);
	}
}
