package dev.arcadecraft.gametest;

import dev.arcadecraft.block.entity.BasketballBlockEntity;
import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.block.entity.WhackBlockEntity;
import dev.arcadecraft.client.camera.Viewpoint;
import dev.arcadecraft.client.screen.CabinetScreen;
import dev.arcadecraft.client.screen.ClawScreen;
import dev.arcadecraft.client.screen.HoopsScreen;
import dev.arcadecraft.client.screen.MachineScreen;
import dev.arcadecraft.client.screen.OperatorScreen;
import dev.arcadecraft.client.screen.RedemptionScreen;
import dev.arcadecraft.client.screen.WhackScreen;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.data.ScoreEntry;
import dev.arcadecraft.machine.GameSession;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.registry.ModBlocks;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.sim.ClawSim;
import dev.arcadecraft.sim.HoopsSim;
import dev.arcadecraft.sim.PrizePit;
import dev.arcadecraft.sim.SimInput;
import dev.arcadecraft.sim.WhackSim;
import dev.arcadecraft.sim.cabinet.CabinetGame;
import dev.arcadecraft.sim.cabinet.GameMode;
import dev.arcadecraft.sim.cabinet.MiniGame;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.function.Predicate;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.TestInput;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestDedicatedServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerConnection;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import org.lwjgl.glfw.GLFW;

/** Plays every machine through real key and mouse input and checks that client and server agree. */
public class ArcadeClientTests implements FabricClientGameTest {
	private static final int WIDTH = 1280;
	private static final int HEIGHT = 720;
	private static final int FLOOR = -61;
	private static final BlockPos CABINET = new BlockPos(0, FLOOR, 0);
	private static final BlockPos CLAW = new BlockPos(2, FLOOR, 0);
	private static final BlockPos WHACK = new BlockPos(4, FLOOR, 0);
	private static final BlockPos HOOPS = new BlockPos(7, FLOOR, 0);
	private static final BlockPos REDEMPTION = new BlockPos(9, FLOOR, 0);
	/** Tickets announced by all games so far. */
	private static int ticketsWon;

	/** What a bot does during one client tick: buttons to hold and optionally a new cursor position. */
	private record Move(int buttons, double[] cursor) {
		private Move(int buttons) {
			this(buttons, null);
		}
	}

	/** Comma-separated scenario names in this system property limit the run to those. */
	private static boolean enabled(String scenario) {
		String only = System.getProperty("arcadecraft.scenarios", "");
		return only.isEmpty() || List.of(only.split(",")).contains(scenario);
	}

	private static void run(String scenario, Runnable test) {
		if (enabled(scenario)) {
			test.run();
		}
	}

	@Override
	public void runTest(ClientGameTestContext context) {
		// Menu blur is so slow on software renderers that loading the world would time out.
		context.runOnClient(minecraft -> minecraft.options.menuBackgroundBlurriness().set(0));
		if (!System.getProperty("arcadecraft.scenarios", "").equals("multiplayer")) {
			singleplayer(context);
		}
		if (enabled("multiplayer")) {
			multiplayer(context);
		}
	}

	private static void singleplayer(ClientGameTestContext context) {
		try (TestSingleplayerContext game = context.worldBuilder().create()) {
			game.getClientWorld().waitForChunksDownload();
			context.getInput().resizeWindow(WIDTH, HEIGHT);
			buildArcade(context, game.getServer());
			// Not for downloads: a server slowed down by software rendering hardly gets to load distant chunks.
			game.getClientWorld().waitForChunksRender(false);
			run("gallery", () -> gallery(context, game.getServer()));
			for (CabinetGame cabinet : CabinetGame.values()) {
				run(cabinet.id(), () -> playCabinet(context, game.getServer(), cabinet));
			}
			run("claw", () -> playClaw(context, game.getServer()));
			run("whack", () -> playWhack(context, game.getServer()));
			run("hoops", () -> playHoops(context, game.getServer()));
			run("menus", () -> menus(context, game.getServer()));
		}
	}

	private static void multiplayer(ClientGameTestContext context) {
		try (TestDedicatedServerContext server = context.worldBuilder().createServer(); TestServerConnection connection = server.connect()) {
			context.getInput().resizeWindow(WIDTH, HEIGHT);
			buildArcade(context, server);
			spectate(context, server);
		}
	}

