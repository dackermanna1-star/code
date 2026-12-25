package dev.arcadecraft.machine;

import dev.arcadecraft.sim.ArcadeSim;
import dev.arcadecraft.sim.Difficulty;
import dev.arcadecraft.sim.PrizePit;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import it.unimi.dsi.fastutil.ints.IntList;
import java.util.List;
import java.util.UUID;
import net.minecraft.util.Util;

/** A game in progress on the server: the authoritative simulation plus the inputs that produced it. */
public final class GameSession {
	/** Hard limit of one hour per game; it also bounds the history sent to late spectators. */
	public static final int MAX_FRAMES = 60 * 60 * ArcadeSim.FRAMES_PER_SECOND;
	public static final int NO_VERDICT = Integer.MIN_VALUE;
	/** Frames a client may be ahead of real time, to absorb network jitter. */
	private static final int BURST_FRAMES = 150;

	private final int id;
	private final UUID player;
	private final String playerName;
	private final long seed;
	private final int option;
	private final Difficulty difficulty;
	private final ArcadeSim sim;
	private final List<PrizePit.Prize> initialPrizes;
	private final IntArrayList history = new IntArrayList();
	private final long startedAt = Util.getMillis();
	private long lastInputAt = startedAt;
	private int verdict = NO_VERDICT;

	public GameSession(int id, UUID player, String playerName, long seed, int option, Difficulty difficulty, ArcadeSim sim, List<PrizePit.Prize> initialPrizes) {
		this.id = id;
		this.player = player;
		this.playerName = playerName;
		this.seed = seed;
		this.option = option;
		this.difficulty = difficulty;
		this.sim = sim;
		this.initialPrizes = initialPrizes;
	}

	/** True when a batch continues the recorded history and is not faster than real time allows. */
	public boolean accepts(int firstFrame, int count) {
		long allowed = (Util.getMillis() - startedAt) * ArcadeSim.FRAMES_PER_SECOND / 1000 + BURST_FRAMES;
		return firstFrame == history.size() && history.size() + count <= Math.min(allowed, MAX_FRAMES);
	}

	public void record(int input) {
		history.add(input);
		lastInputAt = Util.getMillis();
	}

	public long millisSinceInput() {
		return Util.getMillis() - lastInputAt;
	}

	public int id() {
		return id;
	}

	public UUID player() {
		return player;
	}

	public String playerName() {
		return playerName;
	}

	public long seed() {
		return seed;
	}

	public int option() {
		return option;
	}

	public Difficulty difficulty() {
		return difficulty;
	}

	public ArcadeSim sim() {
		return sim;
	}

	public List<PrizePit.Prize> initialPrizes() {
		return initialPrizes;
	}

	public IntList history() {
		return history;
	}

	public int verdict() {
		return verdict;
	}

	public void setVerdict(int verdict) {
		this.verdict = verdict;
	}
}
