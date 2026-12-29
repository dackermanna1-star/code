package dev.ashlar.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

import dev.ashlar.draw.UiFont;
import net.minecraft.client.gui.Font;
import net.minecraft.network.chat.FontDescription;

/** Swaps the default font for the interface font while an interface scope is open. */
@Mixin(Font.class)
abstract class FontMixin {
	@ModifyVariable(method = "getGlyphSource", at = @At("HEAD"), argsOnly = true)
	private FontDescription ashlar$useInterfaceFont(FontDescription requested) {
		return UiFont.redirect(requested);
	}
}
