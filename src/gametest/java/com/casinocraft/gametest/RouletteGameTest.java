package com.casinocraft.gametest;

import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity.Phase;
import com.casinocraft.block.entity.TestAccess;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.game.roulette.BallPath;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.registry.ModBlocks;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerPlayer;

public class RouletteGameTest {
	private static Casino<RouletteBlockEntity> casino(GameTestHelper helper) {
		return new Casino<>(helper, ModBlocks.ROULETTE_TABLE, RouletteBlockEntity.class);
	}

	private static void open(Casino<RouletteBlockEntity> casino, ServerPlayer player) {
		casino.machine.use(player, casino.machine.toMachine(casino.machine.center()));
	}

	@GameTest(maxTicks = 400)
	public void aWholeRoundPaysTheRightBets(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = casino(helper);
		RouletteBlockEntity table = casino.machine;
		ServerPlayer player = casino.player();
		TestAccess.setCredit(table, player.getUUID(), 1000);
		table.placeBet(player, 17, 10);
		table.placeBet(player, RouletteBet.BLACK, 50);
		table.placeBet(player, RouletteBet.EVEN, 40);
		table.placeBet(player, RouletteBet.DOZEN_1 + 1, 30);
		casino.assertCredit(player, 870, "after betting");
		TestAccess.spin(table, 17);
		helper.assertFalse(table.placeBet(player, 0, 5), "no more bets");
		casino.assertCredit(player, 870, "after a late bet");
		// 17 is black, odd and in the second dozen.
		long expected = 870 + 10 * 36 + 50 * 2 + 30 * 3;
		helper.runAfterDelay(BallPath.DURATION - 5, () -> casino.assertCredit(player, 870, "while the ball rolls"));
		helper.runAfterDelay(BallPath.DURATION + 3, () -> {
			helper.assertValueEqual(table.phase(), Phase.RESULT, "phase");
			casino.assertCredit(player, expected, "after the result");
			helper.assertValueEqual(table.history().getFirst(), 17, "latest number");
		});
		helper.runAfterDelay(BallPath.DURATION + 100, () -> {
			helper.assertValueEqual(table.phase(), Phase.BETTING, "phase");
			helper.assertTrue(table.bets().isEmpty(), "the table is cleared");
			casino.assertCredit(player, expected, "after the round");
			table.handleAction(player, MachineAction.ROULETTE_REBET, 0, 0);
			casino.assertCredit(player, expected - 130, "after repeating the bets");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest
	public void betsCanBeTakenBack(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.setCredit(casino.machine, player.getUUID(), 100);
		casino.machine.placeBet(player, 5, 20);
		casino.machine.placeBet(player, RouletteBet.RED, 30);
		casino.machine.handleAction(player, MachineAction.ROULETTE_REMOVE, 5, 0);
		casino.assertCredit(player, 70, "after removing one bet");
		casino.machine.handleAction(player, MachineAction.ROULETTE_CLEAR, 0, 0);
		casino.assertCredit(player, 100, "after clearing the table");
		helper.assertValueEqual(casino.record(player.getUUID()).wagered(), 0L, "recorded bets");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void tableLimitsAndInvalidBetsAreRefused(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		CasinoConfig.Roulette limits = CasinoConfig.get().roulette;
		TestAccess.setCredit(casino.machine, player.getUUID(), 50_000);
		helper.assertTrue(casino.machine.placeBet(player, 5, limits.maxBetPerSpot), "the highest bet is fine");
		helper.assertFalse(casino.machine.placeBet(player, 5, 1), "spot limit");
		long total = limits.maxBetPerSpot;
		for (int spot = 6; total + limits.maxBetPerSpot <= limits.maxTotalBet; spot++) {
			casino.machine.placeBet(player, spot, limits.maxBetPerSpot);
			total += limits.maxBetPerSpot;
		}
		helper.assertFalse(casino.machine.placeBet(player, 36, limits.maxBetPerSpot), "table limit");
		helper.assertFalse(casino.machine.placeBet(player, -1, 5), "spot below the table");
		helper.assertFalse(casino.machine.placeBet(player, RouletteBet.COUNT, 5), "spot beyond the table");
		helper.assertFalse(casino.machine.placeBet(player, 0, -5), "negative bet");
		casino.machine.handleAction(player, MachineAction.ROULETTE_PLACE, 3, 99);
		casino.machine.handleAction(player, MachineAction.ROULETTE_REMOVE, -7, 0);
		casino.assertCredit(player, 50_000 - total, "after all bets");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest(maxTicks = 100)
	public void theWheelWaitsForEverybody(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = casino(helper);
		RouletteBlockEntity table = casino.machine;
		ServerPlayer first = casino.player();
		ServerPlayer second = casino.player();
		for (ServerPlayer player : new ServerPlayer[] {first, second}) {
			TestAccess.setCredit(table, player.getUUID(), 100);
			open(casino, player);
			table.placeBet(player, RouletteBet.RED, 10);
		}
		table.requestSpin(first);
		helper.assertValueEqual(table.phase(), Phase.BETTING, "phase while the second player is still betting");
		helper.runAfterDelay(10, () -> {
			helper.assertTrue(table.countdownSeconds() > 0, "the countdown runs");
			table.requestSpin(second);
			helper.assertValueEqual(table.phase(), Phase.SPINNING, "phase once everybody is ready");
			Casino.leave(first, second);
			helper.succeed();
		});
	}

	@GameTest
	public void leavingTheTableReturnsUnplayedBets(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.setCredit(casino.machine, player.getUUID(), 100);
		open(casino, player);
		casino.machine.placeBet(player, 8, 25);
		player.closeContainer();
		casino.assertCredit(player, 100, "after leaving");
		helper.assertTrue(casino.machine.bets().isEmpty(), "no chips stay behind");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void breakingTheTableSettlesTheRound(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.setCredit(casino.machine, player.getUUID(), 20);
		casino.machine.placeBet(player, 0, 5);
		TestAccess.spin(casino.machine, 0);
		casino.breakMachine();
		helper.assertValueEqual(casino.droppedMoney(), 15L + 5 * 36, "money paid out");
		Casino.leave(player);
		helper.succeed();
	}
}