	private static void buildArcade(ClientGameTestContext context, TestServerContext server) {
		server.runCommand("time set noon");
		// A real teleport keeps client and server agreed on the position, and placed machines face the player.
		server.runCommand("tp @a[limit=1] 4.5 " + (FLOOR + 1) + " 4.5 180 0");
		server.runOnServer(minecraft -> {
			ServerPlayer player = player(minecraft.getPlayerList().getPlayers());
			for (BlockPos pos : BlockPos.betweenClosed(-3, FLOOR, -4, 13, FLOOR, 6)) {
				player.level().setBlockAndUpdate(pos, (pos.getX() + pos.getZ() & 1) == 0 ? Blocks.POLISHED_DEEPSLATE.defaultBlockState() : Blocks.SMOOTH_QUARTZ.defaultBlockState());
			}
			for (var spot : Map.of(CABINET, ModBlocks.ARCADE_CABINET, CLAW, ModBlocks.CLAW_MACHINE, WHACK, ModBlocks.WHACK_A_MOLE,
					HOOPS, ModBlocks.BASKETBALL_ARCADE, REDEMPTION, ModBlocks.TICKET_REDEMPTION).entrySet()) {
				check(TestPlayer.place(player, spot.getValue(), spot.getKey()).consumesAction(), "could not place " + spot.getValue());
			}
			int x = -2;
			for (Block prop : ModBlocks.PROPS) {
				TestPlayer.place(player, prop, new BlockPos(x++, FLOOR, 3));
			}
		});
		context.waitFor(minecraft -> List.of(CABINET, CLAW, WHACK, HOOPS, REDEMPTION).stream().noneMatch(pos -> minecraft.level.getBlockState(pos.above()).isAir()), 1200);
		context.waitTicks(20);
	}

	private static ServerPlayer player(List<ServerPlayer> players) {
		return players.getFirst();
	}

	private static void check(boolean condition, String message) {
		if (!condition) {
			throw new AssertionError(message);
		}
	}

	/** Moves the player and points the camera; positions are feet coordinates. */
	private static void stand(ClientGameTestContext context, TestServerContext server, double x, double y, double z, float yaw, float pitch) {
		server.runCommand("tp @a[limit=1] " + x + " " + y + " " + z + " " + yaw + " " + pitch);
		context.waitTicks(5);
	}

	private static void gallery(ClientGameTestContext context, TestServerContext server) {
		context.runOnClient(minecraft -> minecraft.options.hideGui = true);
		stand(context, server, 4.5, FLOOR + 1.6, 8, 180, 12);
		context.waitTicks(20);
		context.takeScreenshot("arcade");
		stand(context, server, 2, FLOOR + 1.4, 3.6, 180, 8);
		context.takeScreenshot("left");
		stand(context, server, 8.5, FLOOR + 1.6, 4, 180, 8);
		context.takeScreenshot("right");
		stand(context, server, 2.5, FLOOR + 1.3, 5.2, 180, 38);
		context.takeScreenshot("props");
		context.runOnClient(minecraft -> minecraft.options.hideGui = false);
	}

	// --- playing ---

	private static <T extends GameMachineBlockEntity> T machine(Minecraft minecraft, Class<T> type) {
		return minecraft.screen instanceof MachineScreen<?> screen ? type.cast(screen.machine()) : null;
	}

	/** Walks up to a machine, uses it and waits for its screen. */
	private static void open(ClientGameTestContext context, TestServerContext server, BlockPos ground, double centerX, Class<? extends Screen> screen) {
		stand(context, server, centerX, FLOOR + 1, 2.4, 180, 10);
		context.getInput().pressKey(options -> options.keyUse);
		context.waitForScreen(screen);
		context.waitTicks(15);
	}

