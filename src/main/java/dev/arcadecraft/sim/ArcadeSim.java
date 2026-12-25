package dev.arcadecraft.sim;

import java.util.ArrayList;
import java.util.List;

/**
 * Deterministic fixed-step game simulation.
 *
 * <p>The same class runs on the playing client (for instant response), on the server (which owns the
 * score) and on spectating clients. Implementations must only depend on the constructor arguments and
 * the inputs passed to {@link #step(int)}; transcendental maths must go through {@link StrictMath}.
 */
public abstract class ArcadeSim {
	public static final int FRAMES_PER_SECOND = 60;
	private static final int MAX_PENDING_EVENTS = 64;

	private final List<SimEvent> events = new ArrayList<>();
	private int frame;
	private int score;
	private boolean over;
	private int previousInput;

	/** Advances one frame. Does nothing once the game is over or while {@link #stalled()}. */
	public final void step(int input) {
		if (over || stalled()) {
			return;
		}
		update(input, input & ~previousInput);
		previousInput = SimInput.buttons(input);
		frame++;
	}

	/**
	 * @param input   the full packed input
	 * @param pressed buttons that went down this frame (only meaningful for button bits)
	 */
	protected abstract void update(int input, int pressed);

	/** True while the simulation waits for a server decision and cannot consume input. */
	public boolean stalled() {
		return false;
	}

	/** Buttons held during the last frame, for animating the machine's controls. */
	public final int heldButtons() {
		return previousInput;
	}

	public final int frame() {
		return frame;
	}

	public final int score() {
		return score;
	}

	public final boolean isOver() {
		return over;
	}

	protected final void addScore(int points) {
		score = Math.max(0, score + points);
	}

	protected final void finish() {
		over = true;
	}

	protected final void emit(Cue cue) {
		emit(cue, 0, 0, 0, 0);
	}

	protected final void emit(Cue cue, float x, float y, float z, int value) {
		if (events.size() < MAX_PENDING_EVENTS) {
			events.add(new SimEvent(cue, x, y, z, value));
		}
	}

	/** Returns and clears the cues raised since the last call. */
	public final List<SimEvent> drainEvents() {
		if (events.isEmpty()) {
			return List.of();
		}
		List<SimEvent> copy = List.copyOf(events);
		events.clear();
		return copy;
	}
}
