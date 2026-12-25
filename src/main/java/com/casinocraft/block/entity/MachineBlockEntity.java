package com.casinocraft.block.entity;

import com.casinocraft.block.Footprint;
import com.casinocraft.block.MachineBlock;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.currency.Denomination;
import com.casinocraft.currency.Dispenser;
import com.casinocraft.currency.Money;
import com.casinocraft.currency.Winnings;
import com.casinocraft.ledger.CasinoAdvancements;
import com.casinocraft.ledger.CasinoLedger;
import com.casinocraft.ledger.Jackpot;
import com.casinocraft.ledger.PlayerRecord;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.menu.MenuData;
import com.casinocraft.network.CasinoNetworking;
import com.casinocraft.registry.ModSounds;
import com.mojang.logging.LogUtils;
import java.security.SecureRandom;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.UUIDUtil;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBlockEntityDataPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.ProblemReporter;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.TagValueOutput;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;

/**
 * Common behaviour of all machines: accounts, money in and out, exclusive use and synchronisation.
 *
 * <p>Two kinds of data are kept apart. {@link #saveAdditional} writes everything to disk, while {@link #writePublic}
 * only contains what bystanders are allowed to see. Private numbers reach their owner through the open menu.
 */
public abstract class MachineBlockEntity extends BlockEntity implements ExtendedScreenHandlerFactory<BlockPos> {
	private static final Logger LOGGER = LogUtils.getLogger();
	private static final String PUBLIC_MARKER = "public";
	/** Accounts without money are only kept for their settings, and only this many of them. */
	private static final int MAX_IDLE_ACCOUNTS = 64;
	/** Block event shown to everybody nearby when money enters the machine. */
	private static final int EVENT_MONEY_INSERTED = 1;
	/** Length of the client-side "money slides in" animation in ticks. */
	public static final int INSERT_ANIMATION = 12;
	/** Decides every game. A seedable generator would allow players to predict results from past ones. */
	protected static final SecureRandom RANDOM = new SecureRandom();

	private final Map<UUID, PlayerAccount> accounts = new LinkedHashMap<>();
	private @Nullable ServerPlayer menuUser;
	private int insertClock = INSERT_ANIMATION;
	private int insertedDenomination;

	protected MachineBlockEntity(BlockEntityType<?> type, BlockPos pos, BlockState state) {
		super(type, pos, state);
	}

	// --- to be provided by the machines -------------------------------------------------------------------------------

	protected abstract MenuType<?> menuType();

	/** Where money leaves the machine, in machine space. */
	protected abstract Footprint.Point trayPoint();

	/** Whether several players can use the machine at the same time. */
	protected boolean isShared() {
		return false;
	}

	public abstract void serverTick(ServerLevel level);

	/** Reacts to a click with an empty hand or an unrelated item. */
	public abstract void use(ServerPlayer player, Footprint.Point hit);

	/** Handles a game-specific button of the interface. */
	protected abstract void handleGameAction(ServerPlayer player, MachineAction action, int a, int b);

	protected abstract void writeGameData(PlayerAccount account, UUID player, long[] data);

	/** Ends whatever is in progress and moves all bets and pending wins into the accounts. */
	protected abstract void settleEverything();

	protected abstract void saveGame(ValueOutput output);

	protected abstract void loadGame(ValueInput input);

	/** Writes the state everybody in view may see. */
	protected abstract void writePublic(ValueOutput output);

	/** Client side counterpart of {@link #writePublic}. */
	protected abstract void readPublic(ValueInput input);

	// --- geometry ------------------------------------------------------------------------------------------------------

	public Direction facing() {
		return this.getBlockState().getValue(MachineBlock.FACING);
	}

	/** Converts machine space to a position in the world. */
	public Vec3 at(double u, double v, double w) {
		return Footprint.toWorld(this.worldPosition, this.facing(), u, v, w);
	}

	public Footprint.Point toMachine(Vec3 position) {
		return Footprint.toMachine(this.worldPosition, this.facing(), position);
	}

	public Vec3 center() {
		Footprint footprint = ((MachineBlock) this.getBlockState().getBlock()).footprint();
		return this.at(footprint.width() * 8, footprint.height() * 8, footprint.depth() * 8);
	}

