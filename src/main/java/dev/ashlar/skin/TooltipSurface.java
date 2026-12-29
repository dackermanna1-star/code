package dev.ashlar.skin;

import java.util.List;

import org.jspecify.annotations.Nullable;

import dev.ashlar.draw.TextTone;
import dev.ashlar.mixin.ClientTextTooltipAccessor;
import dev.ashlar.theme.Colors;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTextTooltip;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipComponent;
import net.minecraft.network.chat.TextColor;
import net.minecraft.resources.Identifier;

/** Prepares colours for the tooltip that is about to render. */
public final class TooltipSurface {
	private TooltipSurface() {
	}

	public static TextTone.Mode enter(List<ClientTooltipComponent> lines, @Nullable Identifier style) {
		OverlaySkin.setTooltipEdge(titleColor(lines));
		// Tooltips with a custom frame bring their own background and text colours.
		return TextTone.use(style == null ? TextTone.Mode.DARK : TextTone.Mode.OFF);
	}

	public static void leave(TextTone.Mode previous) {
		OverlaySkin.setTooltipEdge(0);
		TextTone.restore(previous);
	}

	/** The colour of the title, i.e. an item's rarity; 0 for plain titles. */
	private static int titleColor(List<ClientTooltipComponent> lines) {
		if (lines.isEmpty() || !(lines.getFirst() instanceof ClientTextTooltip title)) {
			return 0;
		}

		int[] found = {0};
		((ClientTextTooltipAccessor) title).ashlar$text().accept((index, textStyle, codePoint) -> {
			TextColor color = textStyle.getColor();
			found[0] = color == null || Colors.isNeutral(color.getValue()) ? 0 : color.getValue();
			return false;
		});
		return found[0];
	}
}
