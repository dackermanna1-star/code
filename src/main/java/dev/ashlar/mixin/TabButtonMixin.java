package dev.ashlar.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.config.AshlarConfig;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.TabButton;

/** The tab painter already marks the selected tab. */
@Mixin(TabButton.class)
abstract class TabButtonMixin {
	@Inject(method = "renderFocusUnderline", at = @At("HEAD"), cancellable = true)
	private void ashlar$skipUnderline(GuiGraphics graphics, Font font, int color, CallbackInfo ci) {
		if (AshlarConfig.STYLE_WIDGETS.on()) {
			ci.cancel();
		}
	}
}
