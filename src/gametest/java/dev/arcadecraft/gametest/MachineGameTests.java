package dev.arcadecraft.gametest;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.block.MachineBlock;
import dev.arcadecraft.block.entity.CabinetBlockEntity;
import dev.arcadecraft.block.entity.ClawMachineBlockEntity;
import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.block.entity.MachineBlockEntity;
import dev.arcadecraft.block.entity.RedemptionBlockEntity;
import dev.arcadecraft.block.entity.WhackBlockEntity;
import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.config.PrizeOffer;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.machine.GameSession;
import dev.arcadecraft.menu.OperatorMenu;
import dev.arcadecraft.menu.RedemptionMenu;
import dev.arcadecraft.registry.ModBlocks;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.sim.ClawSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import dev.arcadecraft.sim.SimInput;
import dev.arcadecraft.sim.WhackSim;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.IntSupplier;
import java.util.stream.IntStream;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.crafting.CraftingInput;
import net.minecraft.world.item.crafting.RecipeType;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.entity.BlockEntity;

public class MachineGameTests {
	private static final BlockPos GROUND = new BlockPos(3, 0, 2);
	private static final BlockPos FRONT = new BlockPos(3, 1, 6);

	private record Setup<T extends MachineBlockEntity>(TestPlayer player, T machine) implements AutoCloseable {
		@Override
		public void close() {
			player.close();
		}
	}

	private static <T extends MachineBlockEntity> Setup<T> setup(GameTestHelper helper, Block block, Class<T> type) {
		for (BlockPos pos : BlockPos.betweenClosed(0, 0, 0, 7, 0, 7)) {
			helper.setBlock(pos, Blocks.STONE);
		}
		TestPlayer player = TestPlayer.join(helper.getLevel(), "Owner", helper.absolutePos(FRONT));
		helper.assertTrue(player.place(block, helper.absolutePos(GROUND)).consumesAction(), "machine could not be placed");
		return new Setup<>(player, findMachine(helper, type));
	}

	private static <T extends MachineBlockEntity> T findMachine(GameTestHelper helper, Class<T> type) {
		for (BlockPos pos : BlockPos.betweenClosed(0, 1, 0, 7, 4, 7)) {
			if (type.isInstance(helper.getLevel().getBlockEntity(helper.absolutePos(pos)))) {
				return type.cast(helper.getLevel().getBlockEntity(helper.absolutePos(pos)));
			}
		}
		throw helper.assertionException("no controller block found");
	}

	private static int partsOf(GameTestHelper helper, Block block) {
		int parts = 0;
		for (BlockPos pos : BlockPos.betweenClosed(0, 1, 0, 7, 4, 7)) {
			parts += helper.getBlockState(pos).is(block) ? 1 : 0;
		}
		return parts;
	}

	private static int dropped(GameTestHelper helper, Item item) {
		return helper.getEntities(EntityType.ITEM).stream().map(ItemEntity::getItem).filter(stack -> stack.is(item)).mapToInt(ItemStack::getCount).sum();
	}

	/** Feeds input at real-time speed, just like a client would, until the game ends. */
	private static void play(GameTestHelper helper, GameMachineBlockEntity machine, TestPlayer player, IntSupplier input, Runnable finished) {
		GameSession session = machine.session();
		helper.assertTrue(session != null, "the game did not start");
		helper.onEachTick(new Runnable() {
			private boolean done;

			@Override
			public void run() {
				if (done) {
					return;
				}
				for (int i = 0; i < 30 && machine.session() == session && session.accepts(session.history().size(), 1); i++) {
					machine.receiveInput(player, session.id(), session.history().size(), IntArrayList.of(input.getAsInt()));
				}
				if (machine.session() != session) {
					done = true;
					finished.run();
				}
			}
		});
	}

