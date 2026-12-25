package net.alicemod.test;

import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.Function;
import net.alicemod.brain.AliceBrain;
import net.alicemod.client.AliceKeys;
import net.alicemod.client.ui.CaptionHud;
import net.alicemod.client.ui.DialogueScreen;
import net.alicemod.dialogue.Conversation;
import net.alicemod.entity.AliceEntity;
import net.alicemod.memory.PlayerMemory;
import net.alicemod.world.AliceManager;
import net.alicemod.world.AliceSavedData;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.CloudStatus;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.phys.Vec3;

/** A running world with the player and Alice in it, and shorthand for driving and inspecting both. */
final class Stage {
	final ClientGameTestContext context;
	TestSingleplayerContext world;

	Stage(ClientGameTestContext context) {
		this.context = context;
		// Software rendering is slow, and a small window leaves the server time to work.
		context.getInput().resizeWindow(240, 240);
		context.runOnClient(mc -> {
			mc.options.menuBackgroundBlurriness().set(0);
			mc.options.cloudStatus().set(CloudStatus.OFF);
			mc.options.bobView().set(false);
			mc.options.renderDistance().set(4);
		});
	}

	void open(TestSingleplayerContext world) {
		this.world = world;
		world.getServer().runCommand("time set 1800");
		world.getServer().runCommand("gamerule spawn_mobs false");
		world.getServer().runCommand("gamemode survival @a");
	}

	// --- the server's side ------------------------------------------------------------------

	<T> T onServer(Function<AliceBrain, T> function) {
		return this.world.getServer().computeOnServer(server -> {
			AliceBrain brain = AliceManager.of(server).brain();
			if (brain == null) {
				throw new AssertionError("Alice is not there");
			}
			return function.apply(brain);
		});
	}

	void withBrain(Consumer<AliceBrain> action) {
		this.onServer(brain -> {
			action.accept(brain);
			return true;
		});
	}

	<T> T fromPlayer(Function<ServerPlayer, T> function) {
		return this.world.getServer().computeOnServer(server -> function.apply(server.getPlayerList().getPlayers().getFirst()));
	}

	<T> T fromMemory(Function<PlayerMemory, T> function) {
		return this.fromPlayer(player -> function.apply(AliceSavedData.get(player.level().getServer()).player(player.getUUID())));
	}

	boolean aliceExists() {
		return this.world.getServer().computeOnServer(server -> AliceManager.of(server).alice() != null);
	}

	double distance() {
		return this.onServer(brain -> (double) brain.body().distanceTo(brain.level().players().getFirst()));
	}

	Vec3 position() {
		return this.onServer(brain -> brain.body().position());
	}

	void command(String command) {
		this.world.getServer().runCommand(command);
	}

	/** Runs a command as and at the player. */
	void asPlayer(String command) {
		this.command("execute as @p at @s run " + command);
	}

	// --- the client's side ------------------------------------------------------------------

	DialogueScreen screen() {
		return this.context.computeOnClient(mc -> mc.screen instanceof DialogueScreen dialogue ? dialogue : null);
	}

	String caption() {
		return this.context.computeOnClient(mc -> CaptionHud.INSTANCE.current());
	}

	<T> T fromAlice(Function<AliceEntity, T> function) {
		return this.context.computeOnClient(mc -> {
			for (var entity : mc.level.entitiesForRendering()) {
				if (entity instanceof AliceEntity alice) {
					return function.apply(alice);
				}
			}
			throw new AssertionError("no Alice on the client");
		});
	}

	// --- acting -----------------------------------------------------------------------------

	void talk() {
		this.context.getInput().pressKey(AliceKeys.TALK);
		this.until("the dialogue window opens", 60, () -> this.screen() != null);
	}

	/** Picks an answer with its number key and waits for her reply. */
	void answer(int index) {
		int before = this.context.computeOnClient(mc -> ((DialogueScreen) mc.screen).turn().sequence());
		this.context.getInput().pressKey('1' + index);
		this.awaitReply(before);
	}

	void say(String text) {
		int before = this.context.computeOnClient(mc -> ((DialogueScreen) mc.screen).turn().sequence());
		for (int c : text.codePoints().toArray()) {
			this.context.runOnClient(mc -> mc.screen.charTyped(new CharacterEvent(c, 0)));
		}
		this.context.getInput().pressKey(com.mojang.blaze3d.platform.InputConstants.KEY_RETURN);
		this.awaitReply(before);
	}

	private void awaitReply(int before) {
		this.until("she replies", 100, () -> {
			DialogueScreen screen = this.screen();
			return screen == null || screen.turn().sequence() > before;
		});
	}

	Conversation conversation() {
		return this.onServer(AliceBrain::conversation);
	}

	// --- waiting and checking ---------------------------------------------------------------

	int until(String what, int ticks, BooleanSupplier condition) {
		for (int i = 0; i < ticks; i++) {
			if (condition.getAsBoolean()) {
				return i;
			}
			this.context.waitTick();
		}
		throw new AssertionError("Waited " + ticks + " ticks in vain until " + what);
	}

	void check(boolean condition, String what) {
		if (!condition) {
			throw new AssertionError(what);
		}
	}

	void note(String text) {
		System.out.println("[alice-test] " + text);
	}

	/** A picture as a player would see it, with the interface at its usual size. */
	void shoot(String name) {
		this.shoot(name, 1280, 720, 3);
	}

	void shoot(String name, int width, int height, int guiScale) {
		this.context.getInput().resizeWindow(width, height);
		this.context.runOnClient(mc -> {
			mc.options.guiScale().set(guiScale);
			mc.resizeDisplay();
		});
		this.context.waitTicks(7);
		this.context.takeScreenshot(TestScreenshotOptions.of(name).disableCounterPrefix());
		this.context.getInput().resizeWindow(240, 240);
		this.context.runOnClient(net.minecraft.client.Minecraft::resizeDisplay);
		this.context.waitTick();
	}
}