	protected Vec3 tray() {
		Footprint.Point point = this.trayPoint();
		return this.at(point.u(), point.v(), point.w());
	}

	// --- accounts ------------------------------------------------------------------------------------------------------

	protected PlayerAccount account(UUID player) {
		// Re-inserting moves the account to the end, so the map is ordered by last use.
		PlayerAccount account = this.accounts.remove(player);
		if (account == null) {
			account = new PlayerAccount();
		}
		this.accounts.put(player, account);
		return account;
	}

	public long credit(UUID player) {
		PlayerAccount account = this.accounts.get(player);
		return account == null ? 0 : account.credit;
	}

	public Winnings tray(UUID player) {
		PlayerAccount account = this.accounts.get(player);
		return account == null ? Winnings.NONE : account.tray;
	}

	private void pruneAccounts() {
		int idle = 0;
		for (PlayerAccount account : this.accounts.values()) {
			if (account.balance().isEmpty()) {
				idle++;
			}
		}
		for (Iterator<PlayerAccount> iterator = this.accounts.values().iterator(); idle > MAX_IDLE_ACCOUNTS && iterator.hasNext();) {
			if (iterator.next().balance().isEmpty()) {
				iterator.remove();
				idle--;
			}
		}
	}

	protected CasinoLedger ledger() {
		return CasinoLedger.get(((ServerLevel) this.level).getServer());
	}

	/** Moves a bet from the player's credit into the game. Returns false, with a notice, if they cannot afford it. */
	protected boolean wager(ServerPlayer player, long amount) {
		PlayerAccount account = this.account(player.getUUID());
		if (account.credit < amount) {
			this.refuse(player, Component.translatable("message.casinocraft.not_enough_credit"));
			return false;
		}
		account.credit -= amount;
		this.ledger().recordWager(player.getUUID(), amount);
		return true;
	}

	protected void recordWin(UUID player, long amount, boolean jackpot) {
		this.ledger().recordWin(player, amount, jackpot);
		ServerPlayer online = this.findPlayer(player);
		if (online != null) {
			CasinoAdvancements.grant(online, CasinoAdvancements.FIRST_WIN);
			if (jackpot) {
				CasinoAdvancements.grant(online, CasinoAdvancements.JACKPOT);
			}
		}
	}

	protected void announceJackpot(UUID player, Jackpot jackpot, long amount) {
		ServerPlayer online = this.findPlayer(player);
		if (online != null && CasinoConfig.get().general.announceJackpots) {
			Component machine = this.getBlockState().getBlock().getName();
			online.level().getServer().getPlayerList().broadcastSystemMessage(
				Component.translatable("message.casinocraft.jackpot", online.getDisplayName(), machine, Money.text(amount)), false);
		}
	}

	protected @Nullable ServerPlayer findPlayer(@Nullable UUID player) {
		return player == null ? null : ((ServerLevel) this.level).getServer().getPlayerList().getPlayer(player);
	}

	// --- money ---------------------------------------------------------------------------------------------------------

	/** Reacts to a click with a coin or bill in hand. */
	public void useMoney(ServerPlayer player, ItemStack stack, int count, Footprint.Point hit) {
		if (this.claim(player)) {
			this.insertFromHand(player, stack, count);
		}
	}

	protected final long insertFromHand(ServerPlayer player, ItemStack stack, int count) {
		Denomination denomination = Denomination.of(stack);
		int accepted = denomination == null ? 0 : this.acceptable(player, denomination, Math.min(count, stack.getCount()));
		if (accepted > 0) {
			stack.shrink(accepted);
			this.credit(player, denomination, accepted);
			CasinoNetworking.notice(player, Component.translatable("message.casinocraft.inserted",
				Money.text((long) accepted * denomination.value()), Money.text(this.credit(player.getUUID()))));
		}
		return accepted;
	}

	private void insertFromInventory(ServerPlayer player, int index, int count) {
		Denomination denomination = Denomination.byIndex(index);
		if (denomination != null && count > 0) {
			int accepted = this.acceptable(player, denomination, Math.min(count, denomination.count(player.getInventory())));
			int taken = denomination.take(player.getInventory(), accepted);
			if (taken > 0) {
				this.credit(player, denomination, taken);
			}
		}
	}