	@GameTest
	public void everyMachineIsPlacedWholeAndDropsOnce(GameTestHelper helper) {
		for (Block block : ModBlocks.MACHINES) {
			int size = ((MachineBlock) block).layout().size();
			for (int part = 0; part < size; part++) {
				try (Setup<MachineBlockEntity> setup = setup(helper, block, MachineBlockEntity.class)) {
					helper.assertValueEqual(size, partsOf(helper, block), "parts of " + block);
					BlockPos broken = setup.machine.layout().partPos(setup.machine.getBlockPos(), setup.machine.facing(), part);
					helper.getLevel().destroyBlock(broken, true, setup.player);
					helper.assertValueEqual(0, partsOf(helper, block), "leftover parts of " + block + " after breaking part " + part);
					helper.assertValueEqual(1, dropped(helper, block.asItem()), "drops of " + block + " after breaking part " + part);
				}
				helper.getEntities(EntityType.ITEM).forEach(ItemEntity::discard);
			}
		}
		helper.succeed();
	}

	@GameTest
	public void blockedSpaceRefusesPlacement(GameTestHelper helper) {
		helper.setBlock(GROUND, Blocks.STONE);
		helper.setBlock(GROUND.above(2), Blocks.GLASS);
		try (TestPlayer player = TestPlayer.join(helper.getLevel(), "Builder", helper.absolutePos(FRONT))) {
			helper.assertFalse(player.place(ModBlocks.CLAW_MACHINE, helper.absolutePos(GROUND)).consumesAction(), "placed into an occupied block");
		}
		helper.assertValueEqual(0, partsOf(helper, ModBlocks.CLAW_MACHINE), "parts");
		helper.succeed();
	}

	@GameTest
	public void onlyTheSeatedPlayerControlsTheGame(GameTestHelper helper) {
		try (Setup<CabinetBlockEntity> setup = setup(helper, ModBlocks.ARCADE_CABINET, CabinetBlockEntity.class);
				TestPlayer rival = TestPlayer.join(helper.getLevel(), "Rival", helper.absolutePos(FRONT.east()))) {
			CabinetBlockEntity cabinet = setup.machine;
			cabinet.startGame(setup.player, 0);
			helper.assertTrue(cabinet.session() == null, "started without using the machine first");
			setup.player.use(cabinet.getBlockPos(), false);
			cabinet.startGame(setup.player, 999);
			helper.assertTrue(cabinet.session() == null, "accepted an unknown game");
			cabinet.startGame(setup.player, 0);
			GameSession session = cabinet.session();
			helper.assertTrue(session != null, "game did not start");

			rival.use(cabinet.getBlockPos(), false);
			cabinet.startGame(rival, 0);
			cabinet.receiveInput(rival, session.id(), 0, IntArrayList.of(SimInput.A));
			cabinet.leave(rival);
			helper.assertTrue(cabinet.session() == session && session.history().isEmpty(), "a bystander influenced the game");

			cabinet.receiveInput(setup.player, session.id(), 0, IntArrayList.of(0, 0, 0));
			helper.assertValueEqual(3, session.sim().frame(), "simulated frames");
			cabinet.receiveInput(setup.player, session.id() + 1, 3, IntArrayList.of(0));
			helper.assertValueEqual(3, session.sim().frame(), "frames after input for another session");
			setup.player.use(cabinet.getBlockPos(), true);
			helper.assertFalse(setup.player.containerMenu instanceof OperatorMenu, "operator panel opened during a game");
			cabinet.leave(setup.player);
			helper.assertTrue(cabinet.session() == null, "leaving did not end the game");
		}
		helper.succeed();
	}

	@GameTest
	public void inputFasterThanRealTimeEndsTheGame(GameTestHelper helper) {
		try (Setup<CabinetBlockEntity> setup = setup(helper, ModBlocks.ARCADE_CABINET, CabinetBlockEntity.class)) {
			setup.player.use(setup.machine.getBlockPos(), false);
			setup.machine.startGame(setup.player, 0);
			IntArrayList frames = new IntArrayList(new int[240]);
			int id = setup.machine.session().id();
			setup.machine.receiveInput(setup.player, id, 0, frames);
			setup.machine.receiveInput(setup.player, id, 240, frames);
			helper.assertTrue(setup.machine.session() == null, "accepted eight seconds of input at once");
		}
		helper.succeed();
	}

