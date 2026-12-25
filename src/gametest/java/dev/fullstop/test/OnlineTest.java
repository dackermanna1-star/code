package dev.fullstop.test;

import dev.fullstop.Hero;
import dev.fullstop.Move;
import dev.fullstop.TimeStop;
import dev.fullstop.client.HeroInput;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestDedicatedServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerConnection;
import net.minecraft.world.entity.EntityType;

/** The same powers over a real connection to a dedicated server, and across a reconnect. */
@SuppressWarnings("UnstableApiUsage")
public class OnlineTest implements FabricClientGameTest {
	@Override
	public void runTest(ClientGameTestContext ctx) {
		if (!Stage.wanted("online")) return;
		Stage.quick(ctx);
		ctx.getInput().resizeWindow(427, 240);
		java.util.Properties p = new java.util.Properties();
		p.setProperty("online-mode", "false");
		p.setProperty("spawn-protection", "0");
		try (TestDedicatedServerContext server = ctx.worldBuilder().createServer(p)) {
			try (TestServerConnection c = server.connect()) {
				c.getClientWorld().waitForChunksRender();
				server.runCommand("gamerule spawn_mobs false");
				server.runCommand("gamemode survival @a");
				server.runCommand("tp @p 0.5 -60 0.5 0 0");
				server.runCommand("fullstop become @a");
				ctx.waitFor(mc -> Hero.is(mc.player), 100);
				System.out.println("[fullstop-test] ok: transformation reaches a remote client");
				ctx.waitTicks(30);
				server.runCommand("summon zombie 0.5 -60 10.5 {NoAI:1b}");
				ctx.waitTicks(10);
				ctx.getInput().pressKey(HeroInput.MOVES[Move.EM_DASH.ordinal()]);
				ctx.waitTicks(30);
				double z = server.computeOnServer(s -> s.getPlayerList().getPlayers().getFirst().getZ());
				boolean dead = server.computeOnServer(s -> s.overworld().getEntities(EntityType.ZOMBIE, e -> e.isAlive()).isEmpty());
				if (z < 22 || !dead) throw new AssertionError("dash online: z=" + z + " dead=" + dead);
				System.out.println("[fullstop-test] ok: Em Dash is not rejected by the server's movement checks (z=" + z + ")");
				ctx.getInput().pressKey(HeroInput.MOVES[Move.COMMA.ordinal()]);
				ctx.waitFor(mc -> TimeStop.client != null, 60);
				ctx.waitTicks(TimeStop.DURATION + 20);
				ctx.waitFor(mc -> TimeStop.client == null, 60);
				System.out.println("[fullstop-test] ok: the Comma starts and ends online");
			}
			ctx.waitTicks(20);
			try (TestServerConnection c = server.connect()) {
				c.getClientWorld().waitForChunksRender();
				ctx.waitFor(mc -> Hero.is(mc.player), 100);
				System.out.println("[fullstop-test] ok: still the hero after reconnecting");
			}
		}
	}
}
