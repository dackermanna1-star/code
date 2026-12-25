package com.casinocraft.block.entity;

import com.casinocraft.block.Footprint;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.game.slot.Paylines;
import com.casinocraft.game.slot.ReelMotion;
import com.casinocraft.game.slot.SlotEvaluator;
import com.casinocraft.game.slot.SlotOutcome;
import com.casinocraft.game.slot.SlotReels;
import com.casinocraft.ledger.Jackpot;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MenuData;
import com.casinocraft.registry.ModBlockEntities;
import com.casinocraft.registry.ModMenus;
import com.casinocraft.registry.ModSounds;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.UUIDUtil;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;

/** Five-reel slot machine. The result is drawn and saved when the lever is pulled and paid once the reels have stopped. */
public class SlotMachineBlockEntity extends MachineBlockEntity {
	/** Wins of at least this many total bets get the big celebration. */
	public static final int BIG_WIN = 20;
	private static final int IDLE = -1;
	/** Client clock value of a spin that ended before the machine came into view. */
	private static final int LONG_AGO = 1_000_000;

	private int[] stops = {2, 10, 9, 13, 10};
	private int spinTicks = IDLE;
	private int spinCount;
	private @Nullable UUID spinner;
	private int spinLines = Paylines.COUNT;
	private long spinLineBet = 1;
	private long payout;
	private long jackpotWin;

	// Client state
	private int[] previousStops = this.stops;
	private int spinClock = LONG_AGO;
	private long shownCredit;
	private long shownBet;
	private boolean loaded;
	private @Nullable SlotOutcome shownOutcome;

