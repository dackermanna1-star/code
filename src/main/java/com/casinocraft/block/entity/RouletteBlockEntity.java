package com.casinocraft.block.entity;

import com.casinocraft.block.Footprint;
import com.casinocraft.config.CasinoConfig;
import com.casinocraft.game.roulette.BallPath;
import com.casinocraft.game.roulette.RouletteBet;
import com.casinocraft.game.roulette.RouletteWheel;
import com.casinocraft.ledger.CasinoAdvancements;
import com.casinocraft.menu.MachineAction;
import com.casinocraft.menu.MachineMenu;
import com.casinocraft.menu.MenuData;
import com.casinocraft.registry.ModBlockEntities;
import com.casinocraft.registry.ModMenus;
import com.casinocraft.registry.ModSounds;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.UUIDUtil;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;

/**
 * European roulette table for several players.
 *
 * <p>Stakes leave the player's credit the moment a chip is placed. A lone player spins immediately; otherwise the first
 * request starts a countdown that ends early once everybody with chips on the table is ready.
 */
public class RouletteBlockEntity extends MachineBlockEntity {
	public static final int MAX_PLAYERS = 8;
	public static final int HISTORY_SIZE = 12;
	/** Centre of the wheel in machine space. */
	public static final double WHEEL_U = 15.5;
	public static final double WHEEL_W = 16;
	private static final int RESULT_TICKS = 90;
	/** Rotor speed in radians per tick while the ball is in play. */
	private static final double ROTOR_SPEED = 0.035;
	private static final int NO_COUNTDOWN = -1;

	public enum Phase {
		BETTING, SPINNING, RESULT;

		static Phase byId(int id) {
			return id >= 0 && id < values().length ? values()[id] : BETTING;
		}
	}

	/** Stakes per bet spot, in the order in which the players joined the round. */
	private final Map<UUID, long[]> bets = new LinkedHashMap<>();
	private final Map<UUID, long[]> previousBets = new LinkedHashMap<>();
	private final Set<UUID> ready = new HashSet<>();
	private final List<Integer> history = new ArrayList<>();
	private Phase phase = Phase.BETTING;
	private int phaseTicks;
	private int countdown = NO_COUNTDOWN;
	private int number;
	private long pathSeed;

	// Client state
	private BallPath path = new BallPath(0, 0);
	private double rotorAngle;
	private double previousRotorAngle;
	private double rotorSpeed;

	public RouletteBlockEntity(BlockPos pos, BlockState state) {
		super(ModBlockEntities.ROULETTE_TABLE, pos, state);
	}

	@Override
	protected MenuType<?> menuType() {
		return ModMenus.ROULETTE_TABLE;
	}

	@Override
	protected Footprint.Point trayPoint() {
		return new Footprint.Point(41.5, 12.5, -1);
	}

	@Override
	protected boolean isShared() {
		return true;
	}

	// --- betting ---------------------------------------------------------------------------------------------------------

	private static long total(long[] stakes) {
		return Arrays.stream(stakes).sum();
	}

	private boolean bettingOpen(ServerPlayer player) {
		if (this.phase == Phase.BETTING) {
			return true;
		}
		this.refuse(player, Component.translatable("message.casinocraft.bets_closed"));
		return false;
	}

	public boolean placeBet(ServerPlayer player, int spot, long amount) {
		if (!RouletteBet.isValid(spot) || amount <= 0 || !this.bettingOpen(player)) {
			return false;
		}
		UUID id = player.getUUID();
		long[] stakes = this.bets.get(id);
		if (stakes == null) {
			if (this.bets.size() >= MAX_PLAYERS) {
				this.refuse(player, Component.translatable("message.casinocraft.table_full"));
				return false;
			}
			stakes = new long[RouletteBet.COUNT];
		}
		CasinoConfig.Roulette limits = CasinoConfig.get().roulette;
		if (stakes[spot] + amount > limits.maxBetPerSpot || total(stakes) + amount > limits.maxTotalBet) {
			this.refuse(player, Component.translatable("message.casinocraft.table_limit"));
			return false;
		}
		if (!this.wager(player, amount)) {
			return false;
		}
		stakes[spot] += amount;
		this.bets.put(id, stakes);
		this.ready.remove(id);
		this.play(ModSounds.CHIP_PLACE, 0.8F, 0.95F + RANDOM.nextFloat() * 0.1F);
		this.sync();
		return true;
	}

