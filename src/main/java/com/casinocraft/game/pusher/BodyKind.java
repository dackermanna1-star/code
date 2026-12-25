package com.casinocraft.game.pusher;

/** The physical objects that live on the coin pusher's playfield. Sizes are in blocks. */
public enum BodyKind {
	COIN(0.075, 0.022),
	/** Oversized gold token worth a configurable number of coins. */
	GOLD_TOKEN(0.095, 0.030),
	EMERALD(0.070, 0.070),
	DIAMOND(0.070, 0.070),
	/** Pays the progressive jackpot when it reaches the tray. */
	JACKPOT_TOKEN(0.105, 0.036);

	private static final BodyKind[] VALUES = values();
	public static final double MAX_RADIUS = 0.105;

	public final double radius;
	public final double thickness;

	BodyKind(double radius, double thickness) {
		this.radius = radius;
		this.thickness = thickness;
	}

	/** Lenient lookup used for data read from disk or the network. */
	public static BodyKind byId(int id) {
		return id >= 0 && id < VALUES.length ? VALUES[id] : COIN;
	}
}
