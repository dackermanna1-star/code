package dev.ashlar.screen.settings;

import java.util.List;
import java.util.function.BooleanSupplier;

import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.ChoiceOption;
import dev.ashlar.config.Choices.CrosshairStyle;
import dev.ashlar.config.ColorOption;
import dev.ashlar.config.Option;
import dev.ashlar.config.RangeOption;
import dev.ashlar.config.ToggleOption;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.draw.UiFont;
import dev.ashlar.skin.WidgetSkin;
import dev.ashlar.theme.Accent;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.theme.ThemePreset;
import dev.ashlar.widget.WidgetContext;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.narration.NarratableEntry;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.util.FormattedCharSequence;

/** One setting: name and explanation on the left, control and reset button on the right. */
final class OptionRow extends SettingsList.Row {
	static final int CONTROL_HEIGHT = 20;
	private static final int RESET_SPACE = 20;
	private static final int PADDING = 8;
	private static final int LINE = 9;

	private final Option<?> option;
	private final AbstractWidget control;
	private final ResetButton reset;
	private final List<FormattedCharSequence> description;
	private final @Nullable BooleanSupplier usable;

	OptionRow(Option<?> option, int width) {
		this.option = option;
		int controlWidth = Math.clamp(width * 2L / 5, 84, 150);
		this.control = createControl(option, controlWidth);
		this.reset = new ResetButton();
		this.usable = usable(option);
		Font font = Minecraft.getInstance().font;
		int textWidth = width - PADDING * 2 - RESET_SPACE - this.control.getWidth() - 10;
		this.description = font.split(Component.empty().append(option.description()).withStyle(UiFont.style(UiFont.Role.SMALL)), Math.max(60, textWidth));
	}

	private static AbstractWidget createControl(Option<?> option, int width) {
		return switch (option) {
			case ChoiceOption<?> theme when theme == AshlarConfig.THEME -> new SwatchControl<>(AshlarConfig.THEME, width, ThemePreset::swatch);
			case ChoiceOption<?> accent when accent == AshlarConfig.ACCENT -> new SwatchControl<>(AshlarConfig.ACCENT, width, Accent::color);
			case ChoiceOption<?> choice -> new StepperControl(choice, width);
			case ToggleOption toggle -> new SwitchControl(toggle);
			case RangeOption range -> new SliderControl(range, width);
			case ColorOption color -> new HexControl(color, width);
			default -> throw new IllegalArgumentException("No control for option " + option.id());
		};
	}

	/** Settings that have no effect in the current combination are greyed out instead of silently ignored. */
	private static @Nullable BooleanSupplier usable(Option<?> option) {
		if (option == AshlarConfig.CUSTOM_ACCENT) {
			return () -> AshlarConfig.ACCENT.is(Accent.CUSTOM);
		} else if (option == AshlarConfig.STYLE_TITLE || option == AshlarConfig.STYLE_PAUSE || option == AshlarConfig.RARITY_EDGE) {
			return AshlarConfig.STYLE_WIDGETS::on;
		} else if (option == AshlarConfig.INVENTORY_LABEL) {
			return AshlarConfig.STYLE_CONTAINERS::on;
		} else if (option == AshlarConfig.ANIMATION_SPEED) {
			return () -> !AshlarConfig.REDUCED_MOTION.on();
		} else if (option == AshlarConfig.CROSSHAIR_COLOR || option == AshlarConfig.CROSSHAIR_THICKNESS || option == AshlarConfig.CROSSHAIR_FEEDBACK) {
			return () -> !AshlarConfig.CROSSHAIR.is(CrosshairStyle.VANILLA);
		} else if (option == AshlarConfig.CROSSHAIR_SIZE) {
			return () -> !AshlarConfig.CROSSHAIR.is(CrosshairStyle.VANILLA) && !AshlarConfig.CROSSHAIR.is(CrosshairStyle.DOT);
		} else if (option == AshlarConfig.CROSSHAIR_GAP) {
			return () -> AshlarConfig.CROSSHAIR.is(CrosshairStyle.GAP) || AshlarConfig.CROSSHAIR.is(CrosshairStyle.CORNERS) || AshlarConfig.CROSSHAIR.is(CrosshairStyle.RING);
		} else if (option != AshlarConfig.HUD && AshlarConfig.PAGES.get(1).sections().stream().anyMatch(section -> section.options().contains(option))) {
			return AshlarConfig.HUD::on;
		}

		return null;
	}

