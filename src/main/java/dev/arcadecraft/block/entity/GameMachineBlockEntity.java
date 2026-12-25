package dev.arcadecraft.block.entity;

import dev.arcadecraft.ArcadeCraft;
import dev.arcadecraft.config.ArcadeConfig;
import dev.arcadecraft.data.ArcadeSavedData;
import dev.arcadecraft.machine.GameSession;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.menu.OperatorMenu;
import dev.arcadecraft.network.ArcadeNetworking;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.registry.ModItems;
import dev.arcadecraft.registry.ModSounds;
import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import it.unimi.dsi.fastutil.ints.IntList;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.UUIDUtil;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;

/** A machine with a game: seats one player at a time, runs the authoritative session and pays tickets. */
public abstract class GameMachineBlockEntity extends MachineBlockEntity {
	private static final int INPUT_TIMEOUT_MILLIS = 15_000;
	private static final double LEAVE_DISTANCE = 9;
	private static final double TICKET_PICKUP_DISTANCE = 16;
	private static final int TICKS_PER_TICKET = 2;
	private static final int ATTRACT_INTERVAL = 900;
	private static final int ATTRACT_RANGE = 10;

	private @Nullable UUID occupant;
	private @Nullable GameSession session;
	/** The operator currently servicing the machine, if any. */
	private @Nullable OperatorMenu service;
	private int payout;
	private @Nullable UUID payoutOwner;

	// Client-side state.
	private int activeSession;
	private @Nullable SessionView view;
	private int stripLength;

	protected GameMachineBlockEntity(BlockEntityType<?> type, BlockPos pos, BlockState state) {
		super(type, pos, state);
	}

	// --- what each game defines ---

	/** Config key used for ticket rates. */
	public abstract String gameId(int option);

	/** Leaderboard for an option, or null when the machine keeps no scores. */
	public abstract @Nullable String boardId(int option, Difficulty difficulty);

	public abstract int optionCount();

	/** Creates the simulation; called on both sides with identical arguments. */
	public abstract ArcadeSim createSim(long seed, int option, Difficulty difficulty, List<PrizePit.Prize> prizes);

	/** Machine-space position of the ticket slot in pixels. */
	public abstract double[] ticketSlot();

	/** Last chance to refuse a game before the player is charged; returns a message key or null. */
	protected @Nullable String refusal() {
		return null;
	}

	protected List<PrizePit.Prize> initialPrizes() {
		return List.of();
	}

	/** Called while the simulation waits for a server decision. */
	protected void resolveStall(GameSession session) {
	}

	/** Called after the last frame, before the result is announced. */
	protected void onSessionFinished(ServerLevel level, GameSession session) {
	}

	// --- seating ---

	@Override
	public void interact(ServerPlayer player) {
		if (session != null && !session.player().equals(player.getUUID())) {
			deny(player, "message.arcadecraft.occupied", session.playerName());
			return;
		}
		if (service != null) {
			deny(player, "message.arcadecraft.in_service");
			return;
		}
		occupant = player.getUUID();
		play(ModSounds.BUTTON_CLICK, 0.6F, 1);
		ArcadeNetworking.send(player, new Payloads.OpenMachine(worldPosition));
	}

	@Override
	public void openOperatorPanel(ServerPlayer player) {
		if (!canOperate(player)) {
			deny(player, "message.arcadecraft.not_operator");
		} else if (session != null || service != null) {
			deny(player, "message.arcadecraft.busy");
		} else {
			OperatorMenu.open(player, this);
		}
	}

	public final void setService(@Nullable OperatorMenu menu) {
		service = menu;
	}

	public final @Nullable OperatorMenu service() {
		return service;
	}

	public final @Nullable GameSession session() {
		return session;
	}

	public final void leave(ServerPlayer player) {
		if (session != null && session.player().equals(player.getUUID())) {
			finishSession(session);
		}
		if (player.getUUID().equals(occupant)) {
			occupant = null;
		}
	}

	// --- playing ---

