package net.alicemod;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.alicemod.dialogue.understanding.Interpretation;
import net.alicemod.dialogue.understanding.TextUnderstanding;
import net.alicemod.memory.MemoryKind;
import net.alicemod.memory.PlayerMemory;
import net.minecraft.core.BlockPos;
import org.junit.jupiter.api.Test;

/** What people type, and what she should make of it. */
class UnderstandingTest {
	private static final String[][] CASES = {
		{"hi", "greet"}, {"Hello Alice!", "greet"}, {"hey", "greet"}, {"good morning", "greet"}, {"hi there", "greet"},
		{"how are you?", "self.feelings"}, {"hey alice, how are you doing today?", "self.feelings"}, {"how r u", "self.feelings"}, {"whats up", "self.feelings"}, {"are you ok?", "self.feelings"},
		{"who are you?", "self.who"}, {"tell me about yourself", "self.who"}, {"what's your name", "self.who"}, {"where are you from?", "self.origin"}, {"how old are you", "self.age"},
		{"what are you scared of?", "self.fear"}, {"do you miss home?", "self.homesick"}, {"tell me about your grandma", "self.grandmother"}, {"can i see your map?", "self.atlas"},
		{"are you an AI?", "self.human"}, {"are you real?", "self.human"}, {"what are you doing", "self.doing"}, {"what are you thinking about?", "thoughts"}, {"tell me a secret", "self.secret"},
		{"what's your favourite colour?", "fav.color"}, {"what is your favorite food", "fav.food"}, {"whats ur fav animal", "fav.animal"}, {"what's your favourite biome?", "fav.biome"},
		{"what do you think of this place?", "place"}, {"do you like it here?", "place"}, {"where are we?", "place"}, {"nice view", "place"}, {"how's the weather", "weather"},
		{"tell me a joke", "joke"}, {"know any jokes?", "joke"}, {"make me laugh", "joke"}, {"tell me a story", "story"}, {"got a riddle?", "riddle"},
		{"what should we do next?", "plans.suggest"}, {"any ideas?", "plans.suggest"}, {"i dont know what to do", "plans.suggest"}, {"let's go on an adventure", "adventure"},
		{"where can i find diamonds?", "advice.diamonds"}, {"how do i survive the night", "advice.night"}, {"where do i find iron", "advice.mining"}, {"how do i get food", "advice.food"},
		{"follow me", "cmd.follow"}, {"come with me", "cmd.follow"}, {"let's go", "cmd.follow"}, {"wait here", "cmd.stay"}, {"stay", "cmd.stay"}, {"stop following me", "cmd.stay"}, {"come here", "cmd.come"},
		{"sit down", "cmd.sit"}, {"let's take a break", "cmd.sit"}, {"get up", "cmd.stand"}, {"this is my house", "cmd.home_set"}, {"where is home?", "cmd.home_where"}, {"i'm lost", "cmd.home_where"},
		{"take me home", "cmd.home_guide"}, {"lets go home", "cmd.home_guide"}, {"where did i die?", "cmd.death_where"}, {"where are my things", "cmd.death_where"}, {"this is for you", "!gift"}, {"here, take this", "!gift"},
		{"thanks", "thanks"}, {"thank you so much alice", "thanks"}, {"sorry", "apology"}, {"I'm so sorry about that", "apology"}, {"you're really nice", "compliment.receive"}, {"i like your hair", "compliment.hair"},
		{"i love you", "love"}, {"will you marry me?", "love"}, {"you are stupid", "insult"}, {"shut up", "insult"}, {"i will kill you", "threat"}, {"lol", "laugh"}, {"wow", "wow"},
		{"my name is Robin", "learned.name"}, {"call me Sam please", "learned.name"}, {"what's my name?", "player.name"}, {"what is my favourite colour?", "player.fav"}, {"do you remember my favourite food?", "player.fav"}, {"what am i afraid of?", "player.fears"}, {"my favourite colour is purple", "learned.fav"},
		{"i want to build a castle", "learned.plan"}, {"i'm going to find a village", "learned.plan"}, {"i'm building a big tower", "learned.project"}, {"i'm from Norway", "learned.home_place"},
		{"i like creepers", "disagree.like"}, {"i love bees", "agree.like"}, {"i hate spiders", "agree.dislike"}, {"i don't like foxes", "disagree.dislike"}, {"i like knitting", "learned.likes"},
		{"what do you think about creepers?", "opinion.creeper"}, {"do you like cats", "opinion.cat"}, {"tell me about the nether", "opinion.nether"}, {"have you ever seen the ender dragon?", "opinion.dragon"},
		{"i'm sad", "player.sad"}, {"i had a terrible day", "player.sad"}, {"i'm tired", "player.tired"}, {"i'm bored", "player.bored"}, {"i'm so happy!", "player.happy"}, {"i feel lonely", "player.lonely"},
		{"bye", "bye"}, {"see you later", "bye"}, {"i have to go", "bye"}, {"good night", "bye"}, {"yes", "yes"}, {"nope", "no"}, {"idk", "maybe"}, {"ok", "yes"},
		{"do you remember what happened yesterday?", "!recall"}, {"do you remember the day we met?", "recall.first_meeting"}, {"what did i tell you?", "!quote"}, {"what did you say?", "repeat"},
		{"what do you think of me?", "opinion_on_player"}, {"are we friends?", "us"}, {"do you trust me?", "trust"}, {"what do you know about me", "player.about"},
		{"what do you think of my house?", "activity"}, {"ask me something", "ask"}, {"would you rather fight a bear", "hypothetical"}, {"remember that i left the chest open", "learned.remember"},
		{"what time is it?", "timeofday"}, {"are we safe here?", "danger"}, {"can you help me?", "advice"}, {"what can you do?", "help"}, {"what are you good at?", "self.skills"}, {"tell me something funny", "riddle_or_joke"}, {"hi, my name is Robin, what is yours?", "learned.name"}, {"let's talk about something else", "change_topic"},
		{"why did you leave your village?", "self.leave"}, {"do you have any siblings", "self.grandmother"}, {"what do you do for fun?", "self.hobby"}, {"is this a game?", "game"},
		// Everyday things.
		{"do you ever get lonely?", "day.lonely"}, {"where should I look for diamonds?", "advice.diamonds"}, {"i missed you", "day.missed"}, {"i'm back", "day.back"}, {"do you have friends", "day.friends"},
		{"watch out!", "day.warned"}, {"did you hear that noise?", "day.noise"}, {"we did it!", "day.did_it"}, {"i found a cave", "day.found"}, {"let's sleep", "day.bedtime"}, {"it's getting dark", "day.getting_dark"},
		{"it's beautiful here", "day.pretty_here"}, {"how long have we been here", "day.how_long"}, {"which way is north", "day.north"}, {"where is the nearest village", "day.find_village"}, {"how do i tame a wolf", "day.tame"},
		{"how do i craft a bed", "day.craft_howto"}, {"how do i kill the dragon", "day.dragon_howto"}, {"i lost all my stuff", "day.lost_things"}, {"i give up", "day.give_up"}, {"don't worry", "day.reassured"},
		{"no problem", "day.welcome"}, {"never mind", "day.never_mind"}, {"just kidding", "day.kidding"}, {"you're wrong", "day.wrong"}, {"i promise", "day.player_promise"}, {"can you keep a secret", "day.player_secret"},
		{"my grandmother died", "day.player_loss"}, {"today is my birthday", "day.birthday_player"}, {"merry christmas", "day.christmas"}, {"what's the meaning of life", "day.meaning"}, {"i like your dress", "compliment.clothes"},
		{"i have a dog called Biscuit", "learned.pet"}, {"do you remember my dog", "player.pet"}, {"i'm 14 years old", "learned.age"}, {"let's go mining", "day.lets_mine"}, {"i made this for you", "day.made_for_you"},
		{"talk less", "day.talk_less"}, {"dance", "day.dance"}, {"leave me alone", "day.alone"}, {"don't leave me", "day.wait_for_me"},
		// Not understood, and she says so.
		{"what is the capital of France?", "fallback.question"}, {"asdf qwer", "fallback"}, {"can you calculate 17 times 23", "day.math"}, {"my cousin repaired the old radio", "statement.neutral"},
	};

