package dev.ashlar.config;

/** The enums behind {@link ChoiceOption}s. Constant names double as config-file values. */
public final class Choices {
	private Choices() {
	}

	/** Which typeface menus and the HUD use. Signs, books and chat always keep the game's own font. */
	public enum Typeface {
		MODERN,
		MINECRAFT
	}

	/** How many pixel steps are taken out of a block's corners. */
	public enum Corners {
		SQUARE,
		NOTCHED,
		ROUNDED
	}

	public enum HudLayout {
		COMPACT,
		EXPANDED
	}

	/** What a HUD element does while there is nothing to tell the player. */
	public enum IdleBehaviour {
		STAY,
		DIM,
		HIDE
	}

	public enum CrosshairStyle {
		CROSS,
		GAP,
		DOT,
		CORNERS,
		RING,
		CHEVRON,
		VANILLA
	}

	public enum CrosshairColor {
		WHITE,
		ADAPTIVE,
		ACCENT
	}

	public enum EquipmentDisplay {
		WHEN_WORN,
		ALWAYS,
		OFF
	}
}