	public final void startGame(ServerPlayer player, int option) {
		if (session != null || service != null || !player.getUUID().equals(occupant) || option < 0 || option >= optionCount()) {
			return;
		}
		String refusal = refusal();
		if (refusal != null) {
			deny(player, refusal);
			return;
		}
		if (!charge(player)) {
			deny(player, "message.arcadecraft.need_tokens", price());
			return;
		}
		var random = player.getRandom();
		long seed = random.nextLong();
		List<PrizePit.Prize> prizes = initialPrizes();
		session = new GameSession(1 + random.nextInt(Integer.MAX_VALUE - 1), player.getUUID(), player.getGameProfile().name(), seed, option,
				difficulty(), createSim(seed, option, difficulty(), prizes), prizes);
		countPlay();
		play(ModSounds.GAME_START, 0.7F, 1);
		ArcadeNetworking.broadcast(this, startPayload(session), null);
		sync();
	}

	private Payloads.SessionStart startPayload(GameSession session) {
		return new Payloads.SessionStart(worldPosition, session.id(), session.player(), session.playerName(), session.seed(), session.option(),
				session.difficulty().ordinal(), session.verdict(), session.initialPrizes(), session.history());
	}

	public final void sendSessionTo(ServerPlayer player) {
		if (session != null) {
			ArcadeNetworking.send(player, startPayload(session));
		}
	}

	public final void receiveInput(ServerPlayer player, int id, int firstFrame, IntList frames) {
		GameSession current = session;
		if (current == null || current.id() != id || !current.player().equals(player.getUUID()) || frames.isEmpty()) {
			return;
		}
		if (!current.accepts(firstFrame, frames.size())) {
			ArcadeCraft.LOGGER.warn("Ending arcade game of {} at {}: input frame {} (+{}) does not follow {}", current.playerName(), worldPosition,
					firstFrame, frames.size(), current.history().size());
			finishSession(current);
			return;
		}
		ArcadeNetworking.broadcast(this, new Payloads.SessionInput(worldPosition, id, firstFrame, frames), player);
		ArcadeSim sim = current.sim();
		for (int i = 0; i < frames.size() && !sim.isOver(); i++) {
			current.record(frames.getInt(i));
			sim.step(frames.getInt(i));
			if (sim.stalled()) {
				resolveStall(current);
			}
		}
		sim.drainEvents();
		if (sim.isOver()) {
			finishSession(current);
		}
	}

	private void finishSession(GameSession finished) {
		session = null;
		if (!(level instanceof ServerLevel serverLevel)) {
			return;
		}
		onSessionFinished(serverLevel, finished);
		int score = finished.sim().score();
		int rank = 0;
		int tickets = 0;
		String board = boardId(finished.option(), finished.difficulty());
		if (board != null) {
			ArcadeConfig config = ArcadeConfig.get();
			ArcadeSavedData data = ArcadeSavedData.get(serverLevel.getServer());
			rank = data.submit(board, finished.player(), finished.playerName(), score);
			tickets = config.ticketsFor(gameId(finished.option()), score, finished.difficulty());
			if (rank == 1) {
				tickets += config.general.recordBonusTickets;
				play(ModSounds.FANFARE, 0.8F, 1);
			}
			if (rank > 0) {
				ArcadeNetworking.broadcastLeaderboard(serverLevel.getServer(), board);
			}
		}
		payTickets(finished.player(), tickets);
		ArcadeNetworking.broadcast(this, new Payloads.SessionEnd(worldPosition, finished.id(), score, rank, tickets), null);
		sync();
	}

	// --- tickets ---

	/** Prints tickets for a player. Tickets still hanging out of the slot are never lost. */
	public final void payTickets(UUID player, int tickets) {
		if (tickets <= 0) {
			return;
		}
		if (stripLength > 0 && !player.equals(payoutOwner)) {
			// Somebody else's strip is still printing; tear it off for them first.
			deliverTickets(stripLength);
			stripLength = 0;
			payout = 0;
		}
		payoutOwner = player;
		payout += tickets;
		stripLength += tickets;
		countTickets(tickets);
	}