	private static Interpretation read(String text, String awaiting, PlayerMemory memory) {
		return TextUnderstanding.interpret(Scripts.load(), text, awaiting, memory);
	}

	@Test
	void recognisesWhatPeopleType() {
		Map<String, String> wrong = new TreeMap<>();
		PlayerMemory memory = new PlayerMemory(() -> {
		});
		for (String[] entry : CASES) {
			String topic = read(entry[0], null, memory).topic();
			if (!topic.equals(entry[1])) {
				wrong.put(entry[0], "wanted " + entry[1] + ", got " + topic);
			}
		}
		assertTrue(wrong.isEmpty(), () -> wrong.size() + " of " + CASES.length + " misunderstood:\n" + String.join("\n", wrong.entrySet().stream().map(e -> e.getKey() + "  " + e.getValue()).toList()));
	}

	@Test
	void picksUpFacts() {
		PlayerMemory memory = new PlayerMemory(() -> {
		});
		String[][] facts = {
			{"my name is Robin", "name", "robin"}, {"you can call me Sam", "name", "sam"}, {"my favourite colour is dark green", "fav_color", "dark green"}, {"i want to build a castle", "plan", "build a castle"},
			{"I'm building a big tower", "project", "a big tower"}, {"i'm from Norway", "home_place", "norway"}, {"i really like knitting", "likes", "knitting"}, {"hi, my name is Robin, what is yours?", "name", "robin"}, {"i can't stand cold soup", "dislikes", "cold soup"},
			{"let's find a village", "plan", "find a village"}, {"my favourite food is pizza because it is warm", "fav_food", "pizza"},
		};
		for (String[] fact : facts) {
			Interpretation meaning = read(fact[0], null, memory);
			assertEquals(List.of(fact[1], fact[2]), List.of(String.valueOf(meaning.saveAs()), String.valueOf(meaning.saved())), fact[0]);
		}
	}