	@GameTest
	public void tokensAreChargedAndCollected(GameTestHelper helper) {
		try (Setup<WhackBlockEntity> setup = setup(helper, ModBlocks.WHACK_A_MOLE, WhackBlockEntity.class)) {
			TestPlayer player = setup.player;
			WhackBlockEntity machine = setup.machine;
			player.use(machine.getBlockPos(), true);
			helper.assertTrue(player.containerMenu instanceof OperatorMenu, "owner could not open the operator panel");
			player.containerMenu.clickMenuButton(player, OperatorMenu.BUTTON_PRICE_UP);
			player.containerMenu.clickMenuButton(player, OperatorMenu.BUTTON_PRICE_UP);
			player.containerMenu.clickMenuButton(player, OperatorMenu.BUTTON_DIFFICULTY_UP);
			helper.assertValueEqual(2, machine.price(), "price");
			helper.assertValueEqual(Difficulty.HARD, machine.difficulty(), "difficulty");
			player.closeContainer();
			helper.assertTrue(machine.service() == null, "machine still in service");

			player.use(machine.getBlockPos(), false);
			player.getInventory().add(new ItemStack(ModItems.ARCADE_TOKEN));
			machine.startGame(player, 0);
			helper.assertTrue(machine.session() == null, "started without enough tokens");
			helper.assertValueEqual(1, player.count(ModItems.ARCADE_TOKEN), "tokens after a refused game");
			player.getInventory().add(new ItemStack(ModItems.ARCADE_TOKEN, 4));
			machine.startGame(player, 0);
			helper.assertTrue(machine.session() != null, "paid game did not start");
			helper.assertValueEqual(3, player.count(ModItems.ARCADE_TOKEN), "tokens left");
			helper.assertValueEqual(2, machine.coins(), "coin box");
			machine.leave(player);

			// Tokens (and tickets) in hand must not keep the owner from the panel.
			helper.assertTrue(player.getMainHandItem().is(ModItems.ARCADE_TOKEN), "expected to hold the tokens");
			player.use(machine.getBlockPos(), true);
			helper.assertTrue(player.containerMenu instanceof OperatorMenu, "operator panel did not open again");
			player.containerMenu.clickMenuButton(player, OperatorMenu.BUTTON_COLLECT);
			helper.assertValueEqual(5, player.count(ModItems.ARCADE_TOKEN), "tokens after emptying the coin box");
			helper.assertValueEqual(0, machine.coins(), "coin box after collecting");
		}
		helper.succeed();
	}

	@GameTest
	public void strangersCannotOperateTheMachine(GameTestHelper helper) {
		try (Setup<ClawMachineBlockEntity> setup = setup(helper, ModBlocks.CLAW_MACHINE, ClawMachineBlockEntity.class);
				TestPlayer stranger = TestPlayer.join(helper.getLevel(), "Stranger", helper.absolutePos(FRONT.east()))) {
			stranger.use(setup.machine.getBlockPos(), true);
			helper.assertFalse(stranger.containerMenu instanceof OperatorMenu, "a stranger opened the operator panel");
		}
		helper.succeed();
	}

	/** Plays a whole claw turn at real speed: steer, drop, grab, carry and receive the prize. */
	@GameTest(maxTicks = 2_000_000)
	public void clawDeliversAPhysicalPrize(GameTestHelper helper) {
		Setup<ClawMachineBlockEntity> setup = setup(helper, ModBlocks.CLAW_MACHINE, ClawMachineBlockEntity.class);
		ClawMachineBlockEntity machine = setup.machine;
		int stocked = machine.pit().prizes().size();
		helper.assertValueEqual(PrizePit.CAPACITY, stocked, "initial prizes");
		machine.setDifficulty(Difficulty.EASY);
		clawTurn(helper, setup, stocked, 0);
	}

