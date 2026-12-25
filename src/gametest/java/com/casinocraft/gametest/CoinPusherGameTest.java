package com.casinocraft.gametest;

import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.block.entity.TestAccess;
import com.casinocraft.currency.Winnings;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.game.pusher.BodyKind;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.registry.ModBlocks;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Items;

public class CoinPusherGameTest {
	private static Casino<CoinPusherBlockEntity> casino(GameTestHelper helper) {
		return new Casino<>(helper, ModBlocks.COIN_PUSHER, CoinPusherBlockEntity.class);
	}

	/** Plays eighty coins through the real physics and collects whatever they push into the tray. */
	@GameTest(maxTicks = 900)
	public void droppedCoinsPushOthersIntoTheTray(GameTestHelper helper) {
		Casino<CoinPusherBlockEntity> casino = casino(helper);
		CoinPusherBlockEntity machine = casino.machine;
		ServerPlayer player = casino.player();
		TestAccess.setCredit(machine, player.getUUID(), 80);
		for (int i = 0; i < 80; i++) {
			double aim = Math.sin(i * 1.7) * 0.5;
			helper.runAfterDelay(2 + i * 8, () -> helper.assertTrue(machine.dropCoin(player, aim), "the coin drops"));
		}
		helper.runAfterDelay(850, () -> {
			casino.assertCredit(player, 0, "after eighty coins");
			long tray = machine.tray(player.getUUID()).coins();
			helper.assertTrue(tray >= 8 && tray < 80, "coins in the tray: " + tray);
			machine.handleAction(player, MachineAction.PUSHER_COLLECT, 1, 0);
			casino.assertCredit(player, tray, "after collecting");
			helper.assertValueEqual(machine.tray(player.getUUID()).coins(), 0L, "coins left in the tray");
			helper.assertValueEqual(casino.record(player.getUUID()).wagered(), 80L, "recorded bets");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest(maxTicks = 40)
	public void coinsNeedCreditAndTime(GameTestHelper helper) {
		Casino<CoinPusherBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		helper.assertFalse(casino.machine.dropCoin(player, 0), "no credit, no coin");
		TestAccess.setCredit(casino.machine, player.getUUID(), 5);
		helper.runAfterDelay(5, () -> {
			int before = casino.machine.bodyCount();
			helper.assertTrue(casino.machine.dropCoin(player, 99), "the first coin drops");
			helper.assertFalse(casino.machine.dropCoin(player, 0), "the chute has to be free again");
			casino.assertCredit(player, 4, "after one coin");
			helper.assertValueEqual(casino.machine.bodyCount(), before + 1, "coins on the playfield");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest(maxTicks = 40)
	public void prizesEndUpInTheTray(GameTestHelper helper) {
		Casino<CoinPusherBlockEntity> casino = casino(helper);
		CoinPusherBlockEntity machine = casino.machine;
		ServerPlayer player = casino.player();
		TestAccess.setCredit(machine, player.getUUID(), 1);
		helper.runAfterDelay(2, () -> {
			machine.dropCoin(player, 0);
			TestAccess.collect(machine, BodyKind.EMERALD);
			TestAccess.collect(machine, BodyKind.DIAMOND);
			TestAccess.collect(machine, BodyKind.GOLD_TOKEN);
			TestAccess.collect(machine, BodyKind.JACKPOT_TOKEN);
		});
		helper.runAfterDelay(5, () -> {
			Winnings tray = machine.tray(player.getUUID());
			helper.assertValueEqual(tray.emeralds(), 1, "emeralds");
			helper.assertValueEqual(tray.diamonds(), 1, "diamonds");
			helper.assertTrue(tray.coins() >= CasinoConfig.get().coinPusher.jackpotSeed + CasinoConfig.get().coinPusher.goldTokenValue, "coins: " + tray.coins());
			helper.assertValueEqual(casino.record(player.getUUID()).jackpots(), 1, "recorded jackpots");
			machine.handleAction(player, MachineAction.PUSHER_COLLECT, 0, 0);
			helper.assertValueEqual(casino.droppedMoney(), tray.coins(), "money paid out");
			helper.assertValueEqual(Casino.droppedCount(helper, Items.EMERALD), 1, "emeralds paid out");
			helper.assertValueEqual(Casino.droppedCount(helper, Items.DIAMOND), 1, "diamonds paid out");
			helper.assertTrue(machine.tray(player.getUUID()).isEmpty(), "the tray is empty");
			Casino.leave(player);
			helper.succeed();
		});
	}

	/** Prizes travel over the playfield like coins do. */
	@GameTest(maxTicks = 120)
	public void prizesFallOntoThePlayfield(GameTestHelper helper) {
		Casino<CoinPusherBlockEntity> casino = casino(helper);
		ServerPlayer player = casino.player();
		TestAccess.setCredit(casino.machine, player.getUUID(), 1);
		helper.runAfterDelay(2, () -> {
			casino.machine.dropCoin(player, 0);
			int before = casino.machine.bodyCount();
			TestAccess.queuePrize(casino.machine, BodyKind.DIAMOND);
			helper.runAfterDelay(80, () -> {
				helper.assertTrue(casino.machine.bodyCount() > before, "the prize dropped");
				Casino.leave(player);
				helper.succeed();
			});
		});
	}
}