	@Test
	void takesAnswersToHerQuestions() {
		PlayerMemory memory = new PlayerMemory(() -> {
		});
		String[][] answers = {
			{"fav_color", "blue i think", "answered.fav_color", "blue i think"}, {"fav_color", "definitely purple", "answered.fav_color", "purple"}, {"fav_food", "I love pasta", "answered.fav_food", "pasta"},
			{"name", "Robin", "answered.name", "robin"}, {"name", "my name is Robin", "answered.name", "robin"}, {"name", "my name is Kim and I like the quiet", "answered.name", "kim"}, {"pet", "I'm afraid of the dark", "learned.fears", "the dark"}, {"home_place", "my name is Robin", "learned.name", "robin"}, {"name", "i'm Robin", "answered.name", "robin"}, {"home_place", "a small town by the sea", "answered.home_place", "a small town by the sea"},
			{"plan", "i want to find diamonds", "answered.plan", "find diamonds"}, {"plan", "build a boat", "answered.plan", "build a boat"}, {"fav_animal", "dogs", "answered.fav_animal", "dogs"},
		};
		for (String[] answer : answers) {
			Interpretation meaning = read(answer[1], answer[0], memory);
			assertEquals(answer[2], meaning.topic(), answer[1]);
			assertEquals(answer[3], meaning.saved(), answer[1]);
		}
		assertEquals("answered.none", read("i don't know", "fav_color", memory).topic());
		assertEquals("answered.name.none", read("not really", "name", memory).topic());
		// A question back or a clear order is not an answer.
		assertEquals("fav.color", read("what's your favourite colour?", "fav_color", memory).topic());
		assertEquals("cmd.follow", read("follow me", "fav_color", memory).topic());
		assertEquals("fallback.question", read("why do you ask that?", "fav_color", memory).topic());
	}

	@Test
	void findsParticularMemories() {
		PlayerMemory memory = new PlayerMemory(() -> {
		});
		memory.remember(PlayerMemory.at(MemoryKind.PLACE, "snowy slopes", "the snowy slopes", 3, 1000, "minecraft:overworld", BlockPos.ZERO));
		memory.remember(PlayerMemory.at(MemoryKind.STRUCTURE, "shipwreck", "the beach", 4, 2000, "minecraft:overworld", BlockPos.ZERO));
		assertEquals("recall.structure", read("remember that shipwreck?", null, memory).topic());
		assertEquals("recall.place", read("do you remember the snowy slopes?", null, memory).topic());
		assertEquals("recall.unknown", read("do you remember the purple elephant?", null, memory).topic());
	}

	@Test
	void typedAnswersMatchButtons() {
		List<String> offered = List.of("How are you?", "Tell me a story.", "What do you think about this place?", "Which way is home?");
		assertEquals(0, TextUnderstanding.matchOffered("how are you", offered));
		assertEquals(1, TextUnderstanding.matchOffered("tell a story", offered));
		assertEquals(3, TextUnderstanding.matchOffered("Alice, which way is home", offered));
		assertEquals(-1, TextUnderstanding.matchOffered("what is a creeper", offered));
		// Words may repeat, on either side.
		assertEquals(-1, TextUnderstanding.matchOffered("the more the merrier and the louder the better", offered));
		assertEquals(0, TextUnderstanding.matchOffered("what do you think you would do", List.of("What do you think you would do?")));
	}
}
