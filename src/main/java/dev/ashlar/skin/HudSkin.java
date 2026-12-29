package dev.ashlar.skin;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.world.BossEvent;

/** HUD sprites that vanilla code still draws itself: boss bars, locator bar, spectator hotbar. */
public final class HudSkin {
	private HudSkin() {
	}

	static void register() {
		for (BossEvent.BossBarColor color : BossEvent.BossBarColor.values()) {
			String name = color.getName();
			Skins.sprite("boss_bar/" + name + "_background", AshlarConfig.HUD::on, HudSkin::track);
			Skins.sprite("boss_bar/" + name + "_progress", AshlarConfig.HUD::on, (canvas, x, y, w, h) -> fill(canvas, x, y, w, bossColor(color)));
		}

		for (int notches : new int[] {6, 10, 12, 20}) {
			Skins.sprite("boss_bar/notched_" + notches + "_background", AshlarConfig.HUD::on, (canvas, x, y, w, h) -> notches(canvas, x, y, w, w, notches));
			Skins.sprite("boss_bar/notched_" + notches + "_progress", AshlarConfig.HUD::on, (canvas, x, y, w, h) -> notches(canvas, x, y, 182, w, notches));
		}

		Skins.sprite("hud/locator_bar_background", AshlarConfig.HUD::on, HudSkin::track);

		Skins.sprite("hud/hotbar", AshlarConfig.HUD::on, (canvas, x, y, w, h) -> {
			for (int slot = 0; slot < 9; slot++) {
				canvas.block(x + 1 + slot * 20 + 0.5F, y + 1, 19.0F, 20.0F, Radius.CONTROL, Palette.get().hudFace);
			}
		});
		Skins.sprite("hud/hotbar_selection", AshlarConfig.HUD::on, (canvas, x, y, w, h) -> canvas.outline(x + 2, y + 2, 20, 20, Radius.CONTROL, Palette.get().accent));
	}

	private static void track(Canvas canvas, int x, int y, int width, int height) {
		canvas.block(x, y + 1, width, 3.0F, Radius.NONE, Palette.get().hudTrack);
	}

	private static void fill(Canvas canvas, int x, int y, int width, int color) {
		canvas.rect(x, y + 1, width, 3.0F, color);
		canvas.rect(x, y + 1, width, 1.0F, 0x38FFFFFF);
	}

	private static void notches(Canvas canvas, int x, int y, int fullWidth, int visibleWidth, int count) {
		for (int notch = 1; notch < count; notch++) {
			float position = fullWidth * notch / (float) count;

			if (position < visibleWidth) {
				canvas.rect(x + position - 0.5F, y + 1, 1.0F, 3.0F, 0xB0000000);
			}
		}
	}

	private static int bossColor(BossEvent.BossBarColor color) {
		return switch (color) {
			case PINK -> 0xFFE377B8;
			case BLUE -> 0xFF5FA8EA;
			case RED -> 0xFFE05A4B;
			case GREEN -> 0xFF6FBF57;
			case YELLOW -> 0xFFE8C652;
			case PURPLE -> 0xFFA678E2;
			case WHITE -> Colors.shade(0xFFFFFFFF, -0.05F);
		};
	}
}
