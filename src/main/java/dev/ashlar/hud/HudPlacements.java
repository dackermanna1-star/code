package dev.ashlar.hud;

import java.util.EnumMap;
import java.util.Map;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonPrimitive;
import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import net.minecraft.util.Mth;

/**
 * Where the player wants each HUD part, and the arithmetic that turns this into screen positions.
 *
 * <p>Parts the player has not moved follow the default layout, in which the health and hunger bars
 * dock to the hotbar and therefore move along with it. Every position is clamped to the screen, so
 * no window size or GUI scale can push information out of view.
 */
public final class HudPlacements {
	public static final float MIN_SCALE = 0.5F;
	public static final float MAX_SCALE = 2.0F;

	public static final int HOTBAR_WIDTH = 188;
	public static final int HOTBAR_HEIGHT = 35;
	public static final int VITALS_WIDTH = 81;
	public static final int VITALS_HEIGHT = 19;
	/** Height of the row that the level number shares with the health and hunger bars. */
	static final int VITALS_ROW = 9;

	private static final int MARGIN = 3;
	private static final int HOTBAR_MARGIN = 4;

	/** The player's wishes for one part; without an anchor the default position applies. */
	public static final class Placement {
		private @Nullable Anchor anchor;
		private float x;
		private float y;
		private float scale = 1.0F;
		private boolean visible = true;

		public boolean visible() {
			return this.visible;
		}

		public float scale() {
			return this.scale;
		}

		public @Nullable Anchor anchor() {
			return this.anchor;
		}

		public boolean isDefault() {
			return this.anchor == null && this.scale == 1.0F && this.visible;
		}
	}

	private static final Map<HudPart, Placement> PLACEMENTS = new EnumMap<>(HudPart.class);
	private static final Map<HudPart, Bounds> BOUNDS = new EnumMap<>(HudPart.class);

	static {
		for (HudPart part : HudPart.values()) {
			PLACEMENTS.put(part, new Placement());
			BOUNDS.put(part, new Bounds());
		}
	}

	private HudPlacements() {
	}

	/** Facts about the screen and player that the default layout depends on. */
	public record Frame(float width, float height, int guiScale, boolean survival, float extraTop, float hotbarRightExtra) {
	}

	public static Placement get(HudPart part) {
		return PLACEMENTS.get(part);
	}

	/** Bounds from the last {@link #resolve} of this part. */
	public static Bounds bounds(HudPart part) {
		return BOUNDS.get(part);
	}

	/**
	 * Computes the bounds of a part with the given unscaled size.
	 *
	 * <p>The returned object is reused by the next call for the same part.
	 */
	public static Bounds resolve(HudPart part, Frame frame, float width, float height) {
		Placement placement = PLACEMENTS.get(part);
		float scale = effectiveScale(part, frame);
		Bounds bounds = BOUNDS.get(part).set(0.0F, 0.0F, width, height, scale);

		if (placement.anchor == null) {
			placeByDefault(part, frame, bounds);
		} else {
			bounds.x = placement.anchor.horizontal() * (frame.width - width * scale) + placement.x;
			bounds.y = placement.anchor.vertical() * (frame.height - height * scale) + placement.y;
		}

		bounds.x = snap(Mth.clamp(bounds.x, 0.0F, Math.max(0.0F, frame.width - width * scale)), frame.guiScale);
		bounds.y = snap(Mth.clamp(bounds.y, 0.0F, Math.max(0.0F, frame.height - height * scale)), frame.guiScale);
		return bounds;
	}

	/** The scale a part is really drawn with. */
	public static float effectiveScale(HudPart part, Frame frame) {
		return snapScale(AshlarConfig.HUD_SCALE.fraction() * PLACEMENTS.get(part).scale, frame.guiScale);
	}

	private static void placeByDefault(HudPart part, Frame frame, Bounds bounds) {
		float width = bounds.width * bounds.scale;
		float height = bounds.height * bounds.scale;

		if (part == HudPart.HOTBAR) {
			bounds.x = (frame.width - width) / 2.0F;
			bounds.y = frame.height - HOTBAR_MARGIN - height;
			return;
		}

		switch (part) {
			case HEALTH -> {
				Bounds hotbar = hotbar(frame);
				bounds.x = hotbar.x;
				bounds.y = hotbar.y + VITALS_ROW * hotbar.scale - height;
			}
			case HUNGER -> {
				Bounds hotbar = hotbar(frame);
				bounds.x = hotbar.right() - width;
				bounds.y = hotbar.y + VITALS_ROW * hotbar.scale - height;
			}
			case ITEM_NAME -> {
				Bounds hotbar = hotbar(frame);
				bounds.x = hotbar.centerX() - width / 2.0F;
				bounds.y = hotbar.y - (frame.survival ? 12.0F : -4.0F) * hotbar.scale - height;
			}
			case EQUIPMENT -> {
				Bounds hotbar = hotbar(frame);
				bounds.x = hotbar.right() + (8.0F + frame.hotbarRightExtra) * hotbar.scale;
				bounds.y = hotbar.bottom() - height;

				if (bounds.x + width > frame.width - MARGIN) {
					// No room beside the hotbar on narrow screens: move above the hunger bar.
					bounds.x = frame.width - MARGIN - width;
					bounds.y = hotbar.y - 14.0F * hotbar.scale - height;
				}
			}
			case EFFECTS -> {
				bounds.x = frame.width - MARGIN - width;
				bounds.y = MARGIN + frame.extraTop;
			}
			case SCOREBOARD -> {
				bounds.x = frame.width - MARGIN - width;
				bounds.y = frame.height * 0.5F - height * 0.62F;
			}
			case BOSS_BARS -> {
				bounds.x = (frame.width - width) / 2.0F;
				bounds.y = MARGIN;
			}
			default -> throw new IllegalStateException("No default position for " + part);
		}
	}

