package dev.arcadecraft.client.game;

import dev.arcadecraft.block.entity.GameMachineBlockEntity;
import dev.arcadecraft.client.camera.FocusCamera;
import dev.arcadecraft.client.screen.MachineScreen;
import dev.arcadecraft.machine.GameSession;
import dev.arcadecraft.machine.SessionView;
import dev.arcadecraft.network.Payloads;
import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.ClawSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.SimEvent;
import it.unimi.dsi.fastutil.ints.IntArrayFIFOQueue;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import it.unimi.dsi.fastutil.ints.IntList;
import it.unimi.dsi.fastutil.ints.IntOpenHashSet;
import it.unimi.dsi.fastutil.ints.IntSet;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Util;
import org.jspecify.annotations.Nullable;

/**
 * Runs every game visible on this client. The player's own game consumes live input at 60 frames per
 * second and streams it to the server; other games replay the inputs the server relays.
 */
public final class ClientSessions {
	private static final long FRAME_NANOS = 1_000_000_000L / ArcadeSim.FRAMES_PER_SECOND;
	/** A hitch slows the game down instead of skipping ahead by more than this. */
	private static final int MAX_FRAMES_PER_RENDER = 12;
	/** Spectators run slightly behind so that network jitter does not show. */
	private static final int SPECTATOR_BUFFER = 8;
	private static final int SPECTATOR_LAG_LIMIT = 90;

	private static final Map<GameMachineBlockEntity, ActiveGame> GAMES = new IdentityHashMap<>();
	private static final IntSet REQUESTED = new IntOpenHashSet();
	private static final IntArrayList OUTGOING = new IntArrayList();
	private static int outgoingStart;
	private static long clock;
	private static int dueFrames;

	private static final class ActiveGame {
		private final SessionView view;
		private final List<Popup> popups = new ArrayList<>();
		private int verdict = GameSession.NO_VERDICT;

		private ActiveGame(SessionView view) {
			this.view = view;
		}
	}

	private ClientSessions() {
	}

	/** Simulation frames that fit into the current rendered frame. */
	public static int dueFrames() {
		return dueFrames;
	}

	public static void advanceFrame() {
		long now = Util.getNanos();
		dueFrames = (int) ((now - clock) / FRAME_NANOS);
		clock += dueFrames * FRAME_NANOS;
		if (dueFrames > MAX_FRAMES_PER_RENDER || dueFrames < 0) {
			dueFrames = MAX_FRAMES_PER_RENDER;
			clock = now;
		}
		if (dueFrames > 0) {
			GAMES.entrySet().removeIf(entry -> entry.getKey().isRemoved() || entry.getKey().view() != entry.getValue().view);
			GAMES.forEach(ClientSessions::advance);
		}
		long millis = Util.getMillis();
		GAMES.values().forEach(game -> game.popups.removeIf(popup -> popup.age(millis) >= 1));
	}

	private static void advance(GameMachineBlockEntity machine, ActiveGame game) {
		SessionView view = game.view;
		if (view.result() != null) {
			return;
		}
		ArcadeSim sim = view.sim();
		if (view.local()) {
			if (Minecraft.getInstance().screen instanceof MachineScreen<?> screen && screen.machine() == machine) {
				for (int i = 0; i < dueFrames && !sim.isOver() && !blocked(game); i++) {
					int input = screen.pollInput();
					sim.step(input);
					OUTGOING.add(input);
				}
				if (sim.isOver()) {
					flush();
				}
			}
		} else {
			IntArrayFIFOQueue pending = view.pending();
			int frames = pending.size() > SPECTATOR_LAG_LIMIT ? pending.size() - SPECTATOR_BUFFER
					: pending.size() > SPECTATOR_BUFFER * 3 ? dueFrames + 1 : dueFrames;
			for (int i = 0; i < frames && !pending.isEmpty() && !blocked(game); i++) {
				sim.step(pending.dequeueInt());
			}
		}
		for (SimEvent event : sim.drainEvents()) {
			CueEffects.play(machine, view, event, game.popups);
		}
	}

	/** Delivers a pending claw verdict; returns true while the game has to wait for one. */
	private static boolean blocked(ActiveGame game) {
		ArcadeSim sim = game.view.sim();
		if (sim.stalled() && sim instanceof ClawSim claw && game.verdict != GameSession.NO_VERDICT) {
			claw.resolveGrip(game.verdict);
		}
		return sim.stalled();
	}

