package net.alicemod.client.ui;

import net.alicemod.AliceMod;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.Mth;

/** Soft shapes, colours and easing shared by everything Alice draws on the screen. */
final class Ui {
	static final int INK = 0x15111A;
	static final int CREAM = 0xF7EFE4;
	static final int GINGER = 0xFFBE86;
	static final int EDGE = 0xFFE6CC;

	private static final Identifier PANEL = AliceMod.id("textures/gui/panel.png");
	private static final Identifier BORDER = AliceMod.id("textures/gui/border.png");
	private static final Identifier SHADOW = AliceMod.id("textures/gui/shadow.png");
	private static final Identifier DOT = AliceMod.id("textures/gui/dot.png");
	private static final Identifier GLOW = AliceMod.id("textures/gui/glow.png");

	private Ui() {
	}

	static int color(int rgb, float alpha) {
		return ARGB.color(Mth.clamp(Math.round(alpha * 255.0f), 0, 255), rgb);
	}

	static float easeOut(float t) {
		float inverse = 1.0f - Mth.clamp(t, 0.0f, 1.0f);
		return 1.0f - inverse * inverse * inverse;
	}

	/** Moves towards a target at a pace that does not depend on the frame rate. */
	static float approach(float value, float target, float speed, float seconds) {
		float next = value + (target - value) * (1.0f - (float) Math.exp(-speed * seconds));
		return Math.abs(next - target) < 0.001f ? target : next;
	}

	static void panel(GuiGraphics graphics, int x, int y, int width, int height, int radius, int color) {
		nineSlice(graphics, PANEL, x, y, width, height, radius, 32, 96, color);
	}

	static void border(GuiGraphics graphics, int x, int y, int width, int height, int radius, int color) {
		nineSlice(graphics, BORDER, x, y, width, height, radius, 32, 96, color);
	}

	static void shadow(GuiGraphics graphics, int x, int y, int width, int height, int spread, int color) {
		nineSlice(graphics, SHADOW, x - spread, y - spread, width + spread * 2, height + spread * 2, spread * 2, 64, 144, color);
	}

	static void dot(GuiGraphics graphics, int x, int y, int size, int color) {
		graphics.blit(RenderPipelines.GUI_TEXTURED, DOT, x, y, 0, 0, size, size, 64, 64, 64, 64, color);
	}

	static void glow(GuiGraphics graphics, int x, int y, int width, int height, int color) {
		graphics.blit(RenderPipelines.GUI_TEXTURED, GLOW, x, y, 0, 0, width, height, 128, 128, 128, 128, color);
	}

	private static void nineSlice(GuiGraphics graphics, Identifier texture, int x, int y, int width, int height, int corner, int slice, int size, int color) {
		if (ARGB.alpha(color) == 0) {
			return;
		}
		int c = Math.min(corner, Math.min(width, height) / 2);
		int[] xs = {x, x + c, x + width - c, x + width};
		int[] ys = {y, y + c, y + height - c, y + height};
		int[] uv = {0, slice, size - slice, size};
		for (int row = 0; row < 3; row++) {
			for (int column = 0; column < 3; column++) {
				int w = xs[column + 1] - xs[column];
				int h = ys[row + 1] - ys[row];
				if (w > 0 && h > 0) {
					graphics.blit(RenderPipelines.GUI_TEXTURED, texture, xs[column], ys[row], uv[column], uv[row], w, h, uv[column + 1] - uv[column], uv[row + 1] - uv[row], size, size, color);
				}
			}
		}
	}

	/** Text at a fractional position, which whole-pixel drawing would make jitter while it moves. */
	static void text(GuiGraphics graphics, Font font, String text, float x, float y, int color) {
		if (text.isEmpty() || ARGB.alpha(color) < 4) {
			return;
		}
		graphics.pose().pushMatrix();
		graphics.pose().translate(x, y);
		graphics.drawString(font, text, 0, 0, color, false);
		graphics.pose().popMatrix();
	}

	static float width(Font font, String text) {
		return font.getSplitter().stringWidth(text);
	}
}
