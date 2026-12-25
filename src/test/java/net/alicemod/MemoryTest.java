package net.alicemod;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import net.alicemod.dialogue.Facts;
import net.alicemod.dialogue.Line;
import net.alicemod.dialogue.LinePicker;
import net.alicemod.dialogue.LineText;
import net.alicemod.memory.Bond;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.memory.RelationshipLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.Level;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class MemoryTest {
	private static final int DAY = 24000;

	@BeforeAll
	static void bootstrap() {
		Scripts.load();
	}

	private static PlayerMemory memory() {
		return new PlayerMemory(() -> {
		});
	}

	/** Clicking friendly answers all day long must not make anybody a friend. */
	@Test
	void friendshipCannotBeFarmed() {
		PlayerMemory memory = memory();
		memory.markIntroduced(0);
		for (int day = 0; day < 30; day++) {
			for (int click = 0; click < 500; click++) {
				memory.gain(Bond.Source.TALK, Bond.Axis.AFFECTION, 1.0f, day);
				memory.gain(Bond.Source.TALK, Bond.Axis.TRUST, 1.0f, day);
			}
			memory.spendTime(1200, day, day * (long) DAY);
			memory.updateLevel();
		}
		assertTrue(memory.level().ordinal() <= RelationshipLevel.ACQUAINTANCE.ordinal(), "reached " + memory.level());
	}

	/** Ordinary days together, with something happening now and then, do lead to friendship. */
	@Test
	void friendshipGrowsFromSharedDays() {
		PlayerMemory memory = memory();
		memory.markIntroduced(0);
		int[] reached = new int[RelationshipLevel.values().length];
		for (int day = 0; day < 60; day++) {
			for (int second = 0; second < 1200; second += 20) {
				memory.spendTime(400, day, day * (long) DAY + second * 20L);
				memory.gain(Bond.Source.COMPANY, Bond.Axis.FAMILIARITY, 0.0045f * 20, day);
				memory.gain(Bond.Source.COMPANY, Bond.Axis.TRUST, 0.0012f * 20, day);
			}
			memory.gain(Bond.Source.NEW_DAY, Bond.Axis.TRUST, 1.2f, day);
			memory.gain(Bond.Source.NEW_DAY, Bond.Axis.AFFECTION, 0.6f, day);
			memory.gain(Bond.Source.TALK, Bond.Axis.AFFECTION, 1.2f, day);
			memory.gain(Bond.Source.TALK, Bond.Axis.FAMILIARITY, 1.6f, day);
			memory.gain(Bond.Source.DISCOVERY, Bond.Axis.AFFECTION, 0.8f, day);
			memory.gain(Bond.Source.COMBAT, Bond.Axis.TRUST, 1.5f, day);
			memory.remember(PlayerMemory.at(MemoryKind.PLACE, "place " + day, "somewhere", day, day * (long) DAY, "minecraft:overworld", BlockPos.ZERO));
			memory.updateLevel();
			for (int level = 0; level <= memory.level().ordinal(); level++) {
				reached[level] = reached[level] == 0 ? day + 1 : reached[level];
			}
		}
		System.out.println("days to reach each level: " + java.util.Arrays.toString(reached));
		assertEquals(RelationshipLevel.TRUSTED_COMPANION, memory.level());
		assertTrue(reached[2] >= 3 && reached[2] <= 10, "friend after " + reached[2]);
		assertTrue(reached[4] >= 15 && reached[4] <= 45, "trusted after " + reached[4]);
	}

	@Test
	void hurtingHerCostsTrust() {
		PlayerMemory memory = memory();
		memory.forceLevel(RelationshipLevel.FRIEND);
		float before = memory.bond().score();
		for (int i = 0; i < 6; i++) {
			memory.lose(Bond.Axis.TRUST, 6);
			memory.lose(Bond.Axis.AFFECTION, 5);
		}
		memory.updateLevel();
		assertTrue(memory.bond().score() < before);
		assertTrue(memory.level().ordinal() < RelationshipLevel.FRIEND.ordinal());
	}

	@Test
	void everythingSurvivesSaving() {
		PlayerMemory memory = memory();
		memory.markIntroduced(2);
		memory.setName("Robin");
		memory.setFact("name", "robin");
		memory.addToFact("likes", "bees");
		memory.addToFact("likes", "rain");
		memory.addStatement("I want to build a castle", "learned.plan", 2, 50000);
		memory.remember(PlayerMemory.at(MemoryKind.PLACE, "frozen peaks", "the frozen peaks", 3, 70000, "minecraft:overworld", new BlockPos(5, 90, -20)));
		memory.gain(Bond.Source.GIFT, Bond.Axis.AFFECTION, 4, 3);
		memory.countGift("poppy");
		memory.countDeath();
		memory.visit("frozen peaks");
		memory.touchTopic("opinion", 3, 70000);
		memory.markSaid(12345, 70000);
		memory.setHome(GlobalPos.of(Level.OVERWORLD, new BlockPos(1, 64, 1)));
		memory.setDeathPlace(GlobalPos.of(Level.NETHER, new BlockPos(9, 30, 9)));
		memory.spendTime(2400, 3, 72000);

		PlayerMemory loaded = PlayerMemory.load(memory.save(), () -> {
		});
		assertEquals(memory.save(), loaded.save());
		assertTrue(loaded.introduced());
		assertEquals("robin", loaded.fact("name"));
		assertEquals("bees and rain", loaded.fact("likes").replace(",", " and").replace("  ", " "));
		assertEquals("I want to build a castle", loaded.statements().getFirst().text());
		assertEquals("frozen peaks", loaded.memories().getFirst().subject);
		assertEquals(70000L, loaded.lastSaid(12345));
		assertEquals(memory.home(), loaded.home());
		assertEquals(memory.deathPlace(), loaded.deathPlace());
		assertEquals(memory.minutesTogether(), loaded.minutesTogether());
	}

	/** Asking the same thing over and over gets a different line until there really is nothing left. */
	@Test
	void sheDoesNotRepeatHerself() {
		var library = Scripts.load();
		PlayerMemory memory = memory();
		RandomSource random = RandomSource.create(7);
		Facts facts = new Facts().put("time", "noon").put("land", "forest").put("bond", 1).put("mood", "good").put("doing", "nothing").put("biome", "forest").put("player", "Robin");
		for (String id : List.of("joke", "greet", "idle.observation", "opinion_on_player", "ask")) {
			var topic = library.topic(id);
			long available = topic.lines().stream().filter(l -> l.isAvailable(facts)).count();
			Set<Integer> heard = new HashSet<>();
			long time = 1000;
			for (int i = 0; i < available; i++) {
				Line line = LinePicker.pick(topic, facts, memory, time, random);
				assertNotNull(line, id);
				assertTrue(heard.add(line.id()), id + " repeated after " + i + " of " + available + ": " + line.text());
				memory.markSaid(line.id(), time);
				time += 200;
			}
			assertNotNull(LinePicker.pick(topic, facts, memory, time, random), "falls silent");
		}
	}

	@Test
	void fillsInText() {
		RandomSource random = RandomSource.create(1);
		Facts facts = new Facts().put("item", "oak log").put("plan", "build my house").put("names", "poppies");
		assertEquals("An oak log? You want to build your house.", LineText.fill("{^a:item}? You want to {you:plan}.", facts, random));
		assertEquals("some poppies, or nothing", LineText.fill("{a:names}, or {missing|nothing}", facts, random));
		List<String> seen = new ArrayList<>();
		for (int i = 0; i < 20; i++) {
			seen.add(LineText.fill("<Hey|Hello>", facts, random));
		}
		assertTrue(seen.contains("Hey") && seen.contains("Hello"));
		assertNotEquals("", seen.getFirst());
	}
}
