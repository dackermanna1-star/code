package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;

import dev.ashlar.screen.ScreenScope;
import net.minecraft.client.Minecraft;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.input.MouseButtonInfo;

/** Clicks place text cursors by measuring text, which has to use the same font as drawing it. */
@Mixin(MouseHandler.class)
abstract class MouseHandlerMixin {
	@Shadow
	@Final
	private Minecraft minecraft;

	@WrapMethod(method = "onButton")
	private void ashlar$measureClick(long window, MouseButtonInfo button, int action, Operation<Void> original) {
		ScreenScope.measured(this.minecraft.screen, () -> original.call(window, button, action));
	}

	@WrapMethod(method = "handleAccumulatedMovement")
	private void ashlar$measureDrag(Operation<Void> original) {
		ScreenScope.measured(this.minecraft.screen, original::call);
	}
}
