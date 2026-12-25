package com.casinocraft.gametest;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.Footprint;
import com.casinocraft.block.MachineBlock;
import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.SlotMachineBlockEntity;
import com.casinocraft.block.entity.TestAccess;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.config.ClientRules;
import com.casinocraft.currency.Denomination;
import com.casinocraft.currency.Money;
import com.casinocraft.currency.Winnings;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.network.JackpotPayload;
import com.casinocraft.network.MachineActionPayload;
import com.casinocraft.network.MenuDataPayload;
import com.casinocraft.network.NoticePayload;
import com.casinocraft.network.PusherSyncPayload;
import com.casinocraft.registry.ModBlocks;
import com.casinocraft.registry.ModItems;
import io.netty.buffer.ByteBufUtil;
import io.netty.buffer.Unpooled;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.NbtAccounter;
import net.minecraft.nbt.NbtIo;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.crafting.CraftingInput;
import net.minecraft.world.item.crafting.CraftingRecipe;
import net.minecraft.world.item.crafting.RecipeHolder;
import net.minecraft.world.item.crafting.RecipeType;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;

/** Behaviour that all machines share: placing, breaking, money and saving. */
public class MachineGameTest {
	private static final BlockPos CLICKED = new BlockPos(4, 0, 5);

	private static List<BlockPos> machineParts(GameTestHelper helper, MachineBlock block) {
		List<BlockPos> parts = new ArrayList<>();
		for (BlockPos pos : BlockPos.betweenClosed(0, 0, 0, 7, 7, 7)) {
			if (helper.getBlockState(pos).is(block)) {
				parts.add(pos.immutable());
			}
		}
		return parts;
	}