	private void takeBack(UUID player, int fromSpot, int toSpot) {
		long[] stakes = this.bets.get(player);
		if (stakes == null) {
			return;
		}
		long refund = 0;
		for (int spot = fromSpot; spot < toSpot; spot++) {
			refund += stakes[spot];
			stakes[spot] = 0;
		}
		if (refund > 0) {
			this.account(player).credit += refund;
			this.ledger().refundWager(player, refund);
		}
		if (total(stakes) == 0) {
			this.bets.remove(player);
			this.ready.remove(player);
		}
	}

	private void rebet(ServerPlayer player) {
		long[] previous = this.previousBets.get(player.getUUID());
		if (previous == null || !this.bettingOpen(player)) {
			return;
		}
		this.takeBack(player.getUUID(), 0, RouletteBet.COUNT);
		for (int spot = 0; spot < RouletteBet.COUNT; spot++) {
			if (previous[spot] > 0 && !this.placeBet(player, spot, previous[spot])) {
				break;
			}
		}
		this.sync();
	}

	private boolean isAtTable(UUID id) {
		ServerPlayer player = this.findPlayer(id);
		return player != null && player.containerMenu instanceof MachineMenu menu && menu.machine() == this;
	}

	public void requestSpin(ServerPlayer player) {
		if (!this.bettingOpen(player)) {
			return;
		}
		if (!this.bets.containsKey(player.getUUID())) {
			this.refuse(player, Component.translatable("message.casinocraft.no_bets"));
			return;
		}
		this.ready.add(player.getUUID());
		this.play(ModSounds.BUTTON, 0.7F, 1);
		if (this.everybodyReady()) {
			this.startSpin(RANDOM.nextInt(RouletteWheel.POCKETS));
		} else if (this.countdown == NO_COUNTDOWN) {
			this.countdown = CasinoConfig.get().roulette.bettingSeconds * 20;
			this.sync();
		}
	}

	private boolean everybodyReady() {
		return this.bets.keySet().stream().allMatch(id -> this.ready.contains(id) || !this.isAtTable(id));
	}

	// --- spinning ----------------------------------------------------------------------------------------------------------

	void startSpin(int result) {
		this.number = result;
		this.pathSeed = RANDOM.nextLong();
		this.countdown = NO_COUNTDOWN;
		this.ready.clear();
		this.enter(Phase.SPINNING);
		this.play(ModSounds.NO_MORE_BETS, 0.9F, 1);
	}

	private void enter(Phase next) {
		this.phase = next;
		this.phaseTicks = 0;
		this.sync();
	}

	@Override
	public void serverTick(ServerLevel level) {
		switch (this.phase) {
			case BETTING -> {
				if (this.countdown == NO_COUNTDOWN) {
					return;
				}
				if (this.bets.isEmpty()) {
					this.countdown = NO_COUNTDOWN;
					this.sync();
				} else if (--this.countdown <= 0 || this.everybodyReady()) {
					this.startSpin(RANDOM.nextInt(RouletteWheel.POCKETS));
				}
			}
			case SPINNING -> {
				if (++this.phaseTicks >= BallPath.DURATION) {
					this.payWinners(true);
					this.enter(Phase.RESULT);
				} else {
					this.setChanged();
				}
			}
			case RESULT -> {
				if (++this.phaseTicks >= RESULT_TICKS) {
					this.bets.clear();
					this.enter(Phase.BETTING);
				}
			}
		}
	}

	private void payWinners(boolean effects) {
		this.history.addFirst(this.number);
		while (this.history.size() > HISTORY_SIZE) {
			this.history.removeLast();
		}
		boolean anyWin = false;
		boolean straightWin = false;
		this.previousBets.clear();
		for (Map.Entry<UUID, long[]> entry : this.bets.entrySet()) {
			UUID player = entry.getKey();
			long[] stakes = entry.getValue();
			long payout = RouletteBet.payout(stakes, this.number);
			PlayerAccount account = this.account(player);
			account.credit += payout;
			account.lastWin = payout;
			this.previousBets.put(player, stakes.clone());
			if (payout > 0) {
				anyWin = true;
				this.recordWin(player, payout, false);
			}
			if (stakes[this.number] > 0) {
				straightWin = true;
				ServerPlayer online = this.findPlayer(player);
				if (online != null) {
					CasinoAdvancements.grant(online, CasinoAdvancements.STRAIGHT_UP);
				}
			}
		}
		if (effects && anyWin) {
			this.play(straightWin ? ModSounds.WIN_BIG : ModSounds.WIN_SMALL, 0.9F, 1);
			if (straightWin) {
				this.burst(ParticleTypes.WAX_ON, this.at(WHEEL_U, 19, WHEEL_W), 30, 0.45, 1);
			}
		}
	}

