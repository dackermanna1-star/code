package dev.arcadecraft.machine;

import dev.arcadecraft.sim.ArcadeSim;
import it.unimi.dsi.fastutil.ints.IntArrayFIFOQueue;
import java.util.UUID;

/**
 * A client's copy of a running game. The playing client feeds it live input; spectators replay the
 * inputs relayed by the server through {@link #pending()}.
 */
public final class SessionView {
	/** How long the result stays on the machine's display, in client ticks. */
	public static final int RESULT_TICKS = 160;

	private final int id;
	private final UUID player;
	private final String playerName;
	private final int option;
	private final ArcadeSim sim;
	private final boolean local;
	private final IntArrayFIFOQueue pending = new IntArrayFIFOQueue();
	private Result result;
	private int resultAge;

	/** Server-confirmed outcome. */
	public record Result(int score, int rank, int tickets) {
	}

	public SessionView(int id, UUID player, String playerName, int option, ArcadeSim sim, boolean local) {
		this.id = id;
		this.player = player;
		this.playerName = playerName;
		this.option = option;
		this.sim = sim;
		this.local = local;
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

	public int option() {
		return option;
	}

	public ArcadeSim sim() {
		return sim;
	}

	/** True on the client of the person playing. */
	public boolean local() {
		return local;
	}

	public IntArrayFIFOQueue pending() {
		return pending;
	}

	public Result result() {
		return result;
	}

	public void setResult(Result result) {
		this.result = result;
	}

	public int resultAge() {
		return resultAge;
	}

	/** Ages the result; returns true once it should be cleared from the display. */
	public boolean tickResult() {
		return result != null && ++resultAge > RESULT_TICKS;
	}
}
