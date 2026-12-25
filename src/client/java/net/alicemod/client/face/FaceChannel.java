package net.alicemod.client.face;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The controls of the facial rig. {@code *_R} is her right side. Names ending in a side can be
 * addressed together in the expression file by leaving the side off ("brow_in" moves both).
 */
public enum FaceChannel {
	/** Inner brow height. Positive raises. */
	BROW_IN_R, BROW_IN_L,
	/** Outer brow height. */
	BROW_OUT_R, BROW_OUT_L,
	/** Extra curvature in the middle of both brows. */
	BROW_ARCH,
	/** Upper lid opening: 0 closed, 1 relaxed, above 1 widened. */
	LID_R, LID_L,
	/** Tilts the upper lids: positive lowers the inner corner (anger), negative the outer (sorrow). */
	LID_SLANT,
	/** Raises the lower lids, as in a real smile. */
	SQUINT,
	/** Pupil size multiplier. */
	PUPIL,
	/** Direction the eyes point, -1..1. Positive X is her left, positive Y is up. */
	GAZE_X, GAZE_Y,
	/** How far each corner of the mouth is lifted. */
	SMILE_R, SMILE_L,
	MOUTH_WIDTH, MOUTH_OPEN,
	/** Pulls the mouth into an "o". */
	MOUTH_ROUND,
	/** Sideways and vertical shift of the whole mouth. */
	MOUTH_X, MOUTH_Y,
	/** Wavers the lip line, for nervousness. */
	MOUTH_WAVE,
	/** Shows the upper teeth, 0..1. */
	TEETH,
	/** Presses the lips thin. */
	LIP_PRESS,
	/** Lifts the cheeks. */
	CHEEK,
	BLUSH,
	/** Watery eyes. */
	TEARS;

	public static final int COUNT = values().length;
	private static final Map<String, List<FaceChannel>> BY_NAME = new HashMap<>();

	static {
		for (FaceChannel channel : values()) {
			String name = channel.name().toLowerCase(Locale.ROOT);
			BY_NAME.put(name, List.of(channel));
			if (name.endsWith("_r")) {
				BY_NAME.put(name.substring(0, name.length() - 2), List.of(channel, valueOf(channel.name().replaceAll("_R$", "_L"))));
			}
		}
	}

	public static List<FaceChannel> byName(String name) {
		return BY_NAME.getOrDefault(name, List.of());
	}
}
