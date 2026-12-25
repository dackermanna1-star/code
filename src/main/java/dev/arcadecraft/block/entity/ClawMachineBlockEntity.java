package dev.arcadecraft.block.entity;

import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.machine.GameSession;
import dev.arcadecraft.network.ArcadeNetworking;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.registry.ModBlockEntities;
import dev.arcadecraft.registry.ModSounds;
import dev.arcadecraft.sim.ArcadeRandom;
import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.ClawSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.NonNullList;
import net.minecraft.core.UUIDUtil;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import net.minecraft.world.Container;
import net.minecraft.world.ContainerHelper;
import net.minecraft.world.Containers;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;

/**
 * Claw machine. Its stock is a normal container; every filled slot is one physical prize in the pit,
 * and winning a prize hands over that slot's stack.
 */
public final class ClawMachineBlockEntity extends GameMachineBlockEntity implements Container {
	private static final int DROP_ATTEMPTS = 12;

	private final NonNullList<ItemStack> stock = NonNullList.withSize(PrizePit.CAPACITY, ItemStack.EMPTY);
	private final PrizePit pit = new PrizePit();
	private final Map<UUID, Integer> losses = new HashMap<>();
	private boolean autoRestock = true;
	private int restockTimer = -1;
	private int wins;
	/** Pile as it looked when new prizes were tipped in; sent once so clients can watch them fall. */
	private @Nullable PrizePit falling;
	private int fallingAge;