	private int acceptable(ServerPlayer player, Denomination denomination, int count) {
		if (count <= 0) {
			return 0;
		}
		long room = CasinoConfig.get().general.maxCredit - this.credit(player.getUUID());
		int accepted = (int) Math.clamp(room / denomination.value(), 0, count);
		if (accepted == 0) {
			this.refuse(player, Component.translatable("message.casinocraft.credit_limit"));
		}
		return accepted;
	}

	private void credit(ServerPlayer player, Denomination denomination, int count) {
		this.account(player.getUUID()).credit += (long) count * denomination.value();
		this.play(ModSounds.COIN_INSERT, 0.8F, 0.95F + RANDOM.nextFloat() * 0.1F);
		this.level.blockEvent(this.worldPosition, this.getBlockState().getBlock(), EVENT_MONEY_INSERTED, denomination.ordinal());
		this.sync();
	}

	/** Pays out all credit as coins and bills. */
	protected void cashOut(ServerPlayer player) {
		PlayerAccount account = this.account(player.getUUID());
		long paid = Dispenser.dispenseMoney((ServerLevel) this.level, this.tray(), player, account.credit);
		if (paid == 0) {
			this.refuse(player, Component.translatable("message.casinocraft.nothing_to_collect"));
			return;
		}
		account.credit -= paid;
		this.play(ModSounds.PAYOUT, 0.9F, 1);
		CasinoNetworking.notice(player, Component.translatable("message.casinocraft.collected", Money.text(paid)));
		this.sync();
	}

	// --- menu and exclusive use ------------------------------------------------------------------------------------------

	/** The player who currently occupies the machine, if any. */
	protected @Nullable ServerPlayer occupant() {
		if (this.menuUser != null && (this.menuUser.isRemoved() || !(this.menuUser.containerMenu instanceof MachineMenu menu) || menu.machine() != this)) {
			this.menuUser = null;
		}
		return this.menuUser;
	}

	/** Whether {@code player} may use the machine right now; tells them who is in the way otherwise. */
	protected boolean claim(ServerPlayer player) {
		ServerPlayer occupant = this.isShared() ? null : this.occupant();
		if (occupant == null || occupant == player) {
			return true;
		}
		this.refuse(player, Component.translatable("message.casinocraft.in_use", occupant.getDisplayName()));
		return false;
	}

	protected void open(ServerPlayer player) {
		if (this.claim(player)) {
			player.openMenu(this);
		}
	}

	protected void refuse(ServerPlayer player, Component message) {
		CasinoNetworking.notice(player, message);
		Vec3 position = this.center();
		this.level.playSound(null, position.x, position.y, position.z, ModSounds.DENIED, SoundSource.BLOCKS, 0.35F, 1);
	}

	@Override
	public Component getDisplayName() {
		return this.getBlockState().getBlock().getName();
	}

	@Override
	public BlockPos getScreenOpeningData(ServerPlayer player) {
		return this.worldPosition;
	}

	@Override
	public AbstractContainerMenu createMenu(int containerId, Inventory inventory, Player player) {
		this.menuUser = (ServerPlayer) player;
		return new MachineMenu(this.menuType(), containerId, inventory, this);
	}

	public void onMenuClosed(ServerPlayer player) {
		if (this.menuUser == player) {
			this.menuUser = null;
		}
	}

	public final void handleAction(ServerPlayer player, MachineAction action, int a, int b) {
		switch (action) {
			case INSERT -> this.insertFromInventory(player, a, b);
			case CASH_OUT -> this.cashOut(player);
			default -> this.handleGameAction(player, action, a, b);
		}
	}

	public final void writeMenuData(ServerPlayer player, long[] data) {
		PlayerAccount account = this.account(player.getUUID());
		PlayerRecord record = this.ledger().record(player.getUUID());
		data[MenuData.CREDIT] = account.credit;
		data[MenuData.LAST_WIN] = account.lastWin;
		data[MenuData.WAGERED] = record.wagered();
		data[MenuData.WON] = record.won();
		data[MenuData.BIGGEST_WIN] = record.biggestWin();
		data[MenuData.JACKPOTS] = record.jackpots();
		this.writeGameData(account, player.getUUID(), data);
	}