	/** Runs a bot until the local game has a result, taking two photos on the way. */
	private static <S> SessionView.Result play(ClientGameTestContext context, Class<S> type, Function<S, Move> bot, String name, Predicate<S> photo) {
		TestInput input = context.getInput();
		int[] keys = {GLFW.GLFW_KEY_A, GLFW.GLFW_KEY_D, GLFW.GLFW_KEY_W, GLFW.GLFW_KEY_S, GLFW.GLFW_KEY_SPACE};
		int held = 0;
		int photos = 0;
		int nextPhoto = 0;
		for (int tick = 0; tick < 200_000; tick++) {
			SessionView view = context.computeOnClient(minecraft -> machine(minecraft, GameMachineBlockEntity.class).view());
			if (view == null) {
				check(tick < 400, name + " did not start");
				context.waitTick();
				continue;
			}
			if (view.result() != null) {
				for (int key : keys) {
					input.releaseKey(key);
				}
				context.waitTicks(10);
				context.takeScreenshot(name + "-result");
				ticketsWon += view.result().tickets();
				return view.result();
			}
			S sim = type.cast(view.sim());
			Move move = context.computeOnClient(minecraft -> bot.apply(sim));
			if (move.cursor() != null) {
				input.setCursorPos(move.cursor()[0], move.cursor()[1]);
			}
			for (int i = 0; i < keys.length; i++) {
				int bit = 1 << i;
				if ((move.buttons() & bit) != 0 && (held & bit) == 0) {
					input.holdKey(keys[i]);
				} else if ((move.buttons() & bit) == 0 && (held & bit) != 0) {
					input.releaseKey(keys[i]);
				}
			}
			held = move.buttons();
			context.waitTick();
			if (photos < 2 && tick >= nextPhoto && context.computeOnClient(minecraft -> photo.test(sim))) {
				context.takeScreenshot(name + "-" + ++photos);
				nextPhoto = tick + 50;
			}
		}
		throw new AssertionError(name + " never finished");
	}

	private static void close(ClientGameTestContext context) {
		context.getInput().pressKey(GLFW.GLFW_KEY_ESCAPE);
		context.waitForScreen(null);
		context.waitTicks(5);
	}

	/** The score on the server's leaderboard must be the one the client simulated. */
	private static void checkRecorded(TestServerContext server, String board, SessionView.Result result) {
		int recorded = server.computeOnServer(minecraft -> ArcadeSavedData.get(minecraft).board(board).stream().mapToInt(ScoreEntry::score).max().orElse(0));
		check(recorded == result.score(), board + ": client saw " + result.score() + ", server recorded " + recorded);
	}

	private static void playCabinet(ClientGameTestContext context, TestServerContext server, CabinetGame game) {
		open(context, server, CABINET, 0.5, CabinetScreen.class);
		while (context.computeOnClient(minecraft -> ((CabinetScreen) minecraft.screen).game() != game)) {
			context.getInput().pressKey(GLFW.GLFW_KEY_D);
			context.waitTicks(3);
		}
		context.waitTicks(20);
		context.takeScreenshot(game.id() + "-menu");
		context.getInput().pressKey(GLFW.GLFW_KEY_SPACE);
		// After eight seconds the bot stops trying so that the game comes to an end.
		SessionView.Result result = play(context, MiniGame.class, sim -> new Move(sim.frame() < 60 * 8 ? sim.demoInput() & 31 : 0),
				game.id(), sim -> sim.frame() > 200);
		check(result.score() > 0, game + " ended without a score");
		checkRecorded(server, CabinetBlockEntity.board(game, GameMode.CLASSIC), result);
		context.getInput().pressKey(GLFW.GLFW_KEY_SPACE);
		context.waitTicks(3);
		check(context.computeOnClient(minecraft -> machine(minecraft, CabinetBlockEntity.class).view() == null), "Space did not lead back to the menu");
		close(context);
	}

	private static Move steerClaw(ClawSim sim, int[] still) {
		if (sim.phase() != ClawSim.Phase.AIM) {
			return new Move(0);
		}
		PrizePit.Prize target = sim.pit().prizes().stream().filter(prize -> Math.abs(prize.x() - 8) < 4.4F && Math.abs(prize.z() - 8) < 4.4F)
				.max((a, b) -> Float.compare(a.y(), b.y())).orElse(sim.pit().prizes().getFirst());
		float dx = target.x() - sim.gantryX();
		float dz = target.z() - sim.gantryZ();
		int input = (dx > 0.5F ? SimInput.RIGHT : dx < -0.5F ? SimInput.LEFT : 0) | (dz > 0.5F ? SimInput.DOWN : dz < -0.5F ? SimInput.UP : 0);
		return new Move(input == 0 && ++still[0] > 25 ? SimInput.A : input);
	}

