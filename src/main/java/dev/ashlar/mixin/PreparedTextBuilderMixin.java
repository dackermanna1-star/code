package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.TextTone;
import net.minecraft.network.chat.Style;

/** Adapts text colours to the theme, at the one place where styled and plain colours meet. */
@Mixin(targets = "net.minecraft.client.gui.Font$PreparedTextBuilder")
abstract class PreparedTextBuilderMixin {
	@ModifyReturnValue(method = "getTextColor", at = @At("RETURN"))
	private int ashlar$adaptColor(int color) {
		return TextTone.adapt(color);
	}

	/** Text on a solid surface needs no drop shadow. Explicit shadows from a text style are kept. */
	@ModifyReturnValue(method = "getShadowColor", at = @At("RETURN"))
	private int ashlar$dropShadow(int color, Style style, int textColor) {
		boolean removable = color != 0 && style.getShadowColor() == null && TextTone.mode() != TextTone.Mode.OFF;
		return removable && !AshlarConfig.TEXT_SHADOW.on() ? 0 : color;
	}
}
