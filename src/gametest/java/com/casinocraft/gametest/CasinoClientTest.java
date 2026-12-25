package com.casinocraft.gametest;

import com.casinocraft.block.MachineBlock;
import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.SlotMachineBlockEntity;
import com.casinocraft.block.entity.TestAccess;
import com.casinocraft.game.pusher.BodyKind;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.registry.ModBlocks;
import com.casinocraft.registry.ModItems;
import com.mojang.blaze3d.platform.InputConstants;
import java.util.List;
import java.util.Objects;
import java.util.function.BiPredicate;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.fabricmc.fabric.api.client.gametest.v1.screenshot.TestScreenshotOptions;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/** Plays every machine in a real client and takes pictures of it. */
public class CasinoClientTest implements FabricClientGameTest {
	private static final int WIDTH = 1280;
	private static final int HEIGHT = 720;

	private ClientGameTestContext context;
	private TestSingleplayerContext game;
	private BlockPos floor;

	@Override
	public void runTest(ClientGameTestContext testContext) {
		this.context = testContext;
		this.context.runOnClient(minecraft -> {
			// Software rendering has to stay fast, because the server only generates chunks while it is ahead of the client.
			minecraft.options.menuBackgroundBlurriness().set(0);
			minecraft.options.renderDistance().set(3);
			minecraft.options.simulationDistance().set(5);
		});
		this.context.getInput().resizeWindow(427, 240);
		try (TestSingleplayerContext singleplayer = testContext.worldBuilder().create()) {
			this.game = singleplayer;
			this.game.getClientWorld().waitForChunksRender();
			this.build();
			this.context.getInput().resizeWindow(WIDTH, HEIGHT);
			this.show();
		}
	}

	private static void place(ServerLevel level, MachineBlock block, BlockPos main, Direction facing) {
		BlockState state = block.defaultBlockState().setValue(MachineBlock.FACING, facing);
		level.setBlock(main, state, Block.UPDATE_ALL);
		block.setPlacedBy(level, main, state, null, ItemStack.EMPTY);
	}

	private void build() {
		this.floor = this.game.getServer().computeOnServer(server -> {
			ServerPlayer player = server.getPlayerList().getPlayers().getFirst();
			ServerLevel level = player.level();
			BlockPos origin = player.blockPosition();
			for (BlockPos pos : BlockPos.betweenClosed(origin.offset(-8, -1, -6), origin.offset(8, 5, 6))) {
				boolean wall = pos.getZ() == origin.getZ() - 6 || Math.abs(pos.getX() - origin.getX()) == 8;
				level.setBlock(pos, (pos.getY() < origin.getY() ? Blocks.RED_CARPET : Blocks.AIR).defaultBlockState(), Block.UPDATE_CLIENTS);
				if (pos.getY() < origin.getY()) {
					level.setBlock(pos, Blocks.DARK_OAK_PLANKS.defaultBlockState(), Block.UPDATE_CLIENTS);
				} else if (wall) {
					level.setBlock(pos, Blocks.RED_TERRACOTTA.defaultBlockState(), Block.UPDATE_CLIENTS);
				}
			}
			place(level, ModBlocks.SLOT_MACHINE, origin.offset(-5, 0, -3), Direction.SOUTH);
			place(level, ModBlocks.SLOT_MACHINE, origin.offset(-6, 0, -3), Direction.SOUTH);
			place(level, ModBlocks.ROULETTE_TABLE, origin.offset(-3, 0, -3), Direction.SOUTH);
			place(level, ModBlocks.COIN_PUSHER, origin.offset(3, 0, -3), Direction.SOUTH);
			for (ItemStack stack : List.of(new ItemStack(ModItems.CASINO_COIN, 64), new ItemStack(ModItems.CASINO_BILL_5, 12), new ItemStack(ModItems.CASINO_BILL_100, 3))) {
				player.getInventory().add(stack);
			}
			return origin;
		});
	}

	private <T extends MachineBlockEntity> T machine(ServerLevel level, int x, Class<T> type) {
		return type.cast(level.getBlockEntity(this.floor.offset(x, 0, -3)));
	}

