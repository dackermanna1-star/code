package dev.ashlar.screen.settings;

import dev.ashlar.config.ChoiceOption;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.skin.WidgetSkin;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetContext;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;

/** Steps through a list of choices: the left part goes back, the rest goes forward. */
final class StepperControl extends AbstractButton {
	private static final int ARROW_ZONE = 18;

	private final ChoiceOption<?> option;
	private int direction = 1;

	StepperControl(ChoiceOption<?> option, int width) {
		super(0, 0, width, OptionRow.CONTROL_HEIGHT, option.label());
		this.option = option;
	}

	@Override
	public void onClick(MouseButtonEvent event, boolean doubleClick) {
		this.direction = event.x() < this.getX() + ARROW_ZONE ? -1 : 1;
		super.onClick(event, doubleClick);
		this.direction = 1;
	}

	@Override
	public void onPress(InputWithModifiers input) {
		this.option.cycle(input.hasShiftDown() ? -1 : this.direction);
	}

	@Override
	protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		Palette palette = Palette.get();
		float emphasis = WidgetContext.emphasis();

		try (Canvas canvas = Canvas.on(graphics)) {
			WidgetSkin.button(canvas, this.getX(), this.getY(), this.getWidth(), this.getHeight(), Kind.DEFAULT, emphasis, this.active);
			boolean back = this.isHovered() && mouseX < this.getX() + ARROW_ZONE;
			boolean forward = this.isHovered() && !back;
			int arrowY = this.getY() + (this.getHeight() - Icon.CHEVRON_LEFT.height()) / 2;
			canvas.icon(Icon.CHEVRON_LEFT, this.getX() + 6, arrowY, this.arrowColor(palette, back));
			canvas.icon(Icon.CHEVRON_RIGHT, this.getRight() - 6 - Icon.CHEVRON_RIGHT.width(), arrowY, this.arrowColor(palette, forward));

			Component value = this.option.valueText();
			int room = this.getWidth() - ARROW_ZONE * 2;
			int width = Math.min(room, canvas.width(value));
			canvas.text(canvas.fit(value, room), this.getX() + (this.getWidth() - width) / 2, this.getY() + 6, this.active ? palette.text : palette.textFaint, false);
		}
	}

	private int arrowColor(Palette palette, boolean highlighted) {
		return !this.active ? palette.textFaint : highlighted ? palette.accentText : Colors.mix(palette.textMuted, palette.text, 0.2F);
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
