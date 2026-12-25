package dev.fullstop;

/** Body animations, shared so the server can broadcast them. Order is the wire format. */
public enum Anim {
	NONE, JAB, CHARGE, PERIOD_STRIKE, BARRAGE, BARRAGE_FINISH, LEAP, DIVE, SLAM_LAND, DASH, COMMA, STORY_WINDUP, STORY_STRIKE, TRANSFORM, REVERT, LAND;

	public static final Anim[] ALL = values();
}