	private interface MachineAction<T> {
		void run(T machine, ServerPlayer player);
	}

	private <T extends MachineBlockEntity> void on(int x, Class<T> type, MachineAction<T> action) {
		this.game.getServer().runOnServer(server -> {
			ServerPlayer player = server.getPlayerList().getPlayers().getFirst();
			action.run(this.machine(player.level(), x, type), player);
		});
	}

	private void shot(String name) {
		this.context.runOnClient(minecraft -> minecraft.getToastManager().clear());
		this.context.takeScreenshot(TestScreenshotOptions.of(name).withSize(WIDTH, HEIGHT));
	}

	private void look(double x, double y, double z, float yaw, float pitch) {
		this.game.getServer().runCommand("tp @p " + (this.floor.getX() + x) + " " + (this.floor.getY() + y) + " " + (this.floor.getZ() + z) + " " + yaw + " " + pitch);
		this.context.waitTicks(3);
	}

	private void show() {
		this.game.getServer().runCommand("time set noon");
		this.game.getServer().runCommand("gamemode creative @p");
		this.context.runOnClient(minecraft -> minecraft.options.hideGui = true);
		this.look(0.5, 0.6, 3.5, 180, 12);
		this.context.waitTicks(20);
		this.shot("overview");
		this.look(-4, 0.4, 0.2, 180, 16);
		this.shot("slots_outside");
		this.look(-1.5, 1, 0, 180, 40);
		this.shot("roulette_outside");
		this.look(4, 0.4, 0.4, 180, 12);
		this.shot("pusher_outside");
		this.context.runOnClient(minecraft -> minecraft.options.hideGui = false);

		// For example "slots,pusher"; everything by default.
		String machines = Objects.requireNonNullElse(System.getenv("CASINO_CLIENT_TEST"), "directions,slots,roulette,pusher");
		if (machines.contains("directions")) {
			this.directions();
		}
		if (machines.contains("slots")) {
			this.slots();
		}
		if (machines.contains("roulette")) {
			this.roulette();
		}
		if (machines.contains("pusher")) {
			this.pusher();
		}
	}

	/** Clicks a widget of the open interface with the mouse. */
	private void press(String translationKey) {
		String label = Component.translatable(translationKey).getString();
		double[] center = this.context.computeOnClient(minecraft -> {
			AbstractWidget widget = minecraft.screen.children().stream()
				.filter(child -> child instanceof AbstractWidget candidate && candidate.getMessage().getString().equals(label))
				.map(AbstractWidget.class::cast).findFirst().orElseThrow(() -> new AssertionError("No button " + label));
			double scale = minecraft.getWindow().getGuiScale();
			return new double[] {(widget.getX() + widget.getWidth() / 2.0) * scale, (widget.getY() + widget.getHeight() / 2.0) * scale};
		});
		this.click(center[0], center[1]);
		// Out of the way, or tooltips would cover the pictures.
		this.context.getInput().setCursorPos(2, 2);
		this.context.waitTicks(3);
	}

	private void click(double x, double y) {
		this.context.getInput().setCursorPos(x, y);
		this.context.waitTick();
		this.context.getInput().pressMouse(InputConstants.MOUSE_BUTTON_LEFT);
		this.context.waitTicks(3);
	}

	private <T extends MachineBlockEntity> void check(int x, Class<T> type, String what, BiPredicate<T, ServerPlayer> condition) {
		this.on(x, type, (machine, player) -> {
			if (!condition.test(machine, player)) {
				throw new AssertionError(what);
			}
		});
	}

