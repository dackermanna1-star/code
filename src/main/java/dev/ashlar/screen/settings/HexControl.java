package dev.ashlar.screen.settings;

import dev.ashlar.config.ColorOption;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Palette;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.EditBox;

/** A text field for a hex colour, with a sample of the colour at its end. */
final class HexControl extends EditBox {
	private static final int SAMPLE = 14;

	private final ColorOption option;

	HexControl(ColorOption option, int width) {
		super(Minecraft.getInstance().font, 0, 0, width, OptionRow.CONTROL_HEIGHT, option.label());
		this.option = option;
		this.setMaxLength(7);
		this.setValue(option.hex());
		this.setFilter(text -> text.matches("#?[0-9a-fA-F]{0,6}"));
		this.setResponder(text -> {
			Integer rgb = ColorOption.parse(text);

			if (rgb != null) {
				option.set(rgb);
			}
		});
	}

	void refresh() {
		this.setValue(this.option.hex());
	}

	@Override
	public void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		super.renderWidget(graphics, mouseX, mouseY, partialTick);
		boolean valid = ColorOption.parse(this.getValue()) != null;

		try (Canvas canvas = Canvas.on(graphics)) {
			int x = this.getRight() - SAMPLE - 3;
			int y = this.getY() + (this.getHeight() - SAMPLE) / 2;
			canvas.block(x, y, SAMPLE, SAMPLE, Radius.SMALL, 0xFF000000 | this.option.get());

			if (!valid) {
				canvas.outline(this.getX(), this.getY(), this.getWidth(), this.getHeight(), Radius.CONTROL, Palette.get().danger);
			}
		}
	}
}