	private static void placeAndBreak(GameTestHelper helper, MachineBlock block) {
		Casino.floor(helper);
		ServerPlayer player = Casino.join(helper);
		player.setPos(helper.absoluteVec(CLICKED.getCenter()).add(0, 0.5, 2));
		// Looking away from the player's side of the room, so that the machine faces them.
		player.setYRot(Direction.NORTH.toYRot());
		helper.placeAt(player, new ItemStack(block), CLICKED, Direction.UP);

		List<BlockPos> parts = machineParts(helper, block);
		helper.assertValueEqual(parts.size(), block.footprint().parts(), "placed parts");
		BlockState state = helper.getBlockState(parts.getFirst());
		helper.assertValueEqual(state.getValue(MachineBlock.FACING), Direction.SOUTH, "direction");
		for (BlockPos part : parts) {
			helper.assertTrue(MachineBlock.machineAt(helper.getLevel(), helper.absolutePos(part)) != null, "every part leads to the machine");
		}

		// Break a part that is not the main one.
		BlockPos other = parts.stream().filter(pos -> helper.getBlockState(pos).getValue(block.partProperty()) != 0).reduce((first, second) -> second).orElseThrow();
		helper.getLevel().destroyBlock(helper.absolutePos(other), true);
		helper.assertValueEqual(machineParts(helper, block).size(), 0, "remaining parts");
		helper.assertValueEqual(Casino.droppedCount(helper, block.asItem()), 1, "dropped machines");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void slotMachineIsPlacedAndBrokenAsAWhole(GameTestHelper helper) {
		placeAndBreak(helper, ModBlocks.SLOT_MACHINE);
	}

	@GameTest
	public void rouletteTableIsPlacedAndBrokenAsAWhole(GameTestHelper helper) {
		placeAndBreak(helper, ModBlocks.ROULETTE_TABLE);
	}

	@GameTest
	public void coinPusherIsPlacedAndBrokenAsAWhole(GameTestHelper helper) {
		placeAndBreak(helper, ModBlocks.COIN_PUSHER);
	}

	@GameTest
	public void machinesNeedEnoughSpace(GameTestHelper helper) {
		Casino.floor(helper);
		ServerPlayer player = Casino.join(helper);
		player.setPos(helper.absoluteVec(CLICKED.getCenter()).add(0, 0.5, 2));
		player.setYRot(Direction.NORTH.toYRot());
		helper.setBlock(CLICKED.above(2), Blocks.STONE);
		helper.placeAt(player, new ItemStack(ModBlocks.SLOT_MACHINE), CLICKED, Direction.UP);
		helper.assertValueEqual(machineParts(helper, ModBlocks.SLOT_MACHINE).size(), 0, "parts in a blocked spot");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void creativePlayersGetNoDrop(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = new Casino<>(helper, ModBlocks.ROULETTE_TABLE, RouletteBlockEntity.class);
		ServerPlayer player = casino.player();
		BlockPos part = machineParts(helper, ModBlocks.ROULETTE_TABLE).getLast();
		player.gameMode.destroyBlock(helper.absolutePos(part));
		helper.assertValueEqual(machineParts(helper, ModBlocks.ROULETTE_TABLE).size(), 0, "remaining parts");
		helper.assertEntityNotPresent(EntityType.ITEM);
		Casino.leave(player);
		helper.succeed();
	}

	/** Money only ever changes its place: inventory, credit, or items flying out of the machine. */
	@GameTest
	public void insertingAndCashingOutConservesMoney(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
		ServerPlayer player = casino.player();
		player.getInventory().add(new ItemStack(ModItems.CASINO_COIN, 64));
		player.getInventory().add(new ItemStack(ModItems.CASINO_BILL_20, 3));
		player.getInventory().add(new ItemStack(ModItems.CASINO_BILL_100, 2));
		long total = Casino.moneyOf(player);
		helper.assertValueEqual(total, 324L, "money at the start");

		casino.machine.handleAction(player, MachineAction.INSERT, Denomination.COIN.ordinal(), 40);
		casino.assertCredit(player, 40, "after inserting coins");
		// More than there is.
		casino.machine.handleAction(player, MachineAction.INSERT, Denomination.of(new ItemStack(ModItems.CASINO_BILL_100)).ordinal(), 64);
		casino.assertCredit(player, 240, "after inserting bills");
		helper.assertValueEqual(Casino.moneyOf(player), total - 240, "money left in the inventory");

		casino.machine.handleAction(player, MachineAction.CASH_OUT, 0, 0);
		casino.assertCredit(player, 0, "after cashing out");
		helper.assertValueEqual(casino.droppedMoney(), 240L, "money paid out");
		Casino.leave(player);
		helper.succeed();
	}

	/** A click with money in hand, as sent by a real client. */
	@GameTest
	public void moneyInHandGoesIntoTheMachine(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
		ServerPlayer player = casino.player();
		ItemStack bills = new ItemStack(ModItems.CASINO_BILL_5, 10);
		Footprint.Point front = casino.machine.toMachine(casino.machine.center());
		casino.machine.useMoney(player, bills, 1, front);
		casino.assertCredit(player, 5, "after one bill");
		casino.machine.useMoney(player, bills, bills.getCount(), front);
		casino.assertCredit(player, 50, "after the whole stack");
		helper.assertTrue(bills.isEmpty(), "hand is empty");
		ItemStack dirt = new ItemStack(Items.DIRT, 3);
		casino.machine.useMoney(player, dirt, 3, front);
		helper.assertValueEqual(dirt.getCount(), 3, "dirt left");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void creditLimitIsRespected(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
		ServerPlayer player = casino.player();
		long limit = CasinoConfig.get().general.maxCredit;
		TestAccess.setCredit(casino.machine, player.getUUID(), limit - 150);
		player.getInventory().add(new ItemStack(ModItems.CASINO_BILL_100, 5));
		casino.machine.handleAction(player, MachineAction.INSERT, Denomination.of(new ItemStack(ModItems.CASINO_BILL_100)).ordinal(), 5);
		casino.assertCredit(player, limit - 50, "at the limit");
		helper.assertValueEqual(Casino.moneyOf(player), 400L, "money that did not fit");
		Casino.leave(player);
		helper.succeed();
	}

	@GameTest
	public void onlyOnePlayerUsesAMachineAtATime(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
		ServerPlayer first = casino.player();
		ServerPlayer second = casino.player();
		Footprint.Point front = casino.machine.toMachine(casino.machine.center());
		casino.machine.use(first, front);
		casino.machine.useMoney(second, new ItemStack(ModItems.CASINO_COIN, 5), 5, front);
		casino.assertCredit(second, 0, "of a player who has to wait");
		casino.machine.use(second, front);
		helper.assertTrue(second.containerMenu == second.inventoryMenu, "the machine stays closed for the second player");
		first.closeContainer();
		casino.machine.useMoney(second, new ItemStack(ModItems.CASINO_COIN, 5), 5, front);
		casino.assertCredit(second, 5, "once the machine is free");
		Casino.leave(first, second);
		helper.succeed();
	}

	@GameTest
	public void breakingAMachineReturnsAllCredit(GameTestHelper helper) {
		Casino<CoinPusherBlockEntity> casino = new Casino<>(helper, ModBlocks.COIN_PUSHER, CoinPusherBlockEntity.class);
		ServerPlayer present = casino.player();
		UUID offline = UUID.randomUUID();
		TestAccess.setCredit(casino.machine, present.getUUID(), 137);
		TestAccess.setCredit(casino.machine, offline, 4321);
		casino.breakMachine();
		helper.assertValueEqual(casino.droppedMoney(), 137L, "money for the player who is present");
		helper.assertValueEqual(casino.record(offline).pending(), Winnings.ofCoins(4321), "money kept for the player who is offline");
		Casino.leave(present);
		helper.succeed();
	}

	@GameTest
	public void pendingMoneyIsHandedOver(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
		ServerPlayer player = casino.player();
		CasinoLedger.get(helper.getLevel().getServer()).refund(helper.getLevel().getServer(), player.getUUID(), new Winnings(55, 2, 1));
		helper.assertTrue(casino.record(player.getUUID()).pending().isEmpty(), "nothing is left pending");
		helper.assertValueEqual(casino.droppedMoney(), 55L, "money");
		helper.assertValueEqual(Casino.droppedCount(helper, Items.EMERALD), 2, "emeralds");
		helper.assertValueEqual(Casino.droppedCount(helper, Items.DIAMOND), 1, "diamonds");
		Casino.leave(player);
		helper.succeed();
	}

	/** Saves the machine to bytes, as the world does, and creates a new one from them. */
	private static <T extends MachineBlockEntity> T reload(GameTestHelper helper, T machine, Class<T> type) {
		CompoundTag saved = machine.saveWithFullMetadata(helper.getLevel().registryAccess());
		CompoundTag read;
		try {
			ByteArrayOutputStream file = new ByteArrayOutputStream();
			NbtIo.writeCompressed(saved, file);
			read = NbtIo.readCompressed(new ByteArrayInputStream(file.toByteArray()), NbtAccounter.unlimitedHeap());
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		BlockEntity loaded = BlockEntity.loadStatic(machine.getBlockPos(), machine.getBlockState(), read, helper.getLevel().registryAccess());
		helper.assertValueEqual(loaded.saveWithFullMetadata(helper.getLevel().registryAccess()), saved, "saved data after loading");
		return type.cast(loaded);
	}

	/** Loads what was saved in the middle of a game and compares it. */
	@GameTest(maxTicks = 60)
	public void machinesSurviveARestart(GameTestHelper helper) {
		Casino<CoinPusherBlockEntity> casino = new Casino<>(helper, ModBlocks.COIN_PUSHER, CoinPusherBlockEntity.class);
		ServerPlayer player = casino.player();
		UUID id = player.getUUID();
		TestAccess.setCredit(casino.machine, id, 77);
		helper.runAfterDelay(2, () -> casino.machine.dropCoin(player, 0.3));
		helper.runAfterDelay(20, () -> {
			CoinPusherBlockEntity pusher = reload(helper, casino.machine, CoinPusherBlockEntity.class);
			helper.assertValueEqual(pusher.credit(id), 76L, "credit in the coin pusher");
			helper.assertTrue(pusher.bodyCount() > 50, "the playfield is still full");
			helper.assertValueEqual(pusher.bodyCount(), casino.machine.bodyCount(), "coins on the playfield");
			Casino.leave(player);
			helper.succeed();
		});
	}

	@GameTest(maxTicks = 60)
	public void runningGamesSurviveARestart(GameTestHelper helper) {
		Casino<RouletteBlockEntity> casino = new Casino<>(helper, ModBlocks.ROULETTE_TABLE, RouletteBlockEntity.class);
		ServerPlayer player = casino.player();
		UUID id = player.getUUID();
		TestAccess.setCredit(casino.machine, id, 100);
		casino.machine.placeBet(player, 17, 10);
		casino.machine.placeBet(player, RouletteBet.RED, 5);
		TestAccess.spin(casino.machine, 17);
		helper.runAfterDelay(30, () -> {
			RouletteBlockEntity table = reload(helper, casino.machine, RouletteBlockEntity.class);
			helper.assertValueEqual(table.phase(), RouletteBlockEntity.Phase.SPINNING, "phase");
			helper.assertValueEqual(table.number(), 17, "drawn number");
			helper.assertValueEqual(table.bets().get(id)[17], 10L, "bet on 17");
			helper.assertValueEqual(table.credit(id), 85L, "credit at the table");
			Casino.leave(player);
			helper.succeed();
		});
	}

	/** Clients see what the machine shows, never the balances of everybody who played there. */
	@GameTest
	public void balancesAreNotSentToOtherPlayers(GameTestHelper helper) {
		Casino<SlotMachineBlockEntity> casino = new Casino<>(helper, ModBlocks.SLOT_MACHINE, SlotMachineBlockEntity.class);
		TestAccess.setCredit(casino.machine, UUID.randomUUID(), 5000);
		helper.assertFalse(casino.machine.getUpdateTag(helper.getLevel().registryAccess()).contains("accounts"), "accounts are private");
		helper.succeed();
	}

	private static <T> void checkPacket(GameTestHelper helper, StreamCodec<? super RegistryFriendlyByteBuf, T> codec, T packet) {
		RegistryFriendlyByteBuf sent = new RegistryFriendlyByteBuf(Unpooled.buffer(), helper.getLevel().registryAccess());
		codec.encode(sent, packet);
		RegistryFriendlyByteBuf received = new RegistryFriendlyByteBuf(sent.copy(), helper.getLevel().registryAccess());
		T decoded = codec.decode(received);
		String name = packet.getClass().getSimpleName();
		helper.assertValueEqual(received.readableBytes(), 0, "unread bytes of " + name);
		RegistryFriendlyByteBuf again = new RegistryFriendlyByteBuf(Unpooled.buffer(), helper.getLevel().registryAccess());
		codec.encode(again, decoded);
		helper.assertTrue(ByteBufUtil.equals(sent, again), name + " changes on its way");
	}

	/** Single-player worlds hand packets over without encoding them, so mistakes would only show on a server. */
	@GameTest
	public void packetsSurviveTheNetwork(GameTestHelper helper) {
		checkPacket(helper, MachineActionPayload.CODEC, new MachineActionPayload(3, MachineAction.PUSHER_DROP.ordinal(), -412, 7));
		checkPacket(helper, MenuDataPayload.CODEC, new MenuDataPayload(3, new long[] {1, -2, Long.MAX_VALUE}));
		checkPacket(helper, JackpotPayload.CODEC, new JackpotPayload(123_456, 50));
		checkPacket(helper, NoticePayload.CODEC, new NoticePayload(Component.translatable("message.casinocraft.inserted", Money.text(5), Money.text(10))));
		checkPacket(helper, PusherSyncPayload.CODEC, new PusherSyncPayload(new BlockPos(-30_000, 64, 12), true, -1, new byte[4000]));
		checkPacket(helper, ClientRules.CODEC, ClientRules.current());
		helper.succeed();
	}

	/** Money recipes must neither create nor destroy value, and all machines have to be craftable. */
	@GameTest
	public void recipesKeepTheValueOfMoney(GameTestHelper helper) {
		int exchanges = 0;
		List<String> results = new ArrayList<>();
		for (RecipeHolder<?> holder : helper.getLevel().getServer().getRecipeManager().getRecipes()) {
			if (!holder.id().identifier().getNamespace().equals(CasinoCraft.MOD_ID) || holder.value().getType() != RecipeType.CRAFTING) {
				continue;
			}
			CraftingRecipe recipe = (CraftingRecipe) holder.value();
			List<ItemStack> ingredients = recipe.placementInfo().ingredients().stream()
				.map(ingredient -> new ItemStack(ingredient.items().findFirst().orElseThrow())).toList();
			ItemStack result = recipe.assemble(CraftingInput.of(ingredients.size(), 1, ingredients), helper.getLevel().registryAccess());
			results.add(holder.id().identifier().getPath());
			if (Denomination.of(result) != null && ingredients.stream().allMatch(stack -> Denomination.of(stack) != null)) {
				helper.assertValueEqual(Denomination.valueOf(List.of(result)), Denomination.valueOf(ingredients), "value of " + holder.id().identifier());
				exchanges++;
			}
		}
		helper.assertValueEqual(exchanges, 6, "exchange recipes");
		helper.assertTrue(results.containsAll(List.of("slot_machine", "roulette_table", "coin_pusher")), "machine recipes: " + results);
		helper.succeed();
	}
}