	private void deliverTickets(int amount) {
		if (!(level instanceof ServerLevel serverLevel) || amount <= 0) {
			return;
		}
		ServerPlayer player = payoutOwner == null ? null : serverLevel.getServer().getPlayerList().getPlayer(payoutOwner);
		if (player != null && player.isAlive() && player.level() == level && worldPosition.closerToCenterThan(player.position(), TICKET_PICKUP_DISTANCE)) {
			give(player, ModItems.ARCADE_TICKET, amount);
		} else {
			double[] slot = ticketSlot();
			for (int left = amount; left > 0; left -= 64) {
				eject(new ItemStack(ModItems.ARCADE_TICKET, Math.min(64, left)), slot[0], slot[1], null);
			}
		}
		play(ModSounds.TICKET_TEAR, 0.7F, 1);
	}

	/** Tickets still to be printed. */
	public final int payout() {
		return payout;
	}

	/** Tickets hanging out of the slot, for the renderer. */
	public final int printedTickets() {
		return stripLength - payout;
	}

	// --- ticking ---

	@Override
	public void serverTick(ServerLevel level) {
		super.serverTick(level);
		if (session != null && (session.millisSinceInput() > INPUT_TIMEOUT_MILLIS || isAway(level, session.player()))) {
			finishSession(session);
		}
		if (occupant != null && age % 20 == 0 && isAway(level, occupant)) {
			occupant = null;
		}
		if (payout > 0 && age % TICKS_PER_TICKET == 0) {
			play(ModSounds.TICKET_PRINT, 0.5F, 0.95F + level.getRandom().nextFloat() * 0.1F);
			if (--payout == 0) {
				deliverTickets(stripLength);
				stripLength = 0;
				payoutOwner = null;
				sync();
			}
			setChanged();
		}
		if (session == null && occupant == null && ArcadeConfig.get().general.attractSounds && level.getRandom().nextInt(ATTRACT_INTERVAL) == 0
				&& level.hasNearbyAlivePlayer(worldPosition.getX(), worldPosition.getY(), worldPosition.getZ(), ATTRACT_RANGE)) {
			play(ModSounds.ATTRACT, 0.3F, 1);
		}
	}

	private boolean isAway(ServerLevel level, UUID id) {
		ServerPlayer player = level.getServer().getPlayerList().getPlayer(id);
		return player == null || !player.isAlive() || player.level() != level || !worldPosition.closerToCenterThan(player.position(), LEAVE_DISTANCE);
	}

	@Override
	public void clientTick() {
		super.clientTick();
		if (payout > 0 && age % TICKS_PER_TICKET == 0) {
			payout--;
		}
		if (view != null && view.tickResult()) {
			view = null;
		}
	}

	// --- client view ---

	/** The game being shown on this client, including a finished one whose result is still on display. */
	public final @Nullable SessionView view() {
		return view;
	}

	public final void setView(@Nullable SessionView view) {
		this.view = view;
	}

	/** Session id the server reports as running, or 0. Used to notice games already in progress. */
	public final int activeSession() {
		return activeSession;
	}

	// --- persistence ---

	@Override
	protected void saveAdditional(ValueOutput output) {
		super.saveAdditional(output);
		output.putInt("Payout", stripLength);
		output.storeNullable("PayoutOwner", UUIDUtil.CODEC, payoutOwner);
	}

	@Override
	protected void saveForClient(ValueOutput output) {
		super.saveForClient(output);
		output.putInt("Session", session == null ? 0 : session.id());
		output.putInt("Payout", stripLength);
		output.putInt("Printed", stripLength - payout);
	}

	@Override
	protected void loadAdditional(ValueInput input) {
		super.loadAdditional(input);
		stripLength = Math.max(0, input.getIntOr("Payout", 0));
		payout = Math.max(0, stripLength - input.getIntOr("Printed", 0));
		payoutOwner = input.read("PayoutOwner", UUIDUtil.CODEC).orElse(null);
		activeSession = input.getIntOr("Session", 0);
	}

	@Override
	protected void dropContents(ServerLevel level) {
		if (session != null) {
			finishSession(session);
		}
		super.dropContents(level);
		for (int left = stripLength; left > 0; left -= 64) {
			Block.popResource(level, worldPosition, new ItemStack(ModItems.ARCADE_TICKET, Math.min(64, left)));
		}
		stripLength = 0;
		payout = 0;
	}
}