	/** Machines have to look right whichever way they face. */
	private void directions() {
		this.game.getServer().runOnServer(server -> {
			ServerPlayer player = server.getPlayerList().getPlayers().getFirst();
			ServerLevel level = player.level();
			BlockPos center = this.floor.offset(0, 0, 16);
			place(level, ModBlocks.SLOT_MACHINE, center.offset(-3, 0, 0), Direction.WEST);
			place(level, ModBlocks.SLOT_MACHINE, center.offset(-3, 0, 2), Direction.EAST);
			place(level, ModBlocks.ROULETTE_TABLE, center.offset(0, 0, 3), Direction.EAST);
			place(level, ModBlocks.COIN_PUSHER, center.offset(4, 0, 0), Direction.WEST);
			place(level, ModBlocks.SLOT_MACHINE, center.offset(6, 0, 2), Direction.NORTH);
			for (Item item : List.of(ModItems.CASINO_BILL_20, ModBlocks.SLOT_MACHINE.asItem(), ModBlocks.ROULETTE_TABLE.asItem(), ModBlocks.COIN_PUSHER.asItem())) {
				player.getInventory().add(new ItemStack(item));
			}
		});
		this.look(1.5, 0, 11, 0, 8);
		this.context.waitTicks(10);
		this.shot("directions");
		this.game.getServer().runCommand("clear @p casinocraft:casino_bill_20");
	}

	private void slots() {
		this.look(-4.5, 0, -0.9, 180, 10);
		this.on(-5, SlotMachineBlockEntity.class, (machine, player) -> {
			TestAccess.setCredit(machine, player.getUUID(), 500);
			machine.use(player, machine.toMachine(machine.center()));
		});
		this.context.waitTicks(14);
		this.shot("slots_menu");
		this.press("gui.casinocraft.slot.pays");
		this.shot("slots_paytable");
		this.press("gui.casinocraft.slot.pays");

		// The whole way from the mouse over the network into the machine.
		this.press("item.casinocraft.casino_coin");
		this.press("item.casinocraft.casino_bill_100");
		this.check(-5, SlotMachineBlockEntity.class, "money was not inserted", (machine, player) -> machine.credit(player.getUUID()) == 601);
		this.press("gui.casinocraft.slot.spin");
		this.check(-5, SlotMachineBlockEntity.class, "the button did not start a spin",
			(machine, player) -> machine.isSpinning() && machine.credit(player.getUUID()) == 592);
		this.context.waitTicks(130);
		this.context.getInput().pressKey(InputConstants.KEY_SPACE);
		this.context.waitTicks(3);
		this.check(-5, SlotMachineBlockEntity.class, "the space bar did not start a spin", (machine, player) -> machine.isSpinning());
		this.context.waitTicks(130);
		this.press("gui.casinocraft.cash_out");
		this.check(-5, SlotMachineBlockEntity.class, "credit was not paid out", (machine, player) -> machine.credit(player.getUUID()) == 0);
		this.context.waitTicks(20);
		this.shot("slots_cashed_out");
		this.on(-5, SlotMachineBlockEntity.class, (machine, player) -> TestAccess.setCredit(machine, player.getUUID(), 500));
		this.on(-5, SlotMachineBlockEntity.class, (machine, player) -> TestAccess.spin(machine, player.getUUID(), new int[] {2, 10, 9, 13, 10}, 9, 2));
		this.context.waitTicks(4);
		this.shot("slots_lever");
		this.context.waitTicks(16);
		this.shot("slots_spinning");
		this.context.waitTicks(70);
		this.shot("slots_big_win");
		this.on(-5, SlotMachineBlockEntity.class, (machine, player) -> TestAccess.spin(machine, player.getUUID(), new int[] {8, 13, 6, 10, 7}, 9, 2));
		this.context.waitTicks(58);
		this.shot("slots_tension");
		this.context.waitTicks(110);
		this.shot("slots_jackpot");
		this.context.runOnClient(minecraft -> minecraft.player.closeContainer());
		this.context.waitTicks(12);
	}