	@Override
	protected void settleEverything() {
		if (this.phase == Phase.BETTING) {
			for (UUID player : List.copyOf(this.bets.keySet())) {
				this.takeBack(player, 0, RouletteBet.COUNT);
			}
		} else if (this.phase == Phase.SPINNING) {
			this.payWinners(false);
		}
		// During RESULT the bets have already been paid and are only shown.
		this.bets.clear();
		this.phase = Phase.BETTING;
	}

	/** Chips of a player who leaves without having asked for a spin go back to their credit. */
	@Override
	public void onMenuClosed(ServerPlayer player) {
		super.onMenuClosed(player);
		if (!this.isRemoved() && this.phase == Phase.BETTING && this.bets.containsKey(player.getUUID()) && !this.ready.contains(player.getUUID())) {
			this.takeBack(player.getUUID(), 0, RouletteBet.COUNT);
			this.sync();
		}
	}

	// --- interaction -------------------------------------------------------------------------------------------------------

	@Override
	public void use(ServerPlayer player, Footprint.Point hit) {
		if (hit.inside(37, 9, 46, 12.2) && hit.w() < 0.5 && this.credit(player.getUUID()) > 0) {
			this.cashOut(player);
		} else {
			this.open(player);
		}
	}

	@Override
	protected void handleGameAction(ServerPlayer player, MachineAction action, int a, int b) {
		UUID id = player.getUUID();
		switch (action) {
			case ROULETTE_PLACE -> {
				int[] chips = CasinoConfig.get().roulette.chips;
				if (b >= 0 && b < chips.length) {
					this.placeBet(player, a, chips[b]);
				}
			}
			case ROULETTE_REMOVE -> {
				if (RouletteBet.isValid(a) && this.bettingOpen(player)) {
					this.takeBack(id, a, a + 1);
					this.play(ModSounds.CHIP_PLACE, 0.6F, 0.8F);
					this.sync();
				}
			}
			case ROULETTE_CLEAR -> {
				if (this.bettingOpen(player)) {
					this.takeBack(id, 0, RouletteBet.COUNT);
					this.play(ModSounds.CHIP_PLACE, 0.6F, 0.75F);
					this.sync();
				}
			}
			case ROULETTE_REBET -> this.rebet(player);
			case ROULETTE_SPIN -> this.requestSpin(player);
			default -> {
			}
		}
	}

	@Override
	protected void writeGameData(PlayerAccount account, UUID player, long[] data) {
		long[] stakes = this.bets.get(player);
		data[MenuData.ROULETTE_TOTAL_BET] = stakes == null ? 0 : total(stakes);
		data[MenuData.ROULETTE_READY] = this.ready.contains(player) ? 1 : 0;
		data[MenuData.ROULETTE_CAN_REBET] = this.previousBets.containsKey(player) ? 1 : 0;
	}

	// --- shared state ------------------------------------------------------------------------------------------------------

	public Phase phase() {
		return this.phase;
	}

	/** Last number that was drawn; the running result while the ball is still moving. */
	public int number() {
		return this.number;
	}

	public List<Integer> history() {
		return this.history;
	}

	/** Stakes on the table by player. */
	public Map<UUID, long[]> bets() {
		return this.bets;
	}

	/** Seconds until the wheel spins, or -1 if no countdown is running. */
	public int countdownSeconds() {
		return this.countdown == NO_COUNTDOWN ? -1 : (this.countdown + 19) / 20;
	}

	public float phaseTime(float partialTick) {
		return this.phaseTicks + partialTick;
	}

	public BallPath.Sample ball(float partialTick) {
		return this.path.sample(this.phase == Phase.SPINNING ? this.phaseTime(partialTick) : BallPath.DURATION);
	}

	/** Clockwise angle of the rotor as seen from above. */
	public double rotorAngle(float partialTick) {
		return this.previousRotorAngle + (this.rotorAngle - this.previousRotorAngle) * partialTick;
	}

