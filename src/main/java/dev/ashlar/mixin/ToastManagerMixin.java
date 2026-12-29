package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import org.spongepowered.asm.mixin.Mixin;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.TextTone;
import dev.ashlar.draw.UiFont;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.toasts.ToastManager;

/** Toasts sit on a dark surface in every theme; vanilla writes some of them in black. */
@Mixin(ToastManager.class)
abstract class ToastManagerMixin {
	@WrapMethod(method = "render")
	private void ashlar$scopeToasts(GuiGraphics graphics, Operation<Void> original) {
		if (!AshlarConfig.STYLE_TOASTS.on()) {
			original.call(graphics);
			return;
		}

		TextTone.Mode tone = TextTone.use(TextTone.Mode.DARK);
		UiFont.push();

		try {
			original.call(graphics);
		} finally {
			UiFont.pop();
			TextTone.restore(tone);
		}
	}
}
