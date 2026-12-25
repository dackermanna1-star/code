package com.casinocraft.gametest;

import com.casinocraft.block.entity.SlotMachineBlockEntity;
import com.casinocraft.block.entity.TestAccess;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.game.slot.Paylines;
import com.casinocraft.game.slot.ReelMotion;
import com.casinocraft.game.slot.SlotEvaluator;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.ledger.Jackpot;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.registry.ModBlocks;
import java.util.Arrays;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerPlayer;

public class SlotMachineGameTest {
	/** Five sevens on the centre line. */
	private static final int[] SEVENS = {2, 10, 9, 13, 10};
	/** Five crowns. */
	private static final int[] CROWNS = {8, 13, 6, 10, 7};

	private static Casino<SlotMachineBlockEntity> casino(GameTestHelper helper) {
		return new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
	}

	@GameTest(maxTicks = 300)
	public void leverStartsAFairlyPaidSpin(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		SlotMachineBlockEntity machine = casino.machine;
		ServerPlayer player = casino.player();
		TestAccess.setCredit(machine, player.getUUID(), 100);
		machine.handleAction(player, MachineAction.SLOT_SET_LINES, 5, 0);
		machine.handleAction(player, MachineAction.SLOT_SET_BET, 1, 0);
		long lineBet = CasinoConfig.get().slots.lineBets[1];
		helper.assertTrue(machine.spin(player), "the spin starts");
		casino.assertCredit(player, 100 - 5 * lineBet, "after the bet");
		helper.assertFalse(machine.spin(player), "a second spin has to wait");
		casino.assertCredit(player, 100 - 5 * lineBet, "after the refused spin");
		int[] stops = machine.stops().clone();
		// A progressive jackpot would come on top.
		long payout = SlotEvaluator.evaluate(stops, 5, lineBet).payout();
		helper.runAfterDelay(ReelMotion.duration(stops) + 2, () -> {
			helper.assertFalse(machine.isSpinning(), "the reels stand still");
			helper.assertTrue(Arrays.equals(stops, machine.stops()), "the reels show the drawn stops");
			casino.assertCredit(player, 100 - 5 * lineBet + machine.shownWin(), "after the spin");
			helper.assertTrue(machine.shownWin() >= payout, "the win is shown");
			helper.assertValueEqual(casino.record(player.getUUID()).wagered(), 5 * lineBet, "recorded bets");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest(maxTicks = 300)
	public void winsArePaidWhenTheReelsStop(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.setCredit(casino.machine, player.getUUID(), 10);
		TestAccess.spin(casino.machine, player.getUUID(), SEVENS, Paylines.COUNT, 2);
		long payout = SlotEvaluator.evaluate(SEVENS, Paylines.COUNT, 2).payout();
		helper.assertTrue(payout > 500, "five sevens are a big win");
		helper.runAfterDelay(20, () -> casino.assertCredit(player, 10, "while the reels turn"));
		helper.runAfterDelay(ReelMotion.duration(SEVENS) + 2, () -> {
			casino.assertCredit(player, 10 + payout, "after the win");
			helper.assertValueEqual(casino.record(player.getUUID()).biggestWin(), payout, "biggest win");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest(maxTicks = 300)
	public void crownsPayTheProgressiveJackpot(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		long fullBet = CasinoConfig.get().slots.jackpotFullBet;
		TestAccess.spin(casino.machine, player.getUUID(), CROWNS, 1, fullBet);
		helper.runAfterDelay(ReelMotion.duration(CROWNS) + 2, () -> {
			long credit = casino.machine.credit(player.getUUID());
			helper.assertTrue(credit >= CasinoConfig.get().slots.jackpotSeed, "jackpot was " + credit);
			helper.assertValueEqual(casino.record(player.getUUID()).jackpots(), 1, "recorded jackpots");
			helper.assertTrue(casino.machine.hitJackpot(), "the machine shows the jackpot");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest
	public void breakingASpinningMachinePaysTheWin(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.spin(casino.machine, player.getUUID(), SEVENS, 1, 1);
		casino.breakMachine();
		helper.assertValueEqual(casino.droppedMoney(), SlotEvaluator.evaluate(SEVENS, 1, 1).payout(), "money paid out");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void spinsNeedCredit(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		casino.machine.handleAction(player, MachineAction.SLOT_SET_LINES, 9, 0);
		TestAccess.setCredit(casino.machine, player.getUUID(), 8);
		helper.assertFalse(casino.machine.spin(player), "nine lines cost nine coins");
		casino.assertCredit(player, 8, "after the refused spin");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void manipulatedRequestsAreHarmless(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.setCredit(casino.machine, player.getUUID(), 1000);
		for (MachineAction action : MachineAction.values()) {
			if (action != MachineAction.SLOT_SPIN && action != MachineAction.CASH_OUT) {
				casino.machine.handleAction(player, action, Integer.MIN_VALUE, Integer.MAX_VALUE);
				casino.machine.handleAction(player, action, Integer.MAX_VALUE, Integer.MIN_VALUE);
				casino.machine.handleAction(player, action, 0, -5);
			}
		}
		casino.assertCredit(player, 1000, "after nonsense");
		helper.assertTrue(casino.machine.spin(player), "the machine still works");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void betsFeedTheJackpot(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		CasinoLedger ledger = new CasinoLedger();
		long before = ledger.jackpot(Jackpot.SLOTS);
		ledger.contribute(Jackpot.SLOTS, 10_000);
		long expected = (long) (before + 10_000 * CasinoConfig.get().slots.jackpotContribution);
		helper.assertValueEqual(ledger.jackpot(Jackpot.SLOTS), expected, "jackpot after bets");
		helper.assertValueEqual(ledger.claimJackpot(Jackpot.SLOTS, 1), expected, "claimed jackpot");
		helper.assertValueEqual(ledger.jackpot(Jackpot.SLOTS), before, "jackpot starts over");
		Casino.leave(player);
		helper.succeed();
	}
}