	@Override
	public void clientTick(Level level) {
		super.clientTick(level);
		double wantedSpeed = this.phase == Phase.SPINNING ? ROTOR_SPEED : this.phase == Phase.RESULT ? ROTOR_SPEED / 4 : 0;
		this.rotorSpeed += (wantedSpeed - this.rotorSpeed) * 0.04;
		this.previousRotorAngle = this.rotorAngle;
		this.rotorAngle += this.rotorSpeed;
		if (this.rotorAngle > 2 * Math.PI) {
			this.rotorAngle -= 2 * Math.PI;
			this.previousRotorAngle -= 2 * Math.PI;
		}
		this.phaseTicks++;
		if (this.countdown > 0) {
			this.countdown--;
		}
		if (this.phase == Phase.SPINNING) {
			float impact = BallPath.impact(this.phaseTicks - 1, this.phaseTicks);
			if (impact > 0) {
				Vec3 wheel = this.at(WHEEL_U, 15, WHEEL_W);
				level.playLocalSound(wheel.x, wheel.y, wheel.z, ModSounds.BALL_BOUNCE, SoundSource.BLOCKS, 0.75F * impact, 0.92F + level.getRandom().nextFloat() * 0.16F, false);
			}
		}
	}

	// --- persistence -------------------------------------------------------------------------------------------------------

	private static void writeBets(ValueOutput output, String key, Map<UUID, long[]> bets) {
		ValueOutput.ValueOutputList list = output.childrenList(key);
		bets.forEach((player, stakes) -> {
			// Pairs of spot and stake; the table limits keep every stake within an int.
			int[] pairs = new int[RouletteBet.COUNT * 2];
			int length = 0;
			for (int spot = 0; spot < RouletteBet.COUNT; spot++) {
				if (stakes[spot] > 0) {
					pairs[length++] = spot;
					pairs[length++] = (int) stakes[spot];
				}
			}
			ValueOutput child = list.addChild();
			child.store("player", UUIDUtil.CODEC, player);
			child.putIntArray("stakes", Arrays.copyOf(pairs, length));
		});
	}

	private static void readBets(ValueInput input, String key, Map<UUID, long[]> bets) {
		bets.clear();
		for (ValueInput child : input.childrenListOrEmpty(key)) {
			long[] stakes = new long[RouletteBet.COUNT];
			int[] pairs = child.getIntArray("stakes").orElse(new int[0]);
			for (int i = 0; i + 1 < pairs.length; i += 2) {
				if (RouletteBet.isValid(pairs[i])) {
					stakes[pairs[i]] = Math.max(pairs[i + 1], 0);
				}
			}
			child.read("player", UUIDUtil.CODEC).ifPresent(player -> bets.put(player, stakes));
		}
	}

	@Override
	protected void saveGame(ValueOutput output) {
		this.writePublic(output);
		writeBets(output, "previous_bets", this.previousBets);
	}

	@Override
	protected void loadGame(ValueInput input) {
		this.readPublic(input);
		readBets(input, "previous_bets", this.previousBets);
	}

	@Override
	protected void writePublic(ValueOutput output) {
		output.putInt("phase", this.phase.ordinal());
		output.putInt("phase_ticks", this.phaseTicks);
		output.putInt("countdown", this.countdown);
		output.putInt("number", this.number);
		output.putLong("path_seed", this.pathSeed);
		output.putIntArray("history", this.history.stream().mapToInt(Integer::intValue).toArray());
		writeBets(output, "bets", this.bets);
	}

	@Override
	protected void readPublic(ValueInput input) {
		this.phase = Phase.byId(input.getIntOr("phase", 0));
		this.phaseTicks = input.getIntOr("phase_ticks", 0);
		this.countdown = input.getIntOr("countdown", NO_COUNTDOWN);
		this.number = Math.clamp(input.getIntOr("number", 0), 0, RouletteWheel.POCKETS - 1);
		this.pathSeed = input.getLongOr("path_seed", 0);
		this.path = new BallPath(this.number, this.pathSeed);
		this.history.clear();
		for (int entry : input.getIntArray("history").orElse(new int[0])) {
			this.history.add(Math.clamp(entry, 0, RouletteWheel.POCKETS - 1));
		}
		readBets(input, "bets", this.bets);
	}
}