	private static void playClaw(ClientGameTestContext context, TestServerContext server) {
		open(context, server, CLAW, 2.5, ClawScreen.class);
		context.takeScreenshot("claw-start");
		for (int turn = 1; ; turn++) {
			context.getInput().pressKey(GLFW.GLFW_KEY_SPACE);
			int[] still = {0};
			SessionView.Result result = play(context, ClawSim.class, sim -> steerClaw(sim, still), "claw", sim -> sim.phase() == ClawSim.Phase.LOWER || sim.phase() == ClawSim.Phase.CARRY);
			int won = context.computeOnClient(minecraft -> ((ClawSim) machine(minecraft, ClawMachineBlockEntity.class).view().sim()).wonSlots().size());
			check(won == result.score(), "client and server disagree about the prize");
			if (won > 0) {
				break;
			}
			check(turn < 8, "no prize in " + turn + " turns");
		}
		close(context);
		int prizes = server.computeOnServer(minecraft -> {
			ServerPlayer player = player(minecraft.getPlayerList().getPlayers());
			return player.level().getEntitiesOfClass(ItemEntity.class, player.getBoundingBox().inflate(4)).size() + (player.getInventory().isEmpty() ? 0 : 1);
		});
		check(prizes > 0, "the won prize never left the machine");
	}

	/** Cursor position above every mole hole, found by scanning the screen. */
	private static double[][] findHoles(Minecraft minecraft) {
		Viewpoint view = Viewpoint.of(machine(minecraft, WhackBlockEntity.class), 0, 0);
		double[][] cursors = new double[WhackSim.HOLES][];
		for (int hole = 0; hole < WhackSim.HOLES; hole++) {
			double best = Double.MAX_VALUE;
			for (int x = 0; x < WIDTH; x += 8) {
				for (int y = 0; y < HEIGHT; y += 8) {
					float[] point = view.pickPlane(x * 2F / WIDTH - 1, 1 - y * 2F / HEIGHT, (float) WIDTH / HEIGHT, 16.5F);
					double distance = point == null ? Double.MAX_VALUE : Math.hypot(point[0] - WhackSim.HOLE_X[hole], point[1] - WhackSim.HOLE_Z[hole]);
					if (distance < best) {
						best = distance;
						cursors[hole] = new double[] {x, y};
					}
				}
			}
			check(best < 0.6, "hole " + hole + " cannot be reached with the mouse");
		}
		return cursors;
	}

	private static void playWhack(ClientGameTestContext context, TestServerContext server) {
		open(context, server, WHACK, 5, WhackScreen.class);
		context.takeScreenshot("whack-start");
		double[][] holes = context.computeOnClient(ArcadeClientTests::findHoles);
		String board = context.computeOnClient(minecraft -> WhackBlockEntity.board(machine(minecraft, WhackBlockEntity.class).difficulty()));
		boolean[] swinging = {false};
		context.getInput().pressKey(GLFW.GLFW_KEY_SPACE);
		SessionView.Result result = play(context, WhackSim.class, sim -> {
			swinging[0] = !swinging[0];
			for (WhackSim.Mole mole : sim.moles()) {
				if (mole.type() != WhackSim.MoleType.CREEPER && !mole.bonked() && mole.height() > 0.4F) {
					boolean onTarget = Math.hypot(sim.cursorX() - WhackSim.HOLE_X[mole.hole()], sim.cursorZ() - WhackSim.HOLE_Z[mole.hole()]) < 1.5;
					return new Move(onTarget && swinging[0] ? SimInput.A : 0, holes[mole.hole()]);
				}
			}
			return new Move(0);
		}, "whack", sim -> sim.frame() > 800 && sim.swingAmount() > 0.3F);
		check(result.score() > 500, "aiming with the mouse scored only " + result.score());
		checkRecorded(server, board, result);
		close(context);
	}