	static MutableComponent narration(Option<?> option) {
		return Component.translatable("options.generic_value", option.label(), option.valueText()).append(". ").append(option.description());
	}

	@Override
	int preferredHeight() {
		return Math.max(CONTROL_HEIGHT + 6, 4 + 12 + this.description.size() * LINE + 4);
	}

	@Override
	public void renderContent(GuiGraphics graphics, int mouseX, int mouseY, boolean hovered, float partialTick) {
		boolean active = this.usable == null || this.usable.getAsBoolean();
		Palette palette = Palette.get();
		int x = this.getX();
		int y = this.getY();

		try (Canvas canvas = Canvas.on(graphics)) {
			if (hovered && active) {
				canvas.block(x, y, this.getWidth(), this.getHeight() - 1, Radius.CONTROL, Colors.fade(palette.raised, 0.4F));
			}

			int textX = x + PADDING;
			Component label = this.option.label();
			canvas.text(label, textX, y + 5, active ? palette.text : palette.textFaint);

			if (this.control instanceof SwatchControl<?>) {
				canvas.text(this.option.valueText(), textX + canvas.width(label) + 6, y + 5, palette.textMuted);
			}

			for (int i = 0; i < this.description.size(); i++) {
				canvas.text(this.description.get(i), textX, y + 16 + i * LINE, active ? palette.textMuted : palette.textFaint, false);
			}
		}

		this.control.active = active;

		if (this.control instanceof HexControl field) {
			field.setEditable(active);
		}

		this.control.setPosition(this.getX() + this.getWidth() - RESET_SPACE - this.control.getWidth(), y + (this.getHeight() - 1 - CONTROL_HEIGHT) / 2);
		this.control.render(graphics, mouseX, mouseY, partialTick);
		this.reset.visible = active && !this.option.isDefault();
		this.reset.setPosition(this.getX() + this.getWidth() - RESET_SPACE + 3, y + (this.getHeight() - 1 - this.reset.getHeight()) / 2);
		this.reset.render(graphics, mouseX, mouseY, partialTick);
	}

	@Override
	void refresh() {
		if (this.control instanceof SliderControl slider) {
			slider.refresh();
		} else if (this.control instanceof HexControl field) {
			field.refresh();
		}
	}

	@Override
	void reset() {
		this.option.reset();
		this.refresh();
	}

	@Override
	public List<? extends GuiEventListener> children() {
		return List.of(this.control, this.reset);
	}

	@Override
	public List<? extends NarratableEntry> narratables() {
		return List.of(this.control, this.reset);
	}

	/** Only visible while the option differs from its default. */
	private final class ResetButton extends AbstractButton {
		private ResetButton() {
			super(0, 0, 15, 15, Component.translatable("ashlar.settings.reset"));
			this.setTooltip(Tooltip.create(this.getMessage()));
		}

		@Override
		public void onPress(InputWithModifiers input) {
			OptionRow.this.reset();
		}

		@Override
		protected void renderContents(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
			float emphasis = WidgetContext.emphasis();

			try (Canvas canvas = Canvas.on(graphics)) {
				if (emphasis > 0.0F) {
					WidgetSkin.button(canvas, this.getX(), this.getY(), this.getWidth(), this.getHeight(), Kind.DEFAULT, emphasis, true);
				}

				canvas.icon(Icon.RESET, this.getX() + 2, this.getY() + 2, Colors.mix(Palette.get().textFaint, Palette.get().text, emphasis));
			}
		}

		@Override
		protected void updateWidgetNarration(NarrationElementOutput output) {
			this.defaultButtonNarrationText(output);
		}
	}
}