	private static void clawTurn(GameTestHelper helper, Setup<ClawMachineBlockEntity> setup, int stocked, int losses) {
		ClawMachineBlockEntity machine = setup.machine;
		setup.player.use(machine.getBlockPos(), false);
		machine.startGame(setup.player, 0);
		PrizePit.Prize target = machine.pit().prizes().stream().filter(prize -> Math.abs(prize.x() - 8) < 4.4F && Math.abs(prize.z() - 8) < 4.4F)
				.max((a, b) -> Float.compare(a.y(), b.y())).orElseThrow();
		int[] still = {0};
		play(helper, machine, setup.player, () -> {
			ClawSim sim = (ClawSim) machine.session().sim();
			if (sim.phase() != ClawSim.Phase.AIM) {
				return 0;
			}
			float dx = target.x() - sim.gantryX();
			float dz = target.z() - sim.gantryZ();
			int input = (dx > 0.3F ? SimInput.RIGHT : dx < -0.3F ? SimInput.LEFT : 0) | (dz > 0.3F ? SimInput.DOWN : dz < -0.3F ? SimInput.UP : 0);
			return input == 0 && ++still[0] > 60 ? SimInput.A : input;
		}, () -> {
			if (machine.wins() == 0) {
				helper.assertTrue(losses < 6, "no prize although the house rules guarantee one after six losses");
				clawTurn(helper, setup, stocked, losses + 1);
				return;
			}
			helper.assertValueEqual(stocked - machine.wins(), machine.pit().prizes().size(), "prizes left behind the glass");
			long filled = IntStream.range(0, machine.getContainerSize()).filter(slot -> !machine.getItem(slot).isEmpty()).count();
			helper.assertValueEqual(stocked - machine.wins(), (int) filled, "stacks left in stock");
			int delivered = helper.getEntities(EntityType.ITEM).size() + (setup.player.getInventory().isEmpty() ? 0 : 1);
			helper.assertTrue(delivered >= 1, "the prize was not handed out");
			setup.close();
			helper.succeed();
		});
	}

	/** Plays for a score, cashes out and follows the reward: leaderboard, tickets, account, prize. */
	@GameTest(maxTicks = 2_000_000)
	public void scoresAndTicketsBecomePrizes(GameTestHelper helper) {
		Setup<WhackBlockEntity> setup = setup(helper, ModBlocks.WHACK_A_MOLE, WhackBlockEntity.class);
		TestPlayer player = setup.player;
		WhackBlockEntity machine = setup.machine;
		ArcadeSavedData data = ArcadeSavedData.get(helper.getLevel().getServer());
		String board = WhackBlockEntity.board(machine.difficulty());
		player.use(machine.getBlockPos(), false);
		machine.startGame(player, 0);
		boolean[] pressed = {false};
		play(helper, machine, player, () -> {
			WhackSim sim = (WhackSim) machine.session().sim();
			if (sim.score() > 400) {
				// Walking off counts as finishing with the points earned so far.
				machine.leave(player);
				return 0;
			}
			for (var mole : sim.moles()) {
				if (mole.type() != WhackSim.MoleType.CREEPER && !mole.bonked() && mole.height() > 0.6F) {
					pressed[0] = !pressed[0] && sim.frame() % 20 < 10;
					return SimInput.pack(pressed[0] ? SimInput.A : 0, (WhackSim.HOLE_X[mole.hole()] - 1) / 30,
							(WhackSim.HOLE_Z[mole.hole()] - 4.5F) / 11);
				}
			}
			pressed[0] = false;
			return 0;
		}, () -> {
			helper.assertTrue(data.board(board).stream().anyMatch(entry -> entry.player().equals(player.getUUID()) && entry.score() > 200), "score was not recorded");
			int payout = machine.payout();
			helper.assertTrue(payout > 0, "no tickets were paid");
			helper.startSequence().thenWaitUntil(() -> helper.assertValueEqual(payout, player.count(ModItems.ARCADE_TICKET), "printed tickets in the inventory"))
					.thenExecute(() -> redeem(helper, player, data, payout))
					.thenExecute(setup::close).thenSucceed();
		});
	}