	private static void playHoops(ClientGameTestContext context, TestServerContext server) {
		open(context, server, HOOPS, 7.5, HoopsScreen.class);
		context.takeScreenshot("hoops-start");
		String board = context.computeOnClient(minecraft -> BasketballBlockEntity.board(machine(minecraft, BasketballBlockEntity.class).difficulty()));
		int[] baskets = {0};
		context.getInput().pressKey(GLFW.GLFW_KEY_SPACE);
		SessionView.Result result = play(context, HoopsSim.class, sim -> {
			baskets[0] = sim.baskets();
			// A client tick is three frames, so let go slightly before the mark.
			boolean charge = !sim.countingDown() && (!sim.isHolding() || sim.chargeLevel() < sim.idealCharge() - 0.02F);
			return new Move(charge ? SimInput.A : 0, new double[] {WIDTH / 2.0, HEIGHT / 2.0});
		}, "hoops", sim -> sim.frame() > 500 && (sim.isHolding() && sim.chargeLevel() > 0.4F || sim.netShake() > 0.5F));
		check(baskets[0] > 5, "only " + baskets[0] + " baskets with good timing");
		checkRecorded(server, board, result);
		check(result.tickets() > 0, "a good game earned no tickets");
		context.waitFor(minecraft -> minecraft.player.getInventory().countItem(ModItems.ARCADE_TICKET) >= ticketsWon, 600);
		context.waitTicks(20);
		close(context);
		int tickets = server.computeOnServer(minecraft -> player(minecraft.getPlayerList().getPlayers()).getInventory().countItem(ModItems.ARCADE_TICKET));
		check(tickets == ticketsWon, "all games won " + ticketsWon + " tickets but received " + tickets);
	}

	private static void menus(ClientGameTestContext context, TestServerContext server) {
		stand(context, server, 2.5, FLOOR + 1, 2.4, 180, 10);
		sneakUse(context, OperatorScreen.class);
		context.takeScreenshot("operator-claw");
		close(context);
		stand(context, server, 5, FLOOR + 1, 2.4, 180, 10);
		sneakUse(context, OperatorScreen.class);
		context.takeScreenshot("operator-whack");
		close(context);

		server.runOnServer(minecraft -> {
			ServerPlayer player = player(minecraft.getPlayerList().getPlayers());
			player.getInventory().add(new ItemStack(ModItems.ARCADE_TICKET, 64));
			player.getInventory().add(new ItemStack(ModItems.ARCADE_TICKET, 30));
			ArcadeSavedData.get(minecraft).setBalance(player.getUUID(), 0);
		});
		stand(context, server, 10, FLOOR + 1, 2.4, 180, 10);
		context.takeScreenshot("tickets-in-hand");
		// First click feeds the stack in hand, the next one opens the counter.
		context.getInput().pressKey(options -> options.keyUse);
		context.waitTicks(12);
		context.takeScreenshot("tickets-fed");
		int balance = server.computeOnServer(minecraft -> ArcadeSavedData.get(minecraft).balance(player(minecraft.getPlayerList().getPlayers()).getUUID()));
		check(balance == 64, "expected 64 tickets in the account, found " + balance);
		context.getInput().pressKey(options -> options.keyUse);
		context.waitForScreen(RedemptionScreen.class);
		context.waitTicks(5);
		double scale = context.computeOnClient(minecraft -> (double) minecraft.getWindow().getGuiScale());
		double left = context.computeOnClient(minecraft -> (minecraft.screen.width - 236) / 2) * scale;
		double top = context.computeOnClient(minecraft -> (minecraft.screen.height - 223) / 2) * scale;
		context.getInput().setCursorPos(left + (8 + 13) * scale, top + (18 + 10) * scale);
		context.waitTick();
		context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		context.waitTicks(3);
		context.takeScreenshot("redemption");
		context.getInput().setCursorPos(left + 204 * scale, top + 117 * scale);
		context.waitTick();
		context.getInput().pressMouse(GLFW.GLFW_MOUSE_BUTTON_LEFT);
		context.waitTicks(10);
		int after = server.computeOnServer(minecraft -> ArcadeSavedData.get(minecraft).balance(player(minecraft.getPlayerList().getPlayers()).getUUID()));
		check(after < balance, "clicking a prize and Redeem spent nothing");
		int shown = context.computeOnClient(minecraft -> ((RedemptionScreen) minecraft.screen).getMenu().balance());
		check(shown == after, "the screen shows " + shown + " tickets instead of " + after);
		close(context);
		context.takeScreenshot("prize-dispensed");
	}

