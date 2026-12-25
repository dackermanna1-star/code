package dev.fullstop.test;

import dev.fullstop.Hero;
import dev.fullstop.client.HeroInput;
import dev.fullstop.Move;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.CameraType;
import net.minecraft.client.KeyMapping;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;

/** Small conveniences shared by the scripted tests. */
final class Stage {
	final ClientGameTestContext ctx;
	final TestSingleplayerContext game;
	private int shot;
	String prefix = "";

	Stage(ClientGameTestContext ctx, TestSingleplayerContext game) {
		this.ctx = ctx;
		this.game = game;
	}

	static boolean wanted(String scene) {
		String only = System.getProperty("fullstop.scene", "");
		return only.isEmpty() || java.util.List.of(only.split(",")).contains(scene);
	}

	static void quick(ClientGameTestContext ctx) {
		ctx.runOnClient(mc -> mc.options.menuBackgroundBlurriness().set(0));
	}

	void cmd(String c) {
		this.game.getServer().runCommand(c);
	}

	/** Runs as the player, at the player. */
	void as(String c) {
		this.cmd("execute as @p at @s run " + c);
	}

	void key(Move m) {
		this.ctx.getInput().pressKey(HeroInput.MOVES[m.ordinal()]);
	}

	KeyMapping mapping(Move m) {
		return HeroInput.MOVES[m.ordinal()];
	}

	void view(CameraType type) {
		this.ctx.runOnClient(mc -> mc.options.setCameraType(type));
	}

	void shot(String name) {
		this.ctx.runOnClient(mc -> {
			mc.gui.getChat().clearMessages(false);
			mc.getToastManager().clear();
		});
		this.ctx.takeScreenshot(TestScreenshotOptions.of(String.format("%s%02d_%s", this.prefix, this.shot++, name)).disableCounterPrefix());
	}

	void wait(int ticks) {
		this.ctx.waitTicks(ticks);
	}

	void hero() {
		this.cmd("fullstop become @a");
		this.ctx.waitFor(mc -> Hero.is(mc.player), 100);
	}

	void check(boolean ok, String what) {
		if (!ok) throw new AssertionError("FAILED: " + what);
		System.out.println("[fullstop-test] ok: " + what);
	}

	interface Query<T> {
		T get(ServerPlayer player, ServerLevel level);
	}

	<T> T server(Query<T> q) {
		return this.game.getServer().computeOnServer(s -> {
			ServerPlayer p = s.getPlayerList().getPlayers().getFirst();
			return q.get(p, p.level());
		});
	}
}
