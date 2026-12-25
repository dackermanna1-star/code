package net.alicemod.client.rig;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Every animatable joint value of the rig. Rotations are degrees, translations are model units
 * (1/16 block). Signs are written from the character's point of view: "swing" and "bend" are
 * positive forwards, "out" is positive away from the body, whatever side the limb is on.
 */
public enum Channel {
	ROOT_X, ROOT_Y, ROOT_Z, ROOT_YAW, ROOT_PITCH,
	HIP_PITCH, HIP_YAW, HIP_ROLL,
	SPINE_PITCH, SPINE_YAW, SPINE_ROLL,
	HEAD_PITCH, HEAD_YAW, HEAD_ROLL,
	BREATH,
	SHRUG_R, ARM_R_SWING, ARM_R_OUT, ARM_R_TWIST, ELBOW_R, WRIST_R, WRIST_R_ROLL, FINGERS_R, INDEX_R, THUMB_R,
	SHRUG_L, ARM_L_SWING, ARM_L_OUT, ARM_L_TWIST, ELBOW_L, WRIST_L, WRIST_L_ROLL, FINGERS_L, INDEX_L, THUMB_L,
	LEG_R_SWING, LEG_R_OUT, LEG_R_TWIST, KNEE_R, FOOT_R,
	LEG_L_SWING, LEG_L_OUT, LEG_L_TWIST, KNEE_L, FOOT_L;

	public static final int COUNT = values().length;
	private static final Map<String, List<Channel>> BY_NAME = new HashMap<>();

	static {
		for (Channel channel : values()) {
			String name = channel.name().toLowerCase(Locale.ROOT);
			BY_NAME.put(name, List.of(channel));
			int side = name.indexOf("_r_");
			String both = side > 0 ? name.substring(0, side) + name.substring(side + 2) : name.endsWith("_r") ? name.substring(0, name.length() - 2) : null;
			if (both != null) {
				Channel left = valueOf((side > 0 ? name.replace("_r_", "_l_") : both + "_l").toUpperCase(Locale.ROOT));
				BY_NAME.put(both, List.of(channel, left));
			}
		}
	}

	/** Looks up a channel by its lower-case name; leaving out the side ("arm_out") gives both. */
	public static List<Channel> resolve(String name) {
		return BY_NAME.getOrDefault(name, List.of());
	}
}