	/** Sends buffered input. Called every client tick, so packets carry about three frames. */
	public static void flush() {
		if (OUTGOING.isEmpty()) {
			return;
		}
		for (Map.Entry<GameMachineBlockEntity, ActiveGame> entry : GAMES.entrySet()) {
			SessionView view = entry.getValue().view;
			if (view.local() && view.result() == null) {
				for (int from = 0; from < OUTGOING.size(); from += Payloads.MAX_INPUT_BATCH) {
					IntList batch = new IntArrayList(OUTGOING.subList(from, Math.min(OUTGOING.size(), from + Payloads.MAX_INPUT_BATCH)));
					ClientPlayNetworking.send(new Payloads.GameInput(entry.getKey().getBlockPos(), view.id(), outgoingStart + from, batch));
				}
				outgoingStart += OUTGOING.size();
			}
		}
		OUTGOING.clear();
	}

	public static List<Popup> popups(GameMachineBlockEntity machine) {
		ActiveGame game = GAMES.get(machine);
		return game == null ? List.of() : game.popups;
	}

	/** Asks the server for a game that was already running when the machine came into view. */
	public static void watch(GameMachineBlockEntity machine) {
		int active = machine.activeSession();
		if (active != 0 && (machine.view() == null || machine.view().id() != active) && REQUESTED.add(active)) {
			ClientPlayNetworking.send(new Payloads.RequestSession(machine.getBlockPos()));
		}
	}

	// --- packets ---

	private static @Nullable GameMachineBlockEntity machineAt(BlockPos pos) {
		Minecraft minecraft = Minecraft.getInstance();
		return minecraft.level != null && minecraft.level.getBlockEntity(pos) instanceof GameMachineBlockEntity machine ? machine : null;
	}

	private static @Nullable ActiveGame gameAt(BlockPos pos, int session) {
		GameMachineBlockEntity machine = machineAt(pos);
		ActiveGame game = machine == null ? null : GAMES.get(machine);
		return game != null && game.view.id() == session ? game : null;
	}

	public static void start(Payloads.SessionStart payload) {
		GameMachineBlockEntity machine = machineAt(payload.pos());
		if (machine == null || machine.view() != null && machine.view().id() == payload.session()) {
			return;
		}
		UUID self = Minecraft.getInstance().player.getUUID();
		ArcadeSim sim = machine.createSim(payload.seed(), payload.option(), Difficulty.byIndex(payload.difficulty()), payload.prizes());
		// A game with history that is ours was left behind by a reconnect; only watch it end.
		boolean local = payload.player().equals(self) && payload.history().isEmpty();
		SessionView view = new SessionView(payload.session(), payload.player(), payload.playerName(), payload.option(), sim, local);
		ActiveGame game = new ActiveGame(view);
		game.verdict = payload.verdict();
		for (int i = 0; i < payload.history().size() && !blocked(game); i++) {
			sim.step(payload.history().getInt(i));
		}
		sim.drainEvents();
		machine.setView(view);
		GAMES.put(machine, game);
		if (local) {
			OUTGOING.clear();
			outgoingStart = 0;
		}
	}

	public static void input(Payloads.SessionInput payload) {
		ActiveGame game = gameAt(payload.pos(), payload.session());
		if (game != null && !game.view.local() && payload.firstFrame() == game.view.sim().frame() + game.view.pending().size()) {
			payload.frames().forEach(game.view.pending()::enqueue);
		}
	}

	public static void verdict(Payloads.ClawVerdict payload) {
		ActiveGame game = gameAt(payload.pos(), payload.session());
		if (game != null) {
			game.verdict = payload.slipFrame();
		}
	}

	public static void end(Payloads.SessionEnd payload) {
		ActiveGame game = gameAt(payload.pos(), payload.session());
		if (game == null) {
			return;
		}
		SessionView.Result result = new SessionView.Result(payload.score(), payload.rank(), payload.tickets());
		game.view.setResult(result);
		if (game.view.local()) {
			OUTGOING.clear();
			if (Minecraft.getInstance().screen instanceof MachineScreen<?> screen && screen.machine().getBlockPos().equals(payload.pos())) {
				screen.showResult(result);
			}
		}
	}

	public static void open(BlockPos pos) {
		GameMachineBlockEntity machine = machineAt(pos);
		if (machine != null) {
			Minecraft.getInstance().setScreen(MachineScreen.create(machine));
		}
	}

	/** Forgets everything when leaving a world. */
	public static void clear() {
		GAMES.clear();
		REQUESTED.clear();
		OUTGOING.clear();
		HighScores.clear();
		FocusCamera.reset();
	}
}
