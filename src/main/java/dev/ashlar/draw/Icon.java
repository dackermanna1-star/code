package dev.ashlar.draw;

import java.util.Locale;

import dev.ashlar.Ashlar;
import net.minecraft.resources.Identifier;

/** The mod's pixel icons. Source art lives in {@code tools/icons.txt}. */
public enum Icon {
	HEALTH("hud/health", 9, 9),
	HEALTH_HARDCORE("hud/health_hardcore", 9, 9),
	FOOD("hud/food", 9, 9),
	ARMOR("hud/armor", 9, 9),
	AIR("hud/air", 9, 9),
	MOUNT("hud/mount", 9, 9),
	EXPERIENCE("hud/experience", 9, 9),
	CLOCK("hud/clock", 9, 9),
	WARNING("hud/warning", 9, 9),

	SINGLEPLAYER, MULTIPLAYER, REALMS, MODS, OPTIONS, QUIT, RESUME, ADVANCEMENTS, STATISTICS, LAN, SOCIAL, FEEDBACK, BUG,
	LANGUAGE, ACCESSIBILITY, SEARCH, EDIT, RESET, CLOSE, CHECK, ADD, PALETTE, LAYOUT, CROSSHAIR, INVENTORY, MENU, LOCK, UNLOCK,
	RECIPE_BOOK, FILTER, WORLD, LOGO,

	CHEVRON_LEFT("icon/chevron_left", 5, 9),
	CHEVRON_RIGHT("icon/chevron_right", 5, 9),
	CHEVRON_UP("icon/chevron_up", 9, 9),
	CHEVRON_DOWN("icon/chevron_down", 9, 9),
	CHECK_SMALL("icon/check_small", 7, 7),
	CROSS_SMALL("icon/cross_small", 7, 7),
	PLUS_SMALL("icon/plus_small", 7, 7),

	ARROW("art/arrow", 22, 9),
	ARROW_SMALL("art/arrow_small", 13, 6),
	ARROW_DOWN("art/arrow_down", 8, 26),
	FLAME("art/flame", 13, 13),
	PLUS("art/plus", 11, 11),
	BLOCKED("art/blocked", 21, 7),
	BUBBLES("art/bubbles", 12, 29),
	PYRAMID("art/pyramid_1", 19, 4),
	ENCHANT_1("art/enchant_1", 7, 7),
	ENCHANT_2("art/enchant_2", 7, 7),
	ENCHANT_3("art/enchant_3", 7, 7);

	private final Identifier sprite;
	private final int width;
	private final int height;

	Icon() {
		this.sprite = Ashlar.id("icon/" + this.name().toLowerCase(Locale.ROOT));
		this.width = 11;
		this.height = 11;
	}

	Icon(String path, int width, int height) {
		this.sprite = Ashlar.id(path);
		this.width = width;
		this.height = height;
	}

	public Identifier sprite() {
		return this.sprite;
	}

	public int width() {
		return this.width;
	}

	public int height() {
		return this.height;
	}
}
