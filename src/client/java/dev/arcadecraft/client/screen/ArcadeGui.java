package dev.arcadecraft.client.screen;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.network.chat.Component;

/** Shared look of all ArcadeCraft interfaces: dark panels with neon edges. */
final class ArcadeGui {
	static final int TEXT = 0xFFF4F0FF;
	static final int MUTED = 0xFFA9A2C4;
	static final int GOLD = 0xFFFFD84A;
	static final int GREEN = 0xFF7CF08C;
	static final int RED = 0xFFFF6A5A;

	private ArcadeGui() {
	}

	static void panel(GuiGraphics graphics, int x, int y, int width, int height, int accent) {
		graphics.fill(x - 1, y - 1, x + width + 1, y + height + 1, 0x50000000 | accent & 0xFFFFFF);
		graphics.fill(x, y, x + width, y + height, 0xF0140D26);
		graphics.fillGradient(x + 1, y + 1, x + width - 1, y + height / 2, 0x40000000 | accent & 0xFFFFFF, accent & 0xFFFFFF);
		graphics.renderOutline(x, y, width, height, accent);
	}

	static void slot(GuiGraphics graphics, int x, int y) {
		graphics.fill(x - 1, y - 1, x + 17, y + 17, 0xFF4A3E72);
		graphics.fill(x, y, x + 16, y + 16, 0xFF0B0716);
	}

	static void inventorySlots(GuiGraphics graphics, int x, int y) {
		for (int column = 0; column < 9; column++) {
			for (int row = 0; row < 3; row++) {
				slot(graphics, x + column * 18, y + row * 18);
			}
			slot(graphics, x + column * 18, y + 58);
		}
	}

	/** Label and value on a small plate, used for the in-game heads-up display. */
	static void chip(GuiGraphics graphics, Font font, int centerX, int y, Component label, String value, int color) {
		int width = Math.max(44, Math.max(font.width(label), font.width(value)) + 14);
		panel(graphics, centerX - width / 2, y, width, 25, color);
		graphics.drawCenteredString(font, label, centerX, y + 4, MUTED);
		graphics.drawCenteredString(font, value, centerX, y + 14, color);
	}

	static final class NeonButton extends AbstractButton {
		private final int accent;
		private final Runnable action;

		NeonButton(int x, int y, int width, int height, Component label, int accent, Runnable action) {
			super(x, y, width, height, label);
			this.accent = accent;
			this.action = action;
		}

		@Override
		public void onPress(InputWithModifiers input) {
			action.run();
		}

		@Override
		protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
			int color = active ? accent : 0xFF5A5470;
			boolean lit = active && isHoveredOrFocused();
			graphics.fill(getX(), getY(), getRight(), getBottom(), lit ? 0xFF000000 | mix(color, 0.55F) : 0xFF000000 | mix(color, 0.25F));
			graphics.renderOutline(getX(), getY(), getWidth(), getHeight(), color);
			Font font = Minecraft.getInstance().font;
			graphics.drawCenteredString(font, getMessage(), getX() + getWidth() / 2, getY() + (getHeight() - 8) / 2, active ? TEXT : MUTED);
		}

		private static int mix(int color, float brightness) {
			int red = (int) ((color >> 16 & 0xFF) * brightness);
			int green = (int) ((color >> 8 & 0xFF) * brightness);
			int blue = (int) ((color & 0xFF) * brightness);
			return red << 16 | green << 8 | blue;
		}

		@Override
		protected void updateWidgetNarration(NarrationElementOutput output) {
			defaultButtonNarrationText(output);
		}
	}
}
