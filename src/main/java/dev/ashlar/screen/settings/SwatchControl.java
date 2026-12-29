package dev.ashlar.screen.settings;

import java.util.function.ToIntFunction;

import dev.ashlar.config.ChoiceOption;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Accent;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetContext;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.MutableComponent;

/** Picks one of several colours by clicking it. */
final class SwatchControl<E extends Enum<E>> extends AbstractButton {
	private static final int GAP = 2;

	private final ChoiceOption<E> option;
	private final ToIntFunction<E> color;

	SwatchControl(ChoiceOption<E> option, int width, ToIntFunction<E> color) {
		super(0, 0, width, OptionRow.CONTROL_HEIGHT, option.label());
		this.option = option;
		this.color = color;
	}

	private float pitch() {
		return (this.getWidth() + GAP) / (float) this.option.choices().size();
	}

	private int indexAt(double mouseX) {
		int index = (int) ((mouseX - this.getX()) / this.pitch());
		return Math.clamp(index, 0, this.option.choices().size() - 1);
	}

	@Override
	public void onClick(MouseButtonEvent event, boolean doubleClick) {
		this.option.set(this.option.choices().get(this.indexAt(event.x())));
	}

	@Override
	public void onPress(InputWithModifiers input) {
		this.option.cycle(input.hasShiftDown() ? -1 : 1);
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (this.isActive() && (event.isLeft() || event.isRight())) {
			this.option.cycle(event.isLeft() ? -1 : 1);
			return true;
		}

		return super.keyPressed(event);
	}

	@Override
	protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
		Palette palette = Palette.get();
		float pitch = this.pitch();
		int size = (int) pitch - GAP;
		int height = Math.min(this.getHeight() - 4, 16);
		int hovered = this.isHovered() ? this.indexAt(mouseX) : -1;

		try (Canvas canvas = Canvas.on(graphics)) {
			for (int i = 0; i < this.option.choices().size(); i++) {
				E choice = this.option.choices().get(i);
				boolean selected = this.option.is(choice);
				int x = this.getX() + Math.round(i * pitch);
				int y = this.getY() + (this.getHeight() - height) / 2;
				int rgb = 0xFF000000 | this.color.applyAsInt(choice);
				canvas.face(x, y, size, height, Radius.SMALL, rgb, 0x40FFFFFF, 0x40000000);

				if (selected || i == hovered) {
					canvas.outline(x - 1, y - 1, size + 2, height + 2, Radius.CONTROL, selected ? palette.text : Colors.fade(palette.text, 0.5F));
				} else {
					canvas.outline(x, y, size, height, Radius.SMALL, palette.joint);
				}

				if (!selected && choice == Accent.CUSTOM) {
					canvas.icon(Icon.PLUS_SMALL, x + (size - Icon.PLUS_SMALL.width()) / 2, y + (height - Icon.PLUS_SMALL.height()) / 2, contrasting(rgb));
				} else if (selected && size >= Icon.CHECK_SMALL.width()) {
					canvas.icon(Icon.CHECK_SMALL, x + (size - Icon.CHECK_SMALL.width()) / 2, y + (height - Icon.CHECK_SMALL.height()) / 2, contrasting(rgb));
				}
			}

			if (WidgetContext.keyboardFocused()) {
				canvas.outline(this.getX() - 3, this.getY() - 1, this.getWidth() + 6, this.getHeight() + 2, Radius.CONTROL, palette.accentText);
			}
		}
	}

	private static int contrasting(int rgb) {
		return Colors.luminance(rgb) > 0.32F ? 0xFF16181A : Colors.WHITE;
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
