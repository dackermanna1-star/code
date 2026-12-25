package net.alicemod.test;

import java.util.List;
import java.util.Locale;
import net.alicemod.client.ui.DialogueScreen;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;

/**
 * Plays the game with her. Each part is independent and can run in its own client:
 * {@code tools/client.sh tests=meeting tests=companion}.
 */
public class PlayTest implements FabricClientGameTest {
	@Override
	public void runTest(ClientGameTestContext context) {
		String request = System.getProperty("alice.tests", "");
		if (request.isEmpty()) {
			return;
		}
		for (String part : request.toLowerCase(Locale.ROOT).split(",")) {
			Stage stage = new Stage(context);
			switch (part) {
				case "meeting" -> this.meeting(stage);
				case "companion" -> this.companion(stage);
				case "travel" -> this.travel(stage);
				case "reactions" -> this.reactions(stage);
				case "speed" -> this.speed(stage);
				case "motion" -> this.motion(stage);
				case "wild" -> this.wild(stage);
				case "feelings" -> this.feelings(stage);
				case "host" -> this.host(stage);
				case "guest" -> this.guest(stage);
				case "provider" -> this.provider(stage);
				case "dangers" -> this.dangers(stage);
				case "kindness" -> this.kindness(stage);
				case "idle" -> this.idle(stage);
				case "memory" -> this.memory(stage);
				case "face" -> this.face(stage);
				case "server" -> this.server(stage);
				default -> throw new IllegalArgumentException("Unknown test " + part);
			}
			stage.note(part + " passed");
		}
	}

