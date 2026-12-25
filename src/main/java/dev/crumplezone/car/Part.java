package dev.crumplezone.car;

/** Detachable pieces of a car. Each owns a set of nodes that its share of the visual mesh follows. */
public enum Part {
	SHELL, HOOD, TRUNK, DOOR_FL, DOOR_FR, DOOR_RL, DOOR_RR, BUMPER_F, BUMPER_R, ENGINE, WHEEL_FL, WHEEL_FR, WHEEL_RL, WHEEL_RR;

	public static final Part[] VALUES = values();

	public static Part door(boolean front, boolean left) {
		return front ? left ? DOOR_FL : DOOR_FR : left ? DOOR_RL : DOOR_RR;
	}
}