	private void roulette() {
		this.look(-1.5, 0, -0.6, 180, 40);
		this.on(-3, RouletteBlockEntity.class, (table, player) -> {
			TestAccess.setCredit(table, player.getUUID(), 5000);
			table.use(player, table.toMachine(table.center()));
		});
		this.context.waitTicks(14);
		this.on(-3, RouletteBlockEntity.class, (table, player) -> {
			table.placeBet(player, 17, 25);
			table.placeBet(player, 8, 131);
			table.placeBet(player, RouletteBet.RED, 100);
			table.placeBet(player, RouletteBet.DOZEN_1 + 1, 30);
			table.placeBet(player, RouletteBet.COLUMN_1 + 2, 5);
		});
		this.context.waitTicks(4);
		// Straight onto the felt: first number 20, then the third dozen.
		this.click(WIDTH * 0.7, HEIGHT * 0.342);
		this.check(-3, RouletteBlockEntity.class, "the click on the felt placed no chip", (table, player) -> table.bets().get(player.getUUID())[20] == 1);
		this.context.getInput().setCursorPos(WIDTH * 0.64, HEIGHT * 0.48);
		this.context.waitTicks(3);
		this.shot("roulette_menu");
		// The camera frames the machine in any window, and clicks still have to hit the right number.
		this.context.getInput().resizeWindow(854, 480);
		this.context.waitTicks(3);
		this.context.runOnClient(minecraft -> minecraft.getToastManager().clear());
		this.context.takeScreenshot(TestScreenshotOptions.of("roulette_small_window").withSize(854, 480));
		this.context.getInput().resizeWindow(WIDTH, HEIGHT);
		this.context.getInput().setCursorPos(2, 2);
		this.context.waitTicks(3);
		this.on(-3, RouletteBlockEntity.class, (table, player) -> TestAccess.spin(table, 17));
		this.context.waitTicks(30);
		this.shot("roulette_track");
		this.context.waitTicks(88);
		this.shot("roulette_drop");
		this.context.waitTicks(70);
		this.shot("roulette_result");
		this.context.runOnClient(minecraft -> minecraft.player.closeContainer());
		this.context.waitTicks(12);
	}

	private void pusher() {
		this.look(4, 0, -0.6, 180, 10);
		this.on(3, CoinPusherBlockEntity.class, (machine, player) -> {
			TestAccess.setCredit(machine, player.getUUID(), 300);
			machine.use(player, machine.toMachine(machine.center()));
		});
		this.context.waitTicks(14);
		this.shot("pusher_menu");
		this.press("gui.casinocraft.pusher.drop");
		this.check(3, CoinPusherBlockEntity.class, "the button dropped no coin", (machine, player) -> machine.credit(player.getUUID()) == 299);
		this.click(WIDTH * 0.45, HEIGHT * 0.4);
		this.check(3, CoinPusherBlockEntity.class, "the click on the playfield dropped no coin", (machine, player) -> machine.credit(player.getUUID()) == 298);
		for (BodyKind prize : List.of(BodyKind.GOLD_TOKEN, BodyKind.EMERALD, BodyKind.DIAMOND, BodyKind.JACKPOT_TOKEN)) {
			this.on(3, CoinPusherBlockEntity.class, (machine, player) -> TestAccess.queuePrize(machine, prize));
		}
		for (int i = 0; i < 24; i++) {
			double aim = Math.sin(i) * 0.4;
			this.on(3, CoinPusherBlockEntity.class, (machine, player) -> machine.dropCoin(player, aim));
			this.context.waitTicks(5);
			if (i == 5) {
				this.shot("pusher_dropping");
			}
		}
		this.shot("pusher_playing");
		this.on(3, CoinPusherBlockEntity.class, (machine, player) -> {
			for (int i = 0; i < 14; i++) {
				TestAccess.collect(machine, BodyKind.COIN);
			}
			TestAccess.collect(machine, BodyKind.EMERALD);
			TestAccess.collect(machine, BodyKind.DIAMOND);
		});
		this.context.waitTicks(6);
		this.shot("pusher_tray");
		this.press("gui.casinocraft.pusher.collect");
		this.check(3, CoinPusherBlockEntity.class, "the tray was not emptied", (machine, player) -> machine.tray(player.getUUID()).isEmpty());
		this.context.runOnClient(minecraft -> minecraft.player.closeContainer());
		this.context.waitTicks(12);
	}
}
