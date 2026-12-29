package dev.ashlar.skin;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;

/** Tooltips, toasts and pop-ups. */
public final class OverlaySkin {
	/** Colour of the tooltip's first line, set while a tooltip renders; 0 when it is plain. */
	private static int tooltipEdge;

	private OverlaySkin() {
	}

	public static void setTooltipEdge(int rgb) {
		tooltipEdge = rgb;
	}

	static void register() {
		Skins.sprite("tooltip/background", AshlarConfig.STYLE_WIDGETS::on, OverlaySkin::tooltip);
		Skins.sprite("tooltip/frame", AshlarConfig.STYLE_WIDGETS::on, (canvas, x, y, w, h) -> {
		});
		Skins.sprite("popup/background", AshlarConfig.STYLE_WIDGETS::on, (canvas, x, y, w, h) -> canvas.panel(x, y, w, h));

		Skins.sprite("container/inventory/effect_background", AshlarConfig.STYLE_CONTAINERS::on, OverlaySkin::effect);
		Skins.sprite("container/inventory/effect_background_ambient", AshlarConfig.STYLE_CONTAINERS::on, OverlaySkin::effect);

		for (String toast : new String[] {"advancement", "recipe", "system", "tutorial", "now_playing"}) {
			Skins.sprite("toast/" + toast, AshlarConfig.STYLE_TOASTS::on, OverlaySkin::toast);
		}
	}

	/** Compact effect list beside the inventory; vanilla's frame has a three-pixel border around it. */
	private static void effect(Canvas canvas, int x, int y, int width, int height) {
		darkSurface(canvas, x, y, width, height);
	}

	/** Vanilla reserves a transparent nine-pixel margin around tooltips; the surface starts inside it. */
	private static void tooltip(Canvas canvas, int x, int y, int width, int height) {
		int margin = 8;
		darkSurface(canvas, x + margin, y + margin, width - margin * 2, height - margin * 2);

		if (tooltipEdge != 0 && AshlarConfig.RARITY_EDGE.on()) {
			int inset = Radius.PANEL.size();
			canvas.rect(x + margin + inset, y + margin, width - margin * 2 - inset * 2, 1.0F, 0xFF000000 | tooltipEdge);
		}
	}

	private static void toast(Canvas canvas, int x, int y, int width, int height) {
		// Pop-ups are stacked closely, so shadows would only make stripes in the gaps.
		darkFace(canvas, x + 1, y + 1, width - 2, height - 2);
		canvas.rect(x + 4, y + 6, 1.0F, height - 12, Palette.get().accent);
	}

	/** Floating surfaces stay dark in every theme, because item and chat colours are made for dark. */
	public static void darkSurface(Canvas canvas, float x, float y, float width, float height) {
		canvas.shadow(x, y, width, height, 1.0F);
		darkFace(canvas, x, y, width, height);
	}

	private static void darkFace(Canvas canvas, float x, float y, float width, float height) {
		int face = AshlarConfig.HIGH_CONTRAST.on() ? Colors.BLACK : 0xF217181B;
		canvas.face(x, y, width, height, Radius.PANEL, face, Palette.get().hudEdge, 0x40000000);
	}
}