	/** A new payout while a strip is still printing must not swallow the tickets already hanging out. */
	@GameTest(maxTicks = 200)
	public void overlappingPayoutsKeepEveryTicket(GameTestHelper helper) {
		Setup<WhackBlockEntity> setup = setup(helper, ModBlocks.WHACK_A_MOLE, WhackBlockEntity.class);
		TestPlayer rival = TestPlayer.join(helper.getLevel(), "Rival", helper.absolutePos(FRONT.east()));
		WhackBlockEntity machine = setup.machine;
		helper.startSequence()
				.thenExecute(() -> machine.payTickets(setup.player.getUUID(), 20))
				.thenExecuteAfter(10, () -> {
					helper.assertTrue(machine.printedTickets() > 0 && machine.payout() > 0, "strip is not printing");
					machine.payTickets(setup.player.getUUID(), 15);
				})
				.thenExecuteAfter(10, () -> machine.payTickets(rival.getUUID(), 5))
				.thenWaitUntil(() -> helper.assertValueEqual(5, rival.count(ModItems.ARCADE_TICKET), "tickets of the second player"))
				.thenExecute(() -> helper.assertValueEqual(35, setup.player.count(ModItems.ARCADE_TICKET), "tickets of the first player"))
				.thenExecute(rival::close).thenExecute(setup::close).thenSucceed();
	}

	private static void redeem(GameTestHelper helper, TestPlayer player, ArcadeSavedData data, int tickets) {
		BlockPos ground = helper.absolutePos(GROUND);
		helper.getLevel().destroyBlock(ground.above(), false);
		helper.assertTrue(player.place(ModBlocks.TICKET_REDEMPTION, ground).consumesAction(), "redemption machine could not be placed");
		RedemptionBlockEntity counter = findMachine(helper, RedemptionBlockEntity.class);
		int slot = player.getInventory().findSlotMatchingItem(new ItemStack(ModItems.ARCADE_TICKET));
		player.setItemInHand(InteractionHand.MAIN_HAND, player.getInventory().removeItemNoUpdate(slot));
		player.use(counter.getBlockPos(), false);
		int balance = data.balance(player.getUUID());
		helper.assertTrue(balance > 0 && balance <= tickets, "tickets were not credited");
		helper.assertTrue(player.getMainHandItem().isEmpty(), "tickets stayed in hand");

		player.use(counter.getBlockPos(), false);
		helper.assertTrue(player.containerMenu instanceof RedemptionMenu, "prize counter did not open");
		RedemptionMenu menu = (RedemptionMenu) player.containerMenu;
		data.setBalance(player.getUUID(), 12);
		int expensive = -1;
		int cheap = -1;
		for (int i = 0; i < menu.offers().size(); i++) {
			PrizeOffer offer = menu.offers().get(i);
			expensive = offer.cost() > 12 ? i : expensive;
			cheap = offer.cost() <= 12 ? i : cheap;
		}
		menu.redeem(player, expensive);
		menu.redeem(player, menu.offers().size());
		menu.redeem(player, -1);
		helper.assertValueEqual(12, data.balance(player.getUUID()), "balance after refused trades");
		PrizeOffer offer = menu.offers().get(cheap);
		menu.redeem(player, cheap);
		helper.assertValueEqual(12 - offer.cost(), data.balance(player.getUUID()), "balance after the trade");
		helper.assertTrue(dropped(helper, offer.prize().getItem()) + player.count(offer.prize().getItem()) >= offer.prize().getCount(), "prize was not dispensed");
		player.closeContainer();
	}

