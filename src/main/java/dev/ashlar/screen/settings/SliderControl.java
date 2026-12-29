package dev.ashlar.screen.settings;

import dev.ashlar.config.RangeOption;
import net.minecraft.client.gui.components.AbstractSliderButton;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.util.Mth;

/** A slider that moves in the steps of its option, with the mouse as well as with the arrow keys. */
final class SliderControl extends AbstractSliderButton {
	private final RangeOption option;

	SliderControl(RangeOption option, int width) {
		super(0, 0, width, OptionRow.CONTROL_HEIGHT, option.valueText(), position(option));
		this.option = option;
	}

	private static double position(RangeOption option) {
		return (option.get() - option.min()) / (double) (option.max() - option.min());
	}

	/** Shows the option's value again after it was changed elsewhere, e.g. reset. */
	void refresh() {
		this.value = position(this.option);
		this.updateMessage();
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (this.canChangeValue && (event.isLeft() || event.isRight())) {
			this.option.set(this.option.get() + (event.isLeft() ? -this.option.step() : this.option.step()));
			this.refresh();
			return true;
		}

		return super.keyPressed(event);
	}

	@Override
	protected void updateMessage() {
		this.setMessage(this.option.valueText());
	}

	@Override
	protected void applyValue() {
		this.option.set((int) Math.round(Mth.lerp(this.value, this.option.min(), this.option.max())));
		this.value = position(this.option);
	}

	@Override
	protected MutableComponent createNarrationMessage() {
		return OptionRow.narration(this.option);
	}
}
