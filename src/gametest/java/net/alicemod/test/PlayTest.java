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
}
