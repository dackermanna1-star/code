package dev.ashlar.screen.settings;

import dev.ashlar.config.ToggleOption;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.StyledWidget;
import dev.ashlar.widget.WidgetContext;
import dev.ashlar.widget.WidgetLabels;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.network.chat.MutableComponent;

/** An on/off switch. */
final class SwitchControl extends AbstractButton {
	private static final int WIDTH = 26;

	private final ToggleOption option;

	SwitchControl(ToggleOption option) {
		super(0, 0, WIDTH, OptionRow.CONTROL_HEIGHT, option.label());
		this.option = option;
	}

	@Override
	public void onPress(InputWithModifiers input) {
		this.option.set(!this.option.get());
	}

	@Override
	protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		try (Canvas canvas = Canvas.on(graphics)) {
			int y = this.getY() + (this.getHeight() - WidgetLabels.SWITCH_HEIGHT) / 2;
			int x = this.getRight() - WidgetLabels.SWITCH_WIDTH;
			WidgetLabels.drawSwitch(canvas, x, y, ((StyledWidget) (Object) this).ashlar$toggle(this.option.on()), this.active);

			if (WidgetContext.keyboardFocused()) {
				canvas.outline(x - 2, y - 2, WidgetLabels.SWITCH_WIDTH + 4, WidgetLabels.SWITCH_HEIGHT + 4, Radius.CONTROL, Palette.get().accentText);
			}
		}
	}

	@Override
	protected MutableComponent createNarrationMessage() {
		return OptionRow.narration(this.option);
	}

	@Override
	protected void updateWidgetNarration(NarrationElementOutput output) {
		this.defaultButtonNarrationText(output);
	}
}