	// --- effects ---------------------------------------------------------------------------------------------------------

	protected void play(SoundEvent sound, float volume, float pitch) {
		Vec3 position = this.center();
		this.level.playSound(null, position.x, position.y, position.z, sound, SoundSource.BLOCKS, volume, pitch);
	}

	protected void burst(ParticleOptions particle, Vec3 position, int count, double spread, double speed) {
		((ServerLevel) this.level).sendParticles(particle, position.x, position.y, position.z, count, spread, spread * 0.6, spread, speed);
	}

	protected void celebrate(Vec3 position, boolean jackpot) {
		this.burst(ParticleTypes.FIREWORK, position, jackpot ? 90 : 25, 0.25, jackpot ? 0.18 : 0.08);
		if (jackpot) {
			this.burst(ParticleTypes.TOTEM_OF_UNDYING, position, 70, 0.3, 0.45);
		}
	}

	@Override
	public boolean triggerEvent(int id, int value) {
		if (id == EVENT_MONEY_INSERTED) {
			this.insertClock = 0;
			this.insertedDenomination = value;
			return true;
		}
		return super.triggerEvent(id, value);
	}

	/** Client only: progress of the insert animation from 0 to 1. */
	public float insertProgress(float partialTick) {
		return Math.min((this.insertClock + partialTick) / INSERT_ANIMATION, 1);
	}

	public @Nullable Denomination insertedDenomination() {
		return Denomination.byIndex(this.insertedDenomination);
	}

	public void clientTick(Level level) {
		if (this.insertClock < INSERT_ANIMATION) {
			this.insertClock++;
		}
		ClientHooks.Holder.get().onTick(this);
	}

	// --- persistence and synchronisation ---------------------------------------------------------------------------------

	/** Marks the machine as changed and sends the public state to everybody who can see it. */
	protected void sync() {
		this.setChanged();
		this.level.sendBlockUpdated(this.worldPosition, this.getBlockState(), this.getBlockState(), Block.UPDATE_CLIENTS);
	}

	@Override
	protected void saveAdditional(ValueOutput output) {
		super.saveAdditional(output);
		this.pruneAccounts();
		ValueOutput.ValueOutputList list = output.childrenList("accounts");
		this.accounts.forEach((player, account) -> {
			ValueOutput child = list.addChild();
			child.store("player", UUIDUtil.CODEC, player);
			account.save(child);
		});
		this.saveGame(output);
	}

	@Override
	protected void loadAdditional(ValueInput input) {
		super.loadAdditional(input);
		if (input.getBooleanOr(PUBLIC_MARKER, false)) {
			this.readPublic(input);
			return;
		}
		this.accounts.clear();
		for (ValueInput child : input.childrenListOrEmpty("accounts")) {
			child.read("player", UUIDUtil.CODEC).ifPresent(player -> this.accounts.put(player, PlayerAccount.load(child)));
		}
		this.loadGame(input);
	}

	@Override
	public CompoundTag getUpdateTag(HolderLookup.Provider registries) {
		try (ProblemReporter.ScopedCollector problems = new ProblemReporter.ScopedCollector(this.problemPath(), LOGGER)) {
			TagValueOutput output = TagValueOutput.createWithContext(problems, registries);
			output.putBoolean(PUBLIC_MARKER, true);
			this.writePublic(output);
			return output.buildResult();
		}
	}

	@Override
	public Packet<ClientGamePacketListener> getUpdatePacket() {
		return ClientboundBlockEntityDataPacket.create(this);
	}

	/** Nobody loses money when a machine is broken: bets are settled and every account is paid out. */
	@Override
	public void preRemoveSideEffects(BlockPos pos, BlockState state) {
		super.preRemoveSideEffects(pos, state);
		if (this.level instanceof ServerLevel serverLevel) {
			this.settleEverything();
			CasinoLedger ledger = this.ledger();
			this.accounts.forEach((player, account) -> ledger.refund(serverLevel.getServer(), player, account.balance()));
			this.accounts.clear();
		}
	}
}
