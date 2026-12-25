package dev.arcadecraft.sim.cabinet;

import dev.arcadecraft.sim.Difficulty;

/** The game roster of the arcade cabinet. */
public enum CabinetGame {
	VOID_RAIDERS("void_raiders", "VOID RAIDERS", "A/D MOVE   SPACE FIRE", 0xFFB060FF, VoidRaiders::new),
	BRICK_BLASTER("brick_blaster", "BRICK BLASTER", "A/D MOVE   SPACE LAUNCH", 0xFFFF7840, BrickBlaster::new),
	CREEPER_CRAWL("creeper_crawl", "CREEPER CRAWL", "WASD STEER", 0xFF60E060, CreeperCrawl::new),
	MINECART_DASH("minecart_dash", "MINECART DASH", "SPACE JUMP   S DUCK", 0xFFFFD040, MinecartDash::new);

	private static final CabinetGame[] VALUES = values();

	private final String id;
	private final String title;
	private final String controls;
	private final int color;
	private final Factory factory;

	CabinetGame(String id, String title, String controls, int color, Factory factory) {
		this.id = id;
		this.title = title;
		this.controls = controls;
		this.color = color;
		this.factory = factory;
	}

	public String id() {
		return id;
	}

	public String title() {
		return title;
	}

	public String controls() {
		return controls;
	}

	public int color() {
		return color;
	}

	public MiniGame create(long seed, GameMode mode, Difficulty difficulty) {
		return factory.create(seed, mode, difficulty);
	}

	public static int count() {
		return VALUES.length;
	}

	public static CabinetGame byIndex(int index) {
		return VALUES[Math.floorMod(index, VALUES.length)];
	}

	@FunctionalInterface
	private interface Factory {
		MiniGame create(long seed, GameMode mode, Difficulty difficulty);
	}
}