	private static void sneakUse(ClientGameTestContext context, Class<? extends Screen> screen) {
		context.getInput().holdKey(options -> options.keyShift);
		context.waitTicks(3);
		context.getInput().pressKey(options -> options.keyUse);
		context.waitForScreen(screen);
		context.getInput().releaseKey(options -> options.keyShift);
		context.waitTicks(5);
	}

	/** On a real server: watch somebody else play and get turned away while they do. */
	private static void spectate(ClientGameTestContext context, TestServerContext server) {
		stand(context, server, 0.5, FLOOR + 1, 2.4, 180, 5);
		TestPlayer[] rival = {null};
		int[] score = {0};
		server.runOnServer(minecraft -> {
			rival[0] = TestPlayer.join(minecraft.overworld(), "Rival", new BlockPos(1, FLOOR + 1, 2));
			CabinetBlockEntity cabinet = (CabinetBlockEntity) minecraft.overworld().getBlockEntity(CABINET.above());
			cabinet.interact(rival[0]);
			cabinet.startGame(rival[0], CabinetBlockEntity.option(CabinetGame.VOID_RAIDERS, GameMode.CLASSIC));
			check(cabinet.session() != null, "rival could not start");
		});
		for (int tick = 0; tick < 200_000; tick++) {
			boolean running = server.computeOnServer(minecraft -> {
				CabinetBlockEntity cabinet = (CabinetBlockEntity) minecraft.overworld().getBlockEntity(CABINET.above());
				GameSession session = cabinet.session();
				for (int i = 0; i < 6 && cabinet.session() == session && session.accepts(session.history().size(), 1); i++) {
					cabinet.receiveInput(rival[0], session.id(), session.history().size(), IntArrayList.of(((MiniGame) session.sim()).demoInput()));
				}
				score[0] = session.sim().score();
				return cabinet.session() != null && session.sim().frame() < 60 * 12;
			});
			context.waitTick();
			if (!running) {
				break;
			}
		}
		// Spectators run a few frames behind; give the last packets time to arrive.
		context.waitTicks(40);
		int[] seen = context.computeOnClient(minecraft -> {
			SessionView view = ((CabinetBlockEntity) minecraft.level.getBlockEntity(CABINET.above())).view();
			check(view != null && !view.local(), "the spectator does not see the game");
			return new int[] {view.sim().frame(), view.sim().score()};
		});
		check(seen[0] > 60 * 10, "the spectator only saw " + seen[0] + " frames");
		context.takeScreenshot("spectator");
		context.getInput().pressKey(options -> options.keyUse);
		context.waitTicks(10);
		check(context.computeOnClient(minecraft -> minecraft.screen == null), "got onto a machine that is in use");
		context.takeScreenshot("occupied");
		server.runOnServer(minecraft -> ((CabinetBlockEntity) minecraft.overworld().getBlockEntity(CABINET.above())).leave(rival[0]));
		context.waitTicks(10);
		int finalScore = context.computeOnClient(minecraft -> ((CabinetBlockEntity) minecraft.level.getBlockEntity(CABINET.above())).view().result().score());
		check(finalScore == score[0], "the spectator was told " + finalScore + " instead of " + score[0]);
		check(seen[1] == score[0], "the spectator's own simulation reached " + seen[1] + " instead of " + score[0]);
		server.runOnServer(minecraft -> rival[0].close());

		// Now play over the network connection and walk away in the middle.
		open(context, server, CABINET, 0.5, CabinetScreen.class);
		context.getInput().pressKey(GLFW.GLFW_KEY_SPACE);
		context.waitFor(minecraft -> machine(minecraft, CabinetBlockEntity.class).view() instanceof SessionView view && view.local());
		context.getInput().holdKey(GLFW.GLFW_KEY_SPACE);
		context.waitFor(minecraft -> machine(minecraft, CabinetBlockEntity.class).view().sim().frame() > 300, 20_000);
		int own = context.computeOnClient(minecraft -> machine(minecraft, CabinetBlockEntity.class).view().sim().score());
		context.getInput().releaseKey(GLFW.GLFW_KEY_SPACE);
		close(context);
		check(server.computeOnServer(minecraft -> ((CabinetBlockEntity) minecraft.overworld().getBlockEntity(CABINET.above())).session() == null), "Escape left the game running");
		check(own == 0 || server.computeOnServer(minecraft -> !ArcadeSavedData.get(minecraft).boards().isEmpty()), "no score was recorded");
	}
}