	/** A world begins, she is there, says hello, and a first conversation takes place. */
	private void meeting(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			int waited = stage.until("Alice arrives", 200, stage::aliceExists);
			stage.note("arrived after " + waited + " ticks at distance " + stage.distance());
			stage.check(stage.distance() < 6.0, "she should appear beside the player, but is " + stage.distance() + " blocks away");
			stage.until("she says something", 100, () -> !stage.caption().isEmpty());
			stage.note("first words: " + stage.caption());
			world.getClientWorld().waitForChunksRender();
			stage.context.waitTicks(10);
			stage.shoot("first_words");

			stage.talk();
			DialogueScreen screen = stage.screen();
			stage.note("she says: " + screen.turn().script().text() + " " + screen.labels());
			stage.check(screen.turn().script().text().contains("Alice"), "she should introduce herself");
			stage.check(screen.labels().size() >= 2, "there should be answers to choose from");
			stage.context.waitTicks(25);
			stage.shoot("dialogue_speaking");
			stage.context.waitTicks(110);
			stage.shoot("dialogue_answers");

			stage.say("my name is Robin");
			stage.note("after the name: " + stage.screen().turn().script().text() + " " + stage.screen().labels());
			stage.check("robin".equals(stage.fromMemory(m -> m.fact("name"))), "she should remember the name, not " + stage.fromMemory(m -> m.fact("name")));
			stage.context.waitTicks(80);
			stage.shoot("dialogue_name");
			for (int i = 0; i < 4 && stage.screen() != null; i++) {
				stage.answer(0);
				stage.note("she says: " + stage.screen().turn().script().text() + " " + stage.screen().labels());
				stage.context.waitTicks(15);
			}
			stage.context.waitTicks(120);
			stage.shoot("dialogue_later");
			List<String> before = stage.screen().labels();
			int sequence = stage.screen().turn().sequence();
			stage.context.runOnClient(mc -> ((DialogueScreen) mc.screen).children().stream().filter(c -> c instanceof net.minecraft.client.gui.components.AbstractWidget w && w.getMessage().getString().equals("Change topic"))
				.forEach(c -> ((net.minecraft.client.gui.components.AbstractWidget) c).onClick(null, false)));
			stage.until("she offers other topics", 60, () -> stage.screen().turn().sequence() > sequence);
			stage.note("topics: " + stage.screen().labels());
			stage.check(!stage.screen().labels().equals(before) && stage.screen().labels().size() >= 4, "changing the topic should offer new ones");
			stage.context.waitTicks(60);
			stage.shoot("dialogue_topics");

			stage.context.getInput().pressKey(com.mojang.blaze3d.platform.InputConstants.KEY_ESCAPE);
			stage.until("the window closes", 60, () -> stage.context.computeOnClient(mc -> mc.screen) == null);
			stage.until("she says goodbye", 60, () -> !stage.caption().isEmpty());
			stage.note("goodbye: " + stage.caption());
			stage.until("the conversation is over", 40, () -> stage.conversation() == null);
			stage.context.waitTicks(30);
			stage.shoot("goodbye");
		}
	}

	/** She walks along, stops with the player, copes with obstacles and is brought along only when lost. */
	private void companion(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(60);
			stage.asPlayer("tp @s 0.5 -60 0.5 0 0");
			stage.speed(4);

			// A walk across the plain.
			Walk walk = new Walk(stage);
			stage.context.getInput().holdKey(o -> o.keyUp);
			walk.follow(200);
			stage.context.getInput().releaseKey(o -> o.keyUp);
			stage.note("walking: " + walk);
			stage.check(walk.farthest < 9.0, "she fell behind while walking: " + walk);
			stage.check(walk.longestStep < 1.0, "she should walk, not jump: " + walk);

			walk = new Walk(stage);
			walk.follow(60);
			walk = new Walk(stage);
			walk.follow(100);
			stage.note("standing: " + walk);
			stage.check(walk.distance < 6.5 && walk.distance > 1.0, "she should stand near: " + walk);
			stage.check(walk.travelled < 6.0, "she should calm down when the player stops: " + walk);

			// Sprinting.
			stage.command("effect give @a speed 1 0 true");
			stage.context.getInput().holdControl();
			stage.context.getInput().holdKey(o -> o.keyUp);
			walk = new Walk(stage);
			walk.follow(200);
			stage.context.getInput().releaseKey(o -> o.keyUp);
			stage.context.getInput().releaseControl();
			stage.note("sprinting: " + walk);
			stage.check(walk.farthest < 16.0 && walk.longestStep < 1.2, "she should keep up with a sprint: " + walk);
			stage.command("effect clear @a");

			// A wall with one door, a pit of lava across the direct way, a wood of posts.
			stage.asPlayer("tp @s 100.5 -60 0.5 0 0");
			stage.command("tp @e[type=alice:alice] 98.5 -60 -2.5");
			stage.context.waitTicks(20);
			stage.command("fill 90 -60 8 111 -57 8 stone_bricks");
			stage.command("setblock 104 -60 8 oak_door[half=lower,facing=south]");
			stage.command("setblock 104 -59 8 oak_door[half=upper,facing=south]");
			stage.command("fill 90 -61 14 111 -61 18 lava");
			stage.command("fill 96 -61 14 96 -61 18 oak_planks");
			stage.command("fill 90 -60 14 90 -58 18 stone_bricks");
			stage.command("fill 111 -60 14 111 -58 18 stone_bricks");
			for (int x = 92; x < 110; x += 3) {
				for (int z = 22; z < 32; z += 3) {
					stage.command("fill " + (x + z % 2) + " -60 " + z + " " + (x + z % 2) + " -56 " + z + " oak_log");
				}
			}
			stage.asPlayer("tp @s 100.5 -60 36.5 0 0");
			walk = new Walk(stage);
			int ticks = 0;
			while (walk.distance > 6.0 && ticks < 700) {
				walk.follow(10);
				ticks += 10;
			}
			stage.note("obstacles after " + ticks + " ticks: " + walk + ", health " + stage.onServer(b -> b.body().getHealth()));
			stage.check(walk.distance <= 6.0, "she should find her way through: " + walk + " at " + stage.position());
			stage.check(walk.longestStep < 1.2, "she should not teleport past obstacles: " + walk);
			stage.check(stage.onServer(b -> b.body().getHealth()) >= 29.0f, "she should not burn");

		}
	}

	/** Far away, through portals, told to wait and called back. */
	private void travel(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(60);
			stage.speed(4);
			// Lost: the last resort.
			stage.asPlayer("tp @s 400.5 -60 400.5");
			int lost = stage.until("she is brought along", 400, () -> stage.distance() < 12.0);
			stage.note("brought along after " + lost + " ticks");
			// Through a portal.
			stage.command("execute in the_nether run forceload add 0 0 12 12");
			stage.context.waitTicks(100);
			stage.command("execute in the_nether run fill 0 99 0 12 104 12 air");
			stage.command("execute in the_nether run fill 0 99 0 12 99 12 netherrack");
			stage.command("execute in the_nether run tp @p 6.5 100 6.5");
			int nether = stage.until("she follows into the nether", 400, () -> stage.distance() < 12.0);
			stage.note("in the nether after " + nether + " ticks at distance " + stage.distance());
			stage.command("execute in overworld run tp @p 0.5 -60 0.5");
			stage.until("she comes back", 400, () -> stage.distance() < 12.0);
			stage.check(stage.world.getServer().computeOnServer(server -> {
				int count = 0;
				for (var level : server.getAllLevels()) {
					count += level.getEntities(net.alicemod.registry.ModEntities.ALICE, e -> true).size();
				}
				return count;
			}) == 1, "there should be exactly one Alice");

			// Asked to wait, she waits.
			stage.context.waitTicks(40);
			stage.speed(1);
			stage.talk();
			stage.say("please wait here");
			stage.note("asked to wait: " + stage.lastLine() + " mode " + stage.onServer(b -> b.data().mode()));
			stage.check(stage.onServer(b -> b.data().mode()) == net.alicemod.entity.CompanionMode.STAY, "she should wait");
			stage.leave();
			stage.speed(4);
			stage.asPlayer("tp @s ~30 ~ ~");
			stage.context.waitTicks(200);
			stage.check(stage.distance() > 18.0, "she should have waited, but is " + stage.distance() + " away");
			stage.speed(1);
			stage.context.getInput().pressKey(net.alicemod.client.AliceKeys.TALK);
			int called = stage.until("she comes when called", 400, () -> stage.distance() < 4.5);
			stage.check(stage.onServer(b -> b.data().mode()) == net.alicemod.entity.CompanionMode.FOLLOW, "being called should end the waiting");
			stage.note("came when called after " + called + " ticks, mode " + stage.onServer(b -> b.data().mode()));
		}
	}

	/** Things happen around her, and she notices. */
	private void reactions(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.command("difficulty easy");
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(40);
			stage.speed(4);
			stage.asPlayer("tp @s 0.5 -60 0.5 0 0");
			stage.command("give @p diamond_pickaxe");
			stage.settle();

			stage.expect("rain", "weather rain");
			stage.expect("thunder", "weather thunder");
			stage.command("weather clear");
			stage.expect("sunset", "time set 12100");
			stage.expect("night", "time set 13500");
			stage.expect("sunrise", "time set 23300");
			stage.command("time set 1000");
			stage.expect("rare_find", () -> stage.dig("diamond_ore"));
			stage.expect("ore", () -> stage.dig("iron_ore"));
			stage.expect("building", () -> stage.fromPlayer(player -> {
				for (int i = 0; i < 30; i++) {
					player.awardStat(net.minecraft.stats.Stats.ITEM_USED.get(net.minecraft.world.item.Items.OAK_PLANKS));
				}
				return true;
			}));
		}
	}

	/** She warns, gets hurt, and remembers who did it. */
	private void dangers(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.command("difficulty easy");
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(40);
			stage.speed(4);
			stage.asPlayer("tp @s 0.5 -60 0.5 0 0");
			stage.settle();
			stage.expect("player_fell", "damage @p 7 minecraft:fall");
			stage.command("effect give @p instant_health 1 5");
			stage.expect("hostile", () -> stage.asPlayer("summon zombie ^ ^ ^9 {IsBaby:0b,Silent:1b,PersistenceRequired:1b,equipment:{head:{id:\"stone_button\"}}}"));
			stage.note("  posture " + stage.onServer(b -> b.body().getPosture()) + ", distance " + stage.distance());
			stage.react("kill", () -> stage.fromPlayer(player -> {
				for (var zombie : player.level().getEntitiesOfClass(net.minecraft.world.entity.monster.zombie.Zombie.class, player.getBoundingBox().inflate(30))) {
					zombie.hurtServer(player.level(), player.damageSources().playerAttack(player), 100.0f);
				}
				return true;
			}));
			stage.expect("creeper_behind", () -> stage.asPlayer("summon creeper ^ ^ ^-5 {attributes:[{id:\"movement_speed\",base:0.0}]}"));
			stage.shoot("creeper");
			stage.command("kill @e[type=creeper]");
			stage.expect("hurt", "damage @e[type=alice:alice,limit=1] 3 minecraft:cactus");
			stage.expect("hit_by_player", () -> {
				stage.command("execute as @p run damage @e[type=alice:alice,limit=1] 1 minecraft:player_attack by @p");
			});
			stage.note("  after being hit: trust " + stage.fromMemory(m -> m.bond().get(net.alicemod.memory.Bond.Axis.TRUST)));
		}
	}

	/** A gift from hand to hand, and what happens after the player dies. */
	private void kindness(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(40);
			stage.asPlayer("tp @s 0.5 -60 0.5 0 0");
			stage.command("clear @p");
			stage.command("give @p poppy 3");
			stage.context.waitTicks(20);
			stage.speed(1);
			stage.lookAtHer();
			stage.onServer(b -> {
				b.body().comeTo(b.level().players().getFirst());
				return true;
			});
			stage.context.waitTicks(40);
			stage.context.getInput().holdShift();
			stage.context.waitTicks(3);
			stage.until("the gift is taken", 200, () -> {
				stage.lookAtHer();
				stage.context.waitTicks(3);
				stage.context.getInput().pressKey(o -> o.keyUse);
				stage.context.waitTicks(2);
				return stage.fromPlayer(p -> p.getMainHandItem().getCount()) < 3;
			});
			stage.context.getInput().releaseShift();
			stage.until("she thanks for it", 100, () -> stage.onServer(b -> b.memoryOf(b.level().players().getFirst()).countGift("poppy")) > 0 && !stage.caption().isEmpty());
			stage.note("gift: " + stage.caption());
			stage.context.waitTicks(25);
			stage.shoot("gift");

			// Death and coming back, once close by and once far away from where it happened.
			for (boolean far : new boolean[] {false, true}) {
				this.dieAndReturn(stage, far);
			}
		}
	}

	private void dieAndReturn(Stage stage, boolean far) {
		stage.speed(4);
		stage.settle();
		stage.command("gamerule respawn_radius 0");
		stage.command("setworldspawn " + (far ? "400 -60 400" : "3 -60 3"));
		stage.context.waitTicks(20);
		stage.expect("player_died", "kill @p");
		stage.context.waitTicks(20);
		stage.shoot(far ? "death_far" : "death");
		stage.context.waitTicks(20);
		stage.context.runOnClient(mc -> mc.player.respawn());
		stage.until("she greets the player back", 600, () -> stage.aliceExists() && stage.onServer(b -> b.reactions().last()).equals("player_respawned"));
		String wanted = stage.onServer(b -> b.speech().lastText());
		stage.check(wanted.matches("(You're here|Oh, thank|I thought|Again).*"), "she should be relieved, not say: " + wanted);
		stage.note("she says after the respawn: " + wanted);
		stage.until("her words after the respawn are shown", 60, () -> !stage.caption().isEmpty() && wanted.startsWith(stage.caption().substring(0, Math.min(6, stage.caption().length()))));
		stage.context.waitTicks(20);
		stage.shoot(far ? "respawn_far" : "respawn");
		stage.note("player_respawned: " + stage.caption() + " | deaths " + stage.fromMemory(m -> m.deaths()));
		stage.note("memories: " + stage.fromMemory(m -> m.memories().stream().map(x -> x.kind + ":" + x.subject).toList()));
	}

	/** Frame by frame: walking, running, dancing and sitting down, seen from the side. */
	private void motion(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(60);
			stage.command("gamemode spectator @p");
			stage.context.runOnClient(mc -> {
				mc.options.hideGui = true;
				mc.options.fov().set(30);
			});
			for (String part : new String[] {"walk", "run"}) {
				stage.command("tp @e[type=alice:alice] -7 -60 0 -90 0");
				stage.asPlayer("tp @s 0 -60.6 6 180 0");
				stage.context.waitTicks(20);
				double pace = part.equals("walk") ? 1.0 : 1.4;
				stage.until("she comes past", 200, () -> {
					stage.withBrain(b -> b.body().getNavigation().moveTo(9.0, -60.0, 0.5, pace));
					stage.context.waitTick();
					return stage.position().x > -1.6;
				});
				for (int i = 0; i < 8; i++) {
					stage.frame(part + i);
					stage.withBrain(b -> b.body().getNavigation().moveTo(9.0, -60.0, 0.5, pace));
					stage.context.waitTicks(part.equals("walk") ? 2 : 1);
				}
			}
			stage.command("tp @e[type=alice:alice] 0 -60 0 0 0");
			stage.command("execute as @p run tp @s 0 -60.4 5.6 180 2");
			stage.context.waitTicks(20);
			stage.command("alice gesture dance");
			for (int i = 0; i < 8; i++) {
				for (int t = 0; t < 11; t++) {
					stage.withBrain(b -> {
						b.body().getNavigation().stop();
						b.body().faceTowards(new net.minecraft.world.phys.Vec3(0.0, -60.0, 5.0), 180.0f);
						b.body().setYHeadRot(b.body().getYRot());
					});
					stage.context.waitTick();
				}
				stage.frame("dance" + i);
			}
			stage.context.waitTicks(40);
			stage.withBrain(b -> b.body().sitDown(200));
			for (int i = 0; i < 8; i++) {
				stage.context.waitTicks(3);
				stage.frame("sit" + i);
			}
		}
	}

	/** Following through a real landscape. */
	private void wild(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().adjustSettings(creator -> {
			creator.setWorldType(new net.minecraft.client.gui.screens.worldselection.WorldCreationUiState.WorldTypeEntry(
				creator.getSettings().worldgenLoadContext().lookupOrThrow(net.minecraft.core.registries.Registries.WORLD_PRESET).getOrThrow(net.minecraft.world.level.levelgen.presets.WorldPresets.NORMAL)
			));
			creator.setSeed(System.getProperty("alice.seed", "alice"));
		}).create()) {
			stage.open(world);
			stage.until("Alice arrives", 300, stage::aliceExists);
			stage.note("start at " + stage.position() + " in " + stage.onServer(b -> b.surroundings().biome()));
			stage.context.runOnClient(mc -> mc.options.autoJump().set(true));
			stage.command("effect give @p resistance infinite 5 true");
			world.getClientWorld().waitForChunksRender();
			stage.context.waitTicks(20);
			stage.shoot("wild_start");
			stage.talk();
			stage.context.waitTicks(70);
			stage.shoot("wild_talk", 1920, 1080, 4);
			stage.leave();
			stage.speed(3);
			Walk walk = new Walk(stage);
			int jumps = 0;
			double worst = 0.0;
			for (int leg = 0; leg < 10; leg++) {
				int turn = leg * 25 - 60;
				stage.context.runOnClient(mc -> {
					mc.player.setYRot(turn);
					mc.player.setXRot(5.0f);
				});
				stage.context.getInput().holdKey(o -> o.keyUp);
				stage.context.getInput().holdKey(o -> o.keyJump);
				Walk part = new Walk(stage);
				part.follow(130);
				stage.context.getInput().releaseKey(o -> o.keyUp);
				stage.context.getInput().releaseKey(o -> o.keyJump);
				worst = Math.max(worst, part.farthest);
				if (part.longestStep > 3.0) {
					jumps++;
				}
				stage.note("leg " + leg + ": " + part + " at " + stage.position() + " in " + stage.onServer(b -> b.surroundings().biome()));
				part.follow(50);
				if (leg % 3 == 1) {
					stage.lookAtHer();
					stage.shoot("wild" + leg);
				}
			}
			stage.note("brought along " + jumps + " times, farthest " + worst);
			stage.check(jumps <= 1, "she should walk through a landscape on her own, but was moved " + jumps + " times");
		}
	}

	/** How fast these tests can run. */
	private void speed(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			for (int factor : new int[] {1, 5, 20}) {
				stage.speed(factor);
				long start = System.nanoTime();
				stage.context.waitTicks(200);
				stage.note(factor + ": " + 200 / ((System.nanoTime() - start) / 1e9) + " ticks per second");
			}
		}
	}

	/** A few minutes in which the player does nothing at all. */
	private void idle(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.fromMemory(m -> {
				m.setFact("name", "robin");
				m.setFact("likes", "building castles");
				m.markIntroduced(0L);
				m.addStatement("I want to see the sea one day", "", 0L, 0L);
				m.forceLevel(net.alicemod.memory.RelationshipLevel.FRIEND);
				return true;
			});
			for (String[] sight : new String[][] {{"9", "9", "poppy"}, {"-8", "7", "red_mushroom"}, {"6", "-9", "campfire"}, {"-9", "-6", "amethyst_cluster"}}) {
				stage.command("setblock " + sight[0] + " -60 " + sight[1] + " " + sight[2]);
			}
			stage.command("summon sheep 5 -60 5");
			stage.asPlayer("tp @s 0.5 -60 0.5 0 0");
			stage.speed(4);
			java.util.Map<String, Integer> gestures = new java.util.TreeMap<>();
			java.util.Map<String, Integer> emotions = new java.util.TreeMap<>();
			java.util.Map<String, Integer> postures = new java.util.TreeMap<>();
			Walk walk = new Walk(stage);
			String caption = "";
			int signal = 0;
			int remarks = 0;
			for (int i = 0; i < 900; i++) {
				walk.follow(4);
				if (i % 100 < 5) {
					// The player strolls a few steps now and then.
					int turn = i / 100 * 100 % 360;
					stage.context.runOnClient(mc -> mc.player.setYRot(turn));
					stage.context.getInput().holdKeyFor(o -> o.keyUp, 8);
				}
				String now = stage.caption();
				if (!now.isEmpty() && !now.equals(caption)) {
					remarks++;
					stage.note(i * 4 / 20 + " s: " + now + (stage.context.computeOnClient(mc -> net.alicemod.client.ui.CaptionHud.INSTANCE.isInviting()) ? "  [G]" : ""));
				}
				caption = now;
				int gesture = stage.fromAlice(net.alicemod.entity.AliceEntity::getGestureSignal);
				if (gesture != signal) {
					signal = gesture;
					gestures.merge(net.alicemod.character.Gesture.byIndex(gesture & 0xFF).id(), 1, Integer::sum);
				}
				emotions.merge(stage.fromAlice(a -> a.getEmotion().id()), 1, Integer::sum);
				postures.merge(stage.fromAlice(a -> a.getPosture().name()), 1, Integer::sum);
			}
			stage.note("moved: " + walk);
			stage.note("gestures " + gestures);
			stage.note("emotions " + emotions);
			stage.note("postures " + postures);
			stage.check(gestures.size() >= 5, "she should have more to do than " + gestures);
			stage.check(walk.travelled > 8.0, "she should wander a little: " + walk);
			stage.check(walk.farthest < 16.0, "she should stay close: " + walk);
			stage.check(remarks >= 1 && remarks <= 12, "she should speak up now and then, not " + remarks + " times in three minutes");
		}
	}

	/** What was said and done survives closing the game. */
	private void memory(Stage stage) {
		net.fabricmc.fabric.api.client.gametest.v1.world.TestWorldSave save;
		net.minecraft.world.phys.Vec3 place;
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(40);
			stage.talk();
			for (String line : List.of("my name is Robin", "I love building castles", "my favourite colour is green", "I have a dog called Biscuit", "what do you think of creepers?", "tell me a joke", "xyzzy flurb the grommet",
				"I'm afraid of the dark", "do you ever get lonely?", "are you real?", "where should I look for diamonds?")) {
				stage.say(line);
				stage.note("> " + line + "  =>  " + stage.lastLine() + "   " + stage.screen().labels());
				stage.context.waitTicks(4);
			}
			stage.leave();
			place = stage.position();
			save = world.getWorldSave();
		}
		stage.context.waitTicks(5);
		try (TestSingleplayerContext world = save.open()) {
			stage.world = world;
			stage.until("Alice is back", 200, stage::aliceExists);
			stage.note("moved " + stage.position().distanceTo(place) + " blocks while away");
			stage.check(stage.position().distanceTo(place) < 8.0, "she should be where she was");
			stage.note("facts: " + stage.fromMemory(m -> m.fact("name") + ", " + m.fact("likes") + ", " + m.fact("fav_color") + ", " + m.statements().stream().map(net.alicemod.memory.PlayerMemory.Statement::text).toList()));
			stage.check("robin".equals(stage.fromMemory(m -> m.fact("name"))), "the name should be remembered");
			stage.check(stage.fromMemory(m -> m.statements().size()) >= 3, "statements should be remembered");
			stage.until("she says something about the reunion", 300, () -> stage.onServer(b -> b.reactions().last()).equals("reunion"));
			stage.context.waitTicks(5);
			stage.note("reunion: " + stage.caption());
			stage.talk();
			stage.note("greeting: " + stage.lastLine());
			for (String line : List.of("what's my name?", "what is my favourite colour?", "do you remember my dog?", "what do you remember about me?")) {
				stage.say(line);
				stage.note("> " + line + "  =>  " + stage.lastLine() + "   " + stage.screen().labels());
				stage.context.waitTicks(4);
			}
			stage.leave();
			stage.check(stage.world.getServer().computeOnServer(server -> server.overworld().getEntities(net.alicemod.registry.ModEntities.ALICE, e -> true).size()) == 1, "there should be one Alice after loading");
		}
	}

	/** Her face over time: alive, smooth and in step with her words. */
	private void face(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.lookAtHer();
			stage.context.waitTicks(150);
			FaceLog idle = new FaceLog(stage);
			idle.watch(900);
			stage.note("idle " + idle);
			stage.check(idle.blinks >= 8 && idle.blinks < 40, "she should blink now and then: " + idle);
			stage.check(idle.longestStill < 40, "her face should never freeze: " + idle);
			stage.check(idle.gazeShifts >= 4, "her eyes should wander: " + idle);

			stage.talk();
			FaceLog talk = new FaceLog(stage);
			talk.watch(50);
			stage.note("talking " + talk);
			stage.check(talk.mouthShapes >= 4, "her mouth should form different shapes: " + talk);
			stage.context.waitTicks(120);
			FaceLog silent = new FaceLog(stage);
			silent.watch(80);
			stage.note("listening " + silent);
			stage.check(silent.mouthOpen < 0.35f, "her mouth should rest when she is silent: " + silent);
			stage.leave();
		}
	}

	/** Every feeling shows on her face. */
	private void feelings(Stage stage) {
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(60);
			stage.lookAtHer();
			for (String emotion : List.of("happy", "sad", "angry", "shocked", "embarrassed", "sleepy", "laughing", "suspicious")) {
				stage.command("alice emotion " + emotion);
				FaceLog change = new FaceLog(stage);
				change.watch(30);
				stage.note(emotion + " " + change + " shown " + stage.fromAlice(a -> net.alicemod.client.AliceAnimator.of(a).displayedEmotion(a)));
			}
		}
	}

	/** The same on a dedicated server, where client and server code must not mix. */
	private void server(Stage stage) {
		java.util.Properties properties = new java.util.Properties();
		properties.setProperty("spawn-protection", "0");
		try (var server = stage.context.worldBuilder().createServer(properties)) {
			try (var connection = server.connect()) {
				connection.getClientWorld().waitForChunksDownload();
				stage.until("Alice arrives", 300, () -> server.computeOnServer(s -> net.alicemod.world.AliceManager.of(s).alice() != null));
				stage.until("she says hello", 100, () -> !stage.caption().isEmpty());
				stage.note("on a server: " + stage.caption());
				stage.context.waitTicks(30);
				stage.talk();
				stage.say("hello, my name is Kim");
				stage.note("she says: " + stage.lastLine());
				stage.leave();
			}
		}
	}

	/** An answering service from outside, such as a language model, is asked first, and may be slow or fail. */
	private void provider(Stage stage) {
		java.util.concurrent.atomic.AtomicReference<net.alicemod.dialogue.provider.ResponseRequest> asked = new java.util.concurrent.atomic.AtomicReference<>();
		net.alicemod.dialogue.provider.ResponseProviders.register(new net.alicemod.dialogue.provider.ResponseProvider() {
			@Override
			public String id() {
				return "test";
			}

			@Override
			public java.util.concurrent.CompletionStage<java.util.Optional<net.alicemod.dialogue.provider.ResponseReply>> respond(net.alicemod.dialogue.provider.ResponseRequest request) {
				return java.util.concurrent.CompletableFuture.supplyAsync(() -> {
					try {
						Thread.sleep(700);
					} catch (InterruptedException e) {
						throw new java.util.concurrent.CompletionException(e);
					}
					asked.set(request);
					if (request.text().contains("broken")) {
						throw new IllegalStateException("no connection");
					}
					return java.util.Optional.of(net.alicemod.dialogue.provider.ResponseReply.speech("[excited][*clap]That came from [happy]somewhere else!", "Where from?", "Tell me more."));
				});
			}
		});
		try (TestSingleplayerContext world = stage.context.worldBuilder().create()) {
			stage.open(world);
			stage.until("Alice arrives", 200, stage::aliceExists);
			stage.context.waitTicks(60);
			stage.talk();
			stage.say("my name is Kim and I like the quiet");
			stage.note("answer: " + stage.lastLine() + " " + stage.screen().turn().options());
			stage.check(stage.lastLine().equals("That came from somewhere else!"), "the provider's answer should be used");
			stage.check(stage.screen().turn().options().contains("Where from?"), "its suggestions should be offered");
			stage.note("it was told: " + asked.get().playerName() + ", " + asked.get().relationship() + ", " + asked.get().facts().size() + " facts, " + asked.get().transcript());
			stage.answer(0);
			stage.note("answer to a button: " + stage.lastLine());
			stage.say("is it broken?");
			stage.note("answer without a connection: " + stage.lastLine());
			stage.check(!stage.lastLine().contains("somewhere else"), "she should answer by herself when the provider fails");
			stage.leave();
		}
	}

	private static final int PORT = 25599;

	/** Two real players on one server. This one runs the server; the other one is {@link #guest}, in a game of its own. */
	private void host(Stage stage) {
		java.util.Properties properties = new java.util.Properties();
		properties.setProperty("spawn-protection", "0");
		properties.setProperty("server-port", String.valueOf(PORT));
		properties.setProperty("max-players", "4");
		try (var server = stage.context.worldBuilder().createServer(properties)) {
			try (var connection = server.connect()) {
				connection.getClientWorld().waitForChunksDownload();
				stage.until("Alice arrives", 300, () -> server.computeOnServer(s -> net.alicemod.world.AliceManager.of(s).alice() != null));
				stage.until("the guest arrives", 700, () -> server.computeOnServer(s -> s.getPlayerList().getPlayerCount()) == 2);
				server.runCommand("gamerule spawn_mobs false");
				server.runCommand("execute as Player1 at Player0 run tp @s ~3 ~ ~");
				stage.context.waitTicks(60);
				stage.talk();
				stage.context.waitTicks(60);
				server.runCommand("experience set Player1 1 levels");
				stage.context.waitTicks(10);
				stage.say("hello, my name is Kim");
				stage.note("to the host: " + stage.lastLine());
				stage.until("the guest has overheard it", 600, () -> server.computeOnServer(s -> said(s, "overheard")));
				stage.until("the guest has been turned away", 600, () -> server.computeOnServer(s -> said(s, "waiting")));
				stage.check(stage.screen() != null, "the host's conversation should go on");
				stage.leave();
				server.runCommand("experience set Player1 2 levels");
				stage.until("the guest has had a talk", 900, () -> server.computeOnServer(s -> said(s, "finished")));
				stage.note("she knows: " + server.computeOnServer(s -> s.getPlayerList().getPlayers().stream()
					.map(p -> p.getGameProfile().name() + "=" + net.alicemod.world.AliceSavedData.get(s).player(p.getUUID()).fact("name")).toList()));
				stage.check(server.computeOnServer(s -> {
					var data = net.alicemod.world.AliceSavedData.get(s);
					return s.getPlayerList().getPlayers().stream().map(p -> String.valueOf(data.player(p.getUUID()).fact("name")).toLowerCase(Locale.ROOT)).sorted().toList().equals(List.of("kim", "sam"));
				}), "she should know both players apart");
			}
		}
	}

	/** The guest reports by changing the selected hotbar slot, which the server sees. The host answers with experience levels, which the guest sees. */
	private static final List<String> SIGNALS = List.of("", "overheard", "waiting", "finished");

	private static boolean said(net.minecraft.server.MinecraftServer server, String signal) {
		var guest = server.getPlayerList().getPlayerByName("Player1");
		return guest != null && guest.getInventory().getSelectedSlot() >= SIGNALS.indexOf(signal);
	}

	private void signal(Stage stage, String signal) {
		stage.context.runOnClient(mc -> mc.player.getInventory().setSelectedSlot(SIGNALS.indexOf(signal)));
		stage.context.waitTicks(5);
	}

	private void guest(Stage stage) {
		for (int i = 0; ; i++) {
			// The server of the other game takes a while to start.
			try (var socket = new java.net.Socket("localhost", PORT)) {
				break;
			} catch (java.io.IOException e) {
				stage.check(i < 90, "no server");
				stage.context.waitTicks(20);
			}
		}
		String address = "localhost:" + PORT;
		stage.context.runOnClient(mc -> net.minecraft.client.gui.screens.ConnectScreen.startConnecting(
			mc.screen, mc, net.minecraft.client.multiplayer.resolver.ServerAddress.parseString(address),
			new net.minecraft.client.multiplayer.ServerData("test", address, net.minecraft.client.multiplayer.ServerData.Type.OTHER), false, null
		));
		stage.until("the guest is in the world", 400, () -> {
			stage.check(!stage.context.computeOnClient(mc -> mc.screen instanceof net.minecraft.client.gui.screens.DisconnectedScreen), "the server refused the guest");
			return stage.context.computeOnClient(mc -> mc.level != null && mc.player != null && mc.screen == null);
		});
		stage.until("the guest sees Alice", 400, () -> stage.context.computeOnClient(mc -> {
			for (var entity : mc.level.entitiesForRendering()) {
				if (entity instanceof net.alicemod.entity.AliceEntity) {
					return true;
				}
			}
			return false;
		}));
		stage.until("she talks to the host", 600, () -> stage.context.computeOnClient(mc -> mc.player.experienceLevel) == 1 && stage.fromAlice(a -> {
			var speech = net.alicemod.client.AliceAnimator.of(a).speech();
			return speech != null && !speech.isFinished();
		}));
		FaceLog face = new FaceLog(stage);
		face.watch(40);
		stage.note("the guest sees her " + stage.fromAlice(a -> a.getEmotion().id()) + ", " + face + ", caption: " + stage.caption());
		stage.check(face.mouthShapes >= 2, "her mouth should move for everybody: " + face);
		this.signal(stage, "overheard");
		stage.context.getInput().pressKey(net.alicemod.client.AliceKeys.TALK);
		stage.context.waitTicks(30);
		stage.check(stage.screen() == null, "she can only talk to one player at a time");
		stage.note("she asks the guest to wait: " + stage.caption());
		this.signal(stage, "waiting");
		stage.until("the host has finished", 400, () -> stage.context.computeOnClient(mc -> mc.player.experienceLevel) == 2);
		stage.talk();
		stage.say("hi, my name is Sam");
		stage.note("to the guest: " + stage.lastLine());
		stage.leave();
		this.signal(stage, "finished");
		stage.context.waitTicks(40);
		stage.context.runOnClient(mc -> {
			mc.disconnectFromWorld(net.minecraft.network.chat.Component.literal("done"));
			mc.setScreen(new net.minecraft.client.gui.screens.TitleScreen());
		});
		stage.context.waitTicks(5);
	}

	/** Watches how she moves. */
	private static final class Walk {
		private final Stage stage;
		private net.minecraft.world.phys.Vec3 last;
		double distance;
		double farthest;
		double longestStep;
		double travelled;

		Walk(Stage stage) {
			this.stage = stage;
			this.last = stage.position();
			this.distance = stage.distance();
		}

		void follow(int ticks) {
			for (int i = 0; i < ticks; i++) {
				this.stage.context.waitTick();
				var position = this.stage.position();
				double step = position.subtract(this.last).horizontalDistance();
				this.last = position;
				this.travelled += step;
				this.longestStep = Math.max(this.longestStep, step);
				this.distance = this.stage.distance();
				this.farthest = Math.max(this.farthest, this.distance);
			}
		}

		@Override
		public String toString() {
			return String.format(Locale.ROOT, "distance %.1f, farthest %.1f, travelled %.1f, longest step %.2f", this.distance, this.farthest, this.travelled, this.longestStep);
		}
	}

	/** Statistics about her face, sampled every tick. */
	private static final class FaceLog {
		private final Stage stage;
		private float[] last;
		private int still;
		int blinks;
		int doubles;
		int longestStill;
		int gazeShifts;
		int mouthShapes;
		float mouthOpen;
		float biggestJump;
		String jumper = "";

		FaceLog(Stage stage) {
			this.stage = stage;
		}

		void watch(int ticks) {
			var channels = net.alicemod.client.face.FaceChannel.values();
			java.util.Set<String> shapes = new java.util.HashSet<>();
			int blinksBefore = this.stage.fromAlice(alice -> net.alicemod.client.AliceAnimator.of(alice).face().blink().blinkCount());
			int doublesBefore = this.stage.fromAlice(alice -> net.alicemod.client.AliceAnimator.of(alice).face().blink().doubleBlinkCount());
			for (int t = 0; t < ticks; t++) {
				this.stage.context.waitTick();
				float[] now = this.stage.fromAlice(alice -> {
					net.alicemod.client.AliceAnimator.of(alice).update(alice, 1.0f);
					var pose = net.alicemod.client.AliceAnimator.of(alice).face().pose();
					float[] values = new float[channels.length];
					for (var channel : channels) {
						values[channel.ordinal()] = pose.get(channel);
					}
					return values;
				});
				if (this.last != null) {
					float moved = 0.0f;
					for (var channel : channels) {
						float change = Math.abs(now[channel.ordinal()] - this.last[channel.ordinal()]);
						moved = Math.max(moved, change);
						boolean fast = channel.name().contains("LID") || channel.name().contains("GAZE") || channel.name().contains("BLINK") || channel.name().contains("JAW") || channel.name().contains("MOUTH") || channel.name().contains("LIP");
						if (!fast && change > this.biggestJump) {
							this.biggestJump = change;
							this.jumper = channel.name();
						}
					}
					float gaze = Math.abs(now[net.alicemod.client.face.FaceChannel.GAZE_X.ordinal()] - this.last[net.alicemod.client.face.FaceChannel.GAZE_X.ordinal()]);
					if (gaze > 0.12f) {
						this.gazeShifts++;
					}
					this.still = moved < 0.002f ? this.still + 1 : 0;
					this.longestStill = Math.max(this.longestStill, this.still);
				}
				shapes.add(Math.round(now[net.alicemod.client.face.FaceChannel.MOUTH_OPEN.ordinal()] * 4) + "/" + Math.round(now[net.alicemod.client.face.FaceChannel.MOUTH_WIDTH.ordinal()] * 4));
				this.mouthOpen = Math.max(this.mouthOpen, now[net.alicemod.client.face.FaceChannel.MOUTH_OPEN.ordinal()]);
				this.last = now;
			}
			this.mouthShapes = shapes.size();
			this.blinks = this.stage.fromAlice(alice -> net.alicemod.client.AliceAnimator.of(alice).face().blink().blinkCount()) - blinksBefore;
			this.doubles = this.stage.fromAlice(alice -> net.alicemod.client.AliceAnimator.of(alice).face().blink().doubleBlinkCount()) - doublesBefore;
		}

		@Override
		public String toString() {
			return String.format(Locale.ROOT, "blinks %d (%d double), still at most %d ticks, gaze shifts %d, mouth shapes %d, open %.2f, biggest step %.2f %s", this.blinks, this.doubles, this.longestStill, this.gazeShifts, this.mouthShapes, this.mouthOpen, this.biggestJump, this.jumper);
		}
	}
}