	public ClawMachineBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.CLAW_MACHINE, pos, state);
	}

	// --- game definition ---

	@Override
	public String gameId(int option) {
		return "claw_machine";
	}

	@Override
	public @Nullable String boardId(int option, Difficulty difficulty) {
		return null;
	}

	@Override
	public int optionCount() {
		return 1;
	}

	@Override
	public double[] ticketSlot() {
		return new double[] {4.5, 4, 15.5};
	}

	@Override
	protected @Nullable String refusal() {
		return pit.prizes().isEmpty() ? "message.arcadecraft.claw_empty" : null;
	}

	@Override
	protected List<PrizePit.Prize> initialPrizes() {
		return pit.copy().prizes();
	}

	@Override
	public ArcadeSim createSim(long seed, int option, Difficulty difficulty, List<PrizePit.Prize> prizes) {
		PrizePit simPit = new PrizePit();
		prizes.forEach(prize -> simPit.add(prize.copy()));
		return new ClawSim(simPit, difficulty);
	}

	@Override
	protected void resolveStall(GameSession session) {
		ClawSim sim = (ClawSim) session.sim();
		ArcadeConfig config = ArcadeConfig.get();
		int lost = losses.getOrDefault(session.player(), 0);
		double chance = config.holdChance(session.difficulty()) * (0.55 + 0.45 * sim.quality()) + 0.03 * lost;
		boolean guaranteed = config.claw.guaranteedWinAfterLosses > 0 && lost >= config.claw.guaranteedWinAfterLosses;
		RandomSource random = level.getRandom();
		int slip = guaranteed || random.nextDouble() < chance ? ClawSim.NO_SLIP : 18 + random.nextInt(ClawSim.CARRY_FRAMES / 2);
		session.setVerdict(slip);
		sim.resolveGrip(slip);
		ArcadeNetworking.broadcast(this, new Payloads.ClawVerdict(worldPosition, session.id(), slip), null);
	}

	@Override
	protected void onSessionFinished(ServerLevel level, GameSession session) {
		ClawSim sim = (ClawSim) session.sim();
		// Walking away mid-turn: let the claw finish on its own so prizes never hang in mid-air.
		for (int i = 0; i < 4000 && !sim.isOver(); i++) {
			sim.step(0);
			if (sim.stalled()) {
				resolveStall(session);
			}
		}
		pit.setFrom(sim.pit());
		if (!pit.isAsleep()) {
			pit.settle().forEach(slot -> sim.wonSlots().add(slot));
		}
		for (int slot : sim.wonSlots()) {
			ItemStack prize = stock.get(slot);
			stock.set(slot, ItemStack.EMPTY);
			wins++;
			eject(prize, 4.5, 5, session.player());
		}
		if (sim.wonSlots().isEmpty()) {
			losses.merge(session.player(), 1, Integer::sum);
		} else {
			losses.remove(session.player());
			play(ModSounds.PRIZE_WON, 0.9F, 1);
		}
		setChanged();
	}

	// --- stock ---

	@Override
	public void onPlaced(@Nullable ServerPlayer placer) {
		restock();
		super.onPlaced(placer);
	}

	/** Fills empty slots from the configured prize pool. Returns the number of prizes added. */
	public int restock() {
		ArcadeConfig config = ArcadeConfig.get();
		int added = 0;
		for (int slot = 0; slot < config.claw.prizesPerRestock; slot++) {
			if (stock.get(slot).isEmpty()) {
				ItemStack prize = config.rollPrize(level.getRandom());
				if (!prize.isEmpty()) {
					stock.set(slot, prize);
					added++;
				}
			}
		}
		if (added > 0) {
			refreshPit();
		}
		return added;
	}

	/** Makes the physical pile match the stock inventory: tips in new prizes, removes taken ones. */
	private void refreshPit() {
		if (level == null || level.isClientSide()) {
			return;
		}
		List<Integer> missing = new ArrayList<>();
		for (int slot = 0; slot < stock.size(); slot++) {
			int current = slot;
			boolean present = pit.prizes().stream().anyMatch(prize -> prize.slot() == current);
			if (stock.get(slot).isEmpty() && present) {
				pit.removeSlot(slot);
			} else if (!stock.get(slot).isEmpty() && !present) {
				missing.add(slot);
			}
		}
		if (missing.isEmpty() && pit.isAsleep()) {
			return;
		}
		ArcadeRandom random = new ArcadeRandom(level.getRandom().nextLong());
		PrizePit start = pit;
		PrizePit settled = pit;
		// Retry until no prize rolls into the chute by accident.
		for (int attempt = 0; attempt < DROP_ATTEMPTS; attempt++) {
			start = pit.copy();
			start.wake();
			for (int slot : missing) {
				start.drop(slot, random);
			}
			settled = start.copy();
			if (settled.settle().isEmpty()) {
				break;
			}
		}
		falling = start;
		fallingAge = 0;
		pit.setFrom(settled);
		// If every attempt lost a prize, return it to the pile rather than deleting the stack.
		for (int slot = 0; slot < stock.size(); slot++) {
			int current = slot;
			if (!stock.get(slot).isEmpty() && pit.prizes().stream().noneMatch(prize -> prize.slot() == current)) {
				pit.add(new PrizePit.Prize(slot, 11, 22, 5, 0, 0, 0));
				falling = null;
			}
		}
		sync();
	}

	public PrizePit pit() {
		return pit;
	}

	public boolean autoRestock() {
		return autoRestock;
	}

	public void setAutoRestock(boolean autoRestock) {
		this.autoRestock = autoRestock;
		restockTimer = -1;
		setChanged();
	}

	public int wins() {
		return wins;
	}

	@Override
	public void serverTick(ServerLevel level) {
		super.serverTick(level);
		if (falling != null && ++fallingAge > 4) {
			falling = null;
		}
		if (!pit.isAsleep()) {
			// Only after loading a world that was saved mid-game.
			pit.settle();
			refreshPit();
		}
		ArcadeConfig config = ArcadeConfig.get();
		if (session() == null && service() == null && autoRestock && config.claw.autoRestock && isEmpty()) {
			if (restockTimer < 0) {
				restockTimer = config.claw.restockDelaySeconds * 20;
			} else if (restockTimer-- == 0) {
				restock();
			}
		} else {
			restockTimer = -1;
		}
	}

	// --- container ---

	@Override
	public int getContainerSize() {
		return stock.size();
	}

	@Override
	public boolean isEmpty() {
		return stock.stream().allMatch(ItemStack::isEmpty);
	}

	@Override
	public ItemStack getItem(int slot) {
		return stock.get(slot);
	}

	@Override
	public ItemStack removeItem(int slot, int amount) {
		ItemStack removed = ContainerHelper.removeItem(stock, slot, amount);
		if (!removed.isEmpty()) {
			stockChanged();
		}
		return removed;
	}

	@Override
	public ItemStack removeItemNoUpdate(int slot) {
		return ContainerHelper.takeItem(stock, slot);
	}

	@Override
	public void setItem(int slot, ItemStack stack) {
		stock.set(slot, stack);
		stockChanged();
	}

	private void stockChanged() {
		refreshPit();
		sync();
	}

	@Override
	public boolean stillValid(Player player) {
		return Container.stillValidBlockEntity(this, player);
	}

	@Override
	public void clearContent() {
		stock.clear();
		stockChanged();
	}

	/** Hoppers must not feed or empty the prize pit. */
	@Override
	public boolean canPlaceItem(int slot, ItemStack stack) {
		return false;
	}

	@Override
	public boolean canTakeItem(Container target, int slot, ItemStack stack) {
		return false;
	}

	// --- persistence ---

	@Override
	protected void saveAdditional(ValueOutput output) {
		super.saveAdditional(output);
		output.putBoolean("AutoRestock", autoRestock);
		output.putInt("Wins", wins);
		ValueOutput.ValueOutputList list = output.childrenList("Losses");
		losses.forEach((player, count) -> {
			ValueOutput entry = list.addChild();
			entry.store("Player", UUIDUtil.CODEC, player);
			entry.putInt("Count", count);
		});
		writePit(output, pit);
	}

	@Override
	protected void saveShared(ValueOutput output) {
		super.saveShared(output);
		ContainerHelper.saveAllItems(output, stock);
	}

	@Override
	protected void saveForClient(ValueOutput output) {
		super.saveForClient(output);
		output.putBoolean("Falling", falling != null);
		writePit(output, falling != null ? falling : pit);
	}

	private static void writePit(ValueOutput output, PrizePit pit) {
		ValueOutput.ValueOutputList list = output.childrenList("Pit");
		for (PrizePit.Prize prize : pit.prizes()) {
			ValueOutput entry = list.addChild();
			entry.putInt("Slot", prize.slot());
			entry.putFloat("X", prize.x());
			entry.putFloat("Y", prize.y());
			entry.putFloat("Z", prize.z());
			entry.putFloat("Pitch", prize.pitch());
			entry.putFloat("Yaw", prize.yaw());
			entry.putFloat("Roll", prize.roll());
		}
	}

	@Override
	protected void loadAdditional(ValueInput input) {
		super.loadAdditional(input);
		autoRestock = input.getBooleanOr("AutoRestock", true);
		wins = input.getIntOr("Wins", 0);
		losses.clear();
		input.childrenListOrEmpty("Losses").stream().forEach(entry ->
				entry.read("Player", UUIDUtil.CODEC).ifPresent(player -> losses.put(player, entry.getIntOr("Count", 0))));
		stock.clear();
		ContainerHelper.loadAllItems(input, stock);
		pit.prizes().clear();
		input.childrenListOrEmpty("Pit").stream().forEach(entry -> {
			int slot = entry.getIntOr("Slot", -1);
			if (slot >= 0 && slot < stock.size() && !stock.get(slot).isEmpty()) {
				pit.add(new PrizePit.Prize(slot, entry.getFloatOr("X", 8), entry.getFloatOr("Y", 20), entry.getFloatOr("Z", 5),
						entry.getFloatOr("Pitch", 0), entry.getFloatOr("Yaw", 0), entry.getFloatOr("Roll", 0)));
			}
		});
		// Clients animate freshly tipped prizes; the server re-settles piles saved mid-game.
		pit.wake();
	}

	@Override
	protected void dropContents(ServerLevel level) {
		super.dropContents(level);
		Containers.dropContents(level, worldPosition, stock);
	}
}