	public SlotMachineBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.SLOT_MACHINE, pos, state);
	}

	@Override
	protected MenuType<?> menuType() {
		return ModMenus.SLOT_MACHINE;
	}

	@Override
	protected Footprint.Point trayPoint() {
		return new Footprint.Point(7.25, 4.5, 0.5);
	}

	// --- game ------------------------------------------------------------------------------------------------------------

	private static long lineBet(PlayerAccount account) {
		int[] bets = CasinoConfig.get().slots.lineBets;
		return bets[Math.clamp(account.lineBet, 0, bets.length - 1)];
	}

	public boolean isSpinning() {
		return this.spinTicks != IDLE;
	}

	/** While the reels turn the machine belongs to whoever pulled the lever, even without an open interface. */
	@Override
	protected @Nullable ServerPlayer occupant() {
		ServerPlayer spinning = this.isSpinning() ? this.findPlayer(this.spinner) : null;
		return spinning != null ? spinning : super.occupant();
	}

	public boolean spin(ServerPlayer player) {
		if (!this.claim(player)) {
			return false;
		}
		if (this.isSpinning()) {
			this.refuse(player, Component.translatable("message.casinocraft.spinning"));
			return false;
		}
		PlayerAccount account = this.account(player.getUUID());
		long bet = lineBet(account) * account.lines;
		if (!this.wager(player, bet)) {
			return false;
		}
		int[] drawn = new int[SlotReels.REELS];
		for (int reel = 0; reel < drawn.length; reel++) {
			drawn[reel] = RANDOM.nextInt(SlotReels.STOPS);
		}
		this.startSpin(player.getUUID(), drawn, account.lines, lineBet(account));
		return true;
	}

	void startSpin(UUID player, int[] drawn, int lines, long lineBet) {
		long bet = lineBet * lines;
		this.ledger().contribute(Jackpot.SLOTS, bet);
		SlotOutcome outcome = SlotEvaluator.evaluate(drawn, lines, lineBet);
		this.stops = drawn;
		this.spinner = player;
		this.spinLines = lines;
		this.spinLineBet = lineBet;
		this.payout = outcome.payout();
		this.jackpotWin = outcome.jackpot()
			? this.ledger().claimJackpot(Jackpot.SLOTS, (double) bet / CasinoConfig.get().slots.jackpotFullBet) : 0;
		this.account(player).lastWin = 0;
		this.spinTicks = 0;
		this.spinCount++;
		this.play(ModSounds.LEVER, 0.8F, 1);
		this.sync();
	}

	@Override
	public void serverTick(ServerLevel level) {
		if (!this.isSpinning()) {
			return;
		}
		this.spinTicks++;
		for (int reel = 0; reel < SlotReels.REELS; reel++) {
			if (this.spinTicks == ReelMotion.stopTick(reel, this.stops)) {
				this.play(ModSounds.REEL_STOP, 0.7F, 0.92F + reel * 0.05F);
			}
		}
		if (this.spinTicks >= ReelMotion.duration(this.stops)) {
			this.finishSpin(true);
		} else {
			// The remaining time is part of the save, so a restart resumes the spin.
			this.setChanged();
		}
	}

	private void finishSpin(boolean effects) {
		this.spinTicks = IDLE;
		UUID player = this.spinner;
		long win = this.payout + this.jackpotWin;
		if (player != null && win > 0) {
			PlayerAccount account = this.account(player);
			account.credit += win;
			account.lastWin = win;
			this.recordWin(player, win, this.jackpotWin > 0);
			if (effects) {
				this.celebrateWin(player, win);
			}
		}
		if (effects) {
			this.sync();
		}
	}

	private void celebrateWin(UUID player, long win) {
		if (this.jackpotWin > 0) {
			this.play(ModSounds.JACKPOT, 1.4F, 1);
			this.celebrate(this.at(7.25, 34, 4), true);
			this.announceJackpot(player, Jackpot.SLOTS, this.jackpotWin);
		} else if (win >= BIG_WIN * this.spinLineBet * this.spinLines) {
			this.play(ModSounds.WIN_BIG, 1, 1);
			this.celebrate(this.at(7.25, 34, 4), false);
		} else {
			this.play(ModSounds.WIN_SMALL, 0.75F, 1);
			this.burst(ParticleTypes.WAX_ON, this.at(7.25, 20, 1), 8, 0.2, 1);
		}
	}

	@Override
	protected void settleEverything() {
		if (this.isSpinning()) {
			this.finishSpin(false);
		}
	}

	// --- interaction -------------------------------------------------------------------------------------------------------

	@Override
	public void use(ServerPlayer player, Footprint.Point hit) {
		boolean lever = hit.u() > 13.55 && hit.v() > 11.9;
		boolean spinButton = hit.inside(9.4, 11.9, 13.3, 14.1) && hit.w() < 3.6;
		if (lever || spinButton) {
			this.spin(player);
		} else if (hit.inside(2, 1.9, 12.4, 5.8) && this.credit(player.getUUID()) > 0) {
			if (this.claim(player)) {
				this.cashOut(player);
			}
		} else {
			this.open(player);
		}
	}

	@Override
	protected void handleGameAction(ServerPlayer player, MachineAction action, int a, int b) {
		PlayerAccount account = this.account(player.getUUID());
		switch (action) {
			case SLOT_SPIN -> this.spin(player);
			case SLOT_SET_BET -> account.lineBet = Math.clamp(a, 0, CasinoConfig.get().slots.lineBets.length - 1);
			case SLOT_SET_LINES -> account.lines = Math.clamp(a, 1, Paylines.COUNT);
			default -> {
				return;
			}
		}
		this.sync();
	}

	@Override
	protected void writeGameData(PlayerAccount account, UUID player, long[] data) {
		data[MenuData.SLOT_LINE_BET] = Math.clamp(account.lineBet, 0, CasinoConfig.get().slots.lineBets.length - 1);
		data[MenuData.SLOT_LINES] = account.lines;
	}

	// --- client ------------------------------------------------------------------------------------------------------------

	@Override
	public void clientTick(Level level) {
		super.clientTick(level);
		if (this.spinClock < LONG_AGO) {
			this.spinClock++;
		}
	}

	/** Ticks since the current spin started. */
	public float spinTime(float partialTick) {
		return this.spinClock + partialTick;
	}

	public boolean reelsMoving() {
		return this.spinClock < ReelMotion.stopTick(SlotReels.REELS - 1, this.stops);
	}

	public double reelPosition(int reel, float partialTick) {
		return ReelMotion.position(this.previousStops[reel], this.stops[reel], ReelMotion.stopTick(reel, this.stops), this.spinTime(partialTick));
	}

	public int[] stops() {
		return this.stops;
	}

	public int spinCount() {
		return this.spinCount;
	}

	public int spinLines() {
		return this.spinLines;
	}

	public long spinLineBet() {
		return this.spinLineBet;
	}

	/** Winning lines and crowns of the shown spin. */
	public @Nullable SlotOutcome shownOutcome() {
		return this.shownOutcome;
	}

	/** Coins won by the shown spin, including a jackpot. */
	public long shownWin() {
		return this.payout + this.jackpotWin;
	}

	public boolean hitJackpot() {
		return this.jackpotWin > 0;
	}

	public long shownCredit() {
		return this.shownCredit;
	}

	public long shownBet() {
		return this.shownBet;
	}

	// --- persistence -------------------------------------------------------------------------------------------------------

	@Override
	protected void saveGame(ValueOutput output) {
		this.writeSpin(output);
		output.storeNullable("spinner", UUIDUtil.CODEC, this.spinner);
	}

	private void writeSpin(ValueOutput output) {
		output.putIntArray("stops", this.stops);
		output.putInt("spin_ticks", this.spinTicks);
		output.putInt("spin_count", this.spinCount);
		output.putInt("spin_lines", this.spinLines);
		output.putLong("spin_line_bet", this.spinLineBet);
		output.putLong("payout", this.payout);
		output.putLong("jackpot_win", this.jackpotWin);
	}

	@Override
	protected void loadGame(ValueInput input) {
		this.stops = input.getIntArray("stops").filter(saved -> saved.length == SlotReels.REELS).orElse(this.stops);
		this.spinTicks = input.getIntOr("spin_ticks", IDLE);
		this.spinCount = input.getIntOr("spin_count", 0);
		this.spinLines = Math.clamp(input.getIntOr("spin_lines", Paylines.COUNT), 1, Paylines.COUNT);
		this.spinLineBet = input.getLongOr("spin_line_bet", 1);
		this.payout = input.getLongOr("payout", 0);
		this.jackpotWin = input.getLongOr("jackpot_win", 0);
		this.spinner = input.read("spinner", UUIDUtil.CODEC).orElse(null);
	}

	@Override
	protected void writePublic(ValueOutput output) {
		this.writeSpin(output);
		ServerPlayer occupant = this.occupant();
		UUID shown = occupant != null ? occupant.getUUID() : this.spinner;
		if (shown != null) {
			PlayerAccount account = this.account(shown);
			output.putLong("credit", account.credit);
			output.putLong("bet", lineBet(account) * account.lines);
		}
	}

	@Override
	protected void readPublic(ValueInput input) {
		int[] shownStops = this.stops;
		int shownSpin = this.spinCount;
		this.loadGame(input);
		this.shownCredit = input.getLongOr("credit", 0);
		this.shownBet = input.getLongOr("bet", 0);
		if (!this.loaded || this.spinCount != shownSpin) {
			this.previousStops = this.loaded ? shownStops : this.stops;
			this.spinClock = this.isSpinning() ? this.spinTicks : LONG_AGO;
			this.shownOutcome = SlotEvaluator.evaluate(this.stops, this.spinLines, this.spinLineBet);
			this.loaded = true;
		}
	}
}
