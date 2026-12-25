package dev.fullstop;

/** One-shot effects the server asks nearby clients to stage. Order is the wire format. */
public enum Fx {
	/** direct one-punch kill */
	KILL,
	/** a hit that failed to matter */
	DEFLECT,
	PERIOD_RELEASE, TUNNEL_FRONT, TUNNEL_END,
	ELLIPSIS_HIT, DOT,
	DASH, DASH_CUT,
	LEAP, LAND, SLAM, SONIC_BOOM,
	STORY_WINDUP, STORY_RELEASE, STORY_END,
	TRANSFORM, REVERT,
	BOSS_ROAR, BOSS_SLAM, BOSS_STEP, BOSS_BREAKING, BOSS_DEATH,
	/** a launched body hitting scenery */
	CORPSE_IMPACT;

	public static final Fx[] ALL = values();
}
