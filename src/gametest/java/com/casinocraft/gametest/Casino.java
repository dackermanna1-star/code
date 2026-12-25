package com.casinocraft.gametest;

import com.casinocraft.block.MachineBlock;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.currency.Denomination;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.ledger.PlayerRecord;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/** One machine on a small floor and the things that every game test does with it. */
final class Casino<T extends MachineBlockEntity> {
	/** Left front corner of the machine; large enough for the roulette table to extend to the right and to the back. */
	static final BlockPos MAIN = new BlockPos(2, 1, 5);

	final GameTestHelper helper;
	final MachineBlock block;
	final T machine;

	Casino(GameTestHelper helper, MachineBlock block, Class<T> type) {
		this.helper = helper;
		this.block = block;
		floor(helper);
		BlockState state = block.defaultBlockState().setValue(MachineBlock.FACING, Direction.SOUTH);
		BlockPos main = helper.absolutePos(MAIN);
		helper.getLevel().setBlock(main, state, Block.UPDATE_ALL);
		block.setPlacedBy(helper.getLevel(), main, state, null, ItemStack.EMPTY);
		this.machine = helper.getBlockEntity(MAIN, type);
	}

	static void floor(GameTestHelper helper) {
		for (BlockPos pos : BlockPos.betweenClosed(0, 0, 0, 7, 0, 7)) {
			helper.setBlock(pos, Blocks.SMOOTH_STONE);
		}
	}

	/** Every player has an id of their own. They are in creative mode, but machines treat them like anybody else. */
	ServerPlayer player() {
		ServerPlayer player = join(this.helper);
		player.teleportTo(this.machine.center().x, this.machine.center().y, this.machine.center().z + 2);
		return player;
	}

	static ServerPlayer join(GameTestHelper helper) {
		ServerPlayer player = helper.makeMockServerPlayerInLevel();
		player.getInventory().clearContent();
		return player;
	}

	static void leave(ServerPlayer... players) {
		for (ServerPlayer player : players) {
			player.level().getServer().getPlayerList().remove(player);
		}
	}

	PlayerRecord record(UUID player) {
		return CasinoLedger.get(this.helper.getLevel().getServer()).record(player);
	}

	void assertCredit(ServerPlayer player, long expected, String when) {
		this.helper.assertValueEqual(this.machine.credit(player.getUUID()), expected, "credit " + when);
	}

	void breakMachine() {
		this.helper.getLevel().destroyBlock(this.helper.absolutePos(MAIN), true);
	}

	static List<ItemStack> droppedItems(GameTestHelper helper) {
		return helper.getEntities(EntityType.ITEM).stream().map(ItemEntity::getItem).toList();
	}

	static int droppedCount(GameTestHelper helper, Item item) {
		return droppedItems(helper).stream().filter(stack -> stack.is(item)).mapToInt(ItemStack::getCount).sum();
	}

	/** Value of all coins and bills lying around. */
	long droppedMoney() {
		return Denomination.valueOf(droppedItems(this.helper).stream().filter(stack -> Denomination.of(stack) != null).toList());
	}

	static long moneyOf(ServerPlayer player) {
		long money = 0;
		for (Denomination denomination : Denomination.values()) {
			money += (long) denomination.count(player.getInventory()) * denomination.value();
		}
		return money;
	}
}
