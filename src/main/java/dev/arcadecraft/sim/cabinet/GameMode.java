package dev.arcadecraft.sim.cabinet;

/** Rule set applied to any cabinet game. */
public enum GameMode {
	CLASSIC("classic", "CLASSIC", "3 LIVES"),
	TURBO("turbo", "TURBO", "FASTER. SCORE X1.5"),
	TIME_ATTACK("time_attack", "TIME ATTACK", "90 SECONDS. NO LIMIT");

	public static final int TIME_ATTACK_FRAMES = 90 * 60;
	private static final GameMode[] VALUES = values();

	private final String id;
	private final String title;
	private final String blurb;

	GameMode(String id, String title, String blurb) {
		this.id = id;
		this.title = title;
		this.blurb = blurb;
	}

	public String id() {
		return id;
	}

	public String title() {
		return title;
	}

	public String blurb() {
		return blurb;
	}

	public static int count() {
		return VALUES.length;
	}

	public static GameMode byIndex(int index) {
		return VALUES[Math.floorMod(index, VALUES.length)];
	}
}