	@GameTest
	public void machineDataSurvivesSaving(GameTestHelper helper) {
		try (Setup<ClawMachineBlockEntity> setup = setup(helper, ModBlocks.CLAW_MACHINE, ClawMachineBlockEntity.class)) {
			ClawMachineBlockEntity machine = setup.machine;
			machine.setDifficulty(Difficulty.EXPERT);
			machine.setPrice(3);
			machine.setAutoRestock(false);
			machine.setItem(0, new ItemStack(Items.DIAMOND, 5));
			CompoundTag saved = machine.saveWithFullMetadata(helper.getLevel().registryAccess());
			ClawMachineBlockEntity loaded = (ClawMachineBlockEntity) BlockEntity.loadStatic(machine.getBlockPos(), machine.getBlockState(), saved, helper.getLevel().registryAccess());
			helper.assertValueEqual(Difficulty.EXPERT, loaded.difficulty(), "difficulty");
			helper.assertValueEqual(3, loaded.price(), "price");
			helper.assertFalse(loaded.autoRestock(), "auto-restock");
			helper.assertTrue(loaded.canOperate(setup.player), "owner was forgotten");
			helper.assertValueEqual(machine.pit().prizes().size(), loaded.pit().prizes().size(), "prizes");
			for (int slot = 0; slot < machine.getContainerSize(); slot++) {
				helper.assertTrue(ItemStack.matches(machine.getItem(slot), loaded.getItem(slot)), "stock slot " + slot);
			}
			for (int i = 0; i < machine.pit().prizes().size(); i++) {
				helper.assertTrue(Math.abs(machine.pit().prizes().get(i).x() - loaded.pit().prizes().get(i).x()) < 0.01F, "prize moved while saving");
			}
		}
		helper.succeed();
	}

	@GameTest
	public void breakingAClawMachineReturnsItsStock(GameTestHelper helper) {
		try (Setup<ClawMachineBlockEntity> setup = setup(helper, ModBlocks.CLAW_MACHINE, ClawMachineBlockEntity.class)) {
			setup.machine.clearContent();
			setup.machine.setItem(3, new ItemStack(Items.DIAMOND, 5));
			helper.getLevel().destroyBlock(setup.machine.getBlockPos(), true, setup.player);
			helper.assertValueEqual(5, dropped(helper, Items.DIAMOND), "returned prizes");
		}
		helper.succeed();
	}

	@GameTest
	public void leaderboardsKeepTheBestTen(GameTestHelper helper) {
		ArcadeSavedData data = ArcadeSavedData.get(helper.getLevel().getServer());
		String board = "test/board";
		for (int i = 1; i <= 15; i++) {
			data.submit(board, new UUID(0, i), "Player" + i, i * 10);
		}
		helper.assertValueEqual(ArcadeSavedData.BOARD_SIZE, data.board(board).size(), "entries");
		helper.assertValueEqual(150, data.board(board).getFirst().score(), "best score");
		helper.assertValueEqual(0, data.submit(board, new UUID(0, 15), "Player15", 100), "rank for a score below the personal best");
		helper.assertValueEqual(1, data.submit(board, new UUID(0, 14), "Player14", 999), "rank for a new record");
		helper.assertValueEqual(1, data.clearBoards(board), "cleared boards");
		helper.succeed();
	}

	@GameTest
	public void everyRecipeAndConfiguredItemExists(GameTestHelper helper) {
		var recipes = helper.getLevel().getServer().getRecipeManager();
		for (String name : new String[] {"arcade_token", "arcade_circuit", "arcade_cabinet", "claw_machine", "whack_a_mole", "basketball_arcade", "ticket_redemption"}) {
			helper.assertTrue(recipes.byKey(ResourceKey.create(Registries.RECIPE, ArcadeCraft.id(name))).isPresent(), "missing recipe " + name);
		}
		CraftingInput grid = CraftingInput.of(2, 1, List.of(new ItemStack(Items.COPPER_INGOT), new ItemStack(Items.GOLD_NUGGET)));
		ItemStack crafted = recipes.getRecipeFor(RecipeType.CRAFTING, grid, helper.getLevel()).orElseThrow().value().assemble(grid, helper.getLevel().registryAccess());
		helper.assertTrue(crafted.is(ModItems.ARCADE_TOKEN), "copper and gold did not make tokens");
		helper.assertValueEqual(ArcadeConfig.get().redemption.prizes.size(), ArcadeConfig.get().prizeOffers().size(), "valid redemption prizes");
		for (int i = 0; i < 100; i++) {
			helper.assertFalse(ArcadeConfig.get().rollPrize(helper.getLevel().getRandom()).isEmpty(), "prize pool rolled nothing");
		}
		helper.succeed();
	}
}