	private static Bounds hotbar(Frame frame) {
		return resolve(HudPart.HOTBAR, frame, HOTBAR_WIDTH, HOTBAR_HEIGHT);
	}

	/** Rounds a scale so that one HUD pixel covers a whole number of screen pixels; anything else blurs. */
	static float snapScale(float scale, int guiScale) {
		return Math.max(1, Math.round(scale * guiScale)) / (float) guiScale;
	}

	private static float snap(float position, int guiScale) {
		return Math.round(position * guiScale) / (float) guiScale;
	}

	// ------------------------------------------------------------------ editing

	/** Moves a part so that its top left corner is at ({@code x}, {@code y}), choosing the closest anchor. */
	public static void moveTo(HudPart part, Frame frame, float x, float y) {
		Bounds bounds = BOUNDS.get(part);
		float width = bounds.width * bounds.scale;
		float height = bounds.height * bounds.scale;
		x = Mth.clamp(x, 0.0F, Math.max(0.0F, frame.width - width));
		y = Mth.clamp(y, 0.0F, Math.max(0.0F, frame.height - height));

		Placement placement = PLACEMENTS.get(part);
		Anchor anchor = Anchor.nearest(x + width / 2.0F, y + height / 2.0F, frame.width, frame.height);
		placement.anchor = anchor;
		placement.x = x - anchor.horizontal() * (frame.width - width);
		placement.y = y - anchor.vertical() * (frame.height - height);
		AshlarConfig.markDirty();
	}

	public static void setScale(HudPart part, float scale) {
		PLACEMENTS.get(part).scale = Mth.clamp(Math.round(scale * 20.0F) / 20.0F, MIN_SCALE, MAX_SCALE);
		AshlarConfig.markDirty();
	}

	public static void setVisible(HudPart part, boolean visible) {
		PLACEMENTS.get(part).visible = visible;
		AshlarConfig.markDirty();
	}

	public static void reset(HudPart part) {
		PLACEMENTS.put(part, new Placement());
		AshlarConfig.markDirty();
	}

	public static void resetAll() {
		for (HudPart part : HudPart.values()) {
			reset(part);
		}
	}

	// -------------------------------------------------------------- persistence

	/** Only parts that differ from the default are written. */
	public static JsonObject write() {
		JsonObject root = new JsonObject();
		PLACEMENTS.forEach((part, placement) -> {
			if (placement.isDefault()) {
				return;
			}

			JsonObject json = new JsonObject();

			if (placement.anchor != null) {
				json.addProperty("anchor", placement.anchor.id());
				json.addProperty("x", placement.x);
				json.addProperty("y", placement.y);
			}

			json.addProperty("scale", placement.scale);
			json.addProperty("visible", placement.visible);
			root.add(part.id(), json);
		});
		return root;
	}

	public static void read(JsonObject root) {
		for (HudPart part : HudPart.values()) {
			Placement placement = new Placement();

			if (root.get(part.id()) instanceof JsonObject json) {
				placement.anchor = json.get("anchor") instanceof JsonPrimitive anchor ? Anchor.byId(anchor.getAsString()) : null;
				placement.x = number(json, "x", 0.0F);
				placement.y = number(json, "y", 0.0F);
				placement.scale = Mth.clamp(number(json, "scale", 1.0F), MIN_SCALE, MAX_SCALE);
				placement.visible = !(json.get("visible") instanceof JsonPrimitive visible) || !visible.isBoolean() || visible.getAsBoolean();
			}

			PLACEMENTS.put(part, placement);
		}
	}

	private static float number(JsonObject json, String key, float fallback) {
		JsonElement element = json.get(key);

		if (element instanceof JsonPrimitive primitive && primitive.isNumber()) {
			float value = primitive.getAsFloat();
			return Float.isFinite(value) ? value : fallback;
		}

		return fallback;
	}
}
