package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;

import dev.ashlar.screen.ScreenScope;
import net.minecraft.client.KeyboardHandler;
import net.minecraft.client.Minecraft;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;

/** Typing scrolls text fields by measuring text, which has to use the same font as drawing it. */
@Mixin(KeyboardHandler.class)
abstract class KeyboardHandlerMixin {
	@Shadow
	@Final
	private Minecraft minecraft;

	@WrapMethod(method = "keyPress")
	private void ashlar$measureKey(long window, int action, KeyEvent event, Operation<Void> original) {
		ScreenScope.measured(this.minecraft.screen, () -> original.call(window, action, event));
	}

	@WrapMethod(method = "charTyped")
	private void ashlar$measureTyping(long window, CharacterEvent event, Operation<Void> original) {
		ScreenScope.measured(this.minecraft.screen, () -> original.call(window, event));
	}
}
