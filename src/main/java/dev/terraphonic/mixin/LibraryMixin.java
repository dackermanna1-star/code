package dev.terraphonic.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import com.llamalad7.mixinextras.sugar.Local;
import com.mojang.blaze3d.audio.Library;
import dev.terraphonic.Terraphonic;
import dev.terraphonic.openal.Efx;
import org.lwjgl.openal.EXTEfx;
import org.lwjgl.system.MemoryStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.nio.IntBuffer;

@Mixin(Library.class)
abstract class LibraryMixin {
	@Shadow
	private long currentDevice;

	/** OpenAL grants two effect sends per source unless asked for more when the context is made. */
	@ModifyReturnValue(method = "createAttributes", at = @At("RETURN"))
	private IntBuffer terraphonic$requestSends(IntBuffer attributes, @Local(argsOnly = true) MemoryStack stack) {
		int length = attributes.remaining() - 1; // without the terminating zero
		IntBuffer extended = stack.callocInt(length + 3);
		for (int i = 0; i < length; i++) {
			extended.put(attributes.get(attributes.position() + i));
		}
		return extended.put(EXTEfx.ALC_MAX_AUXILIARY_SENDS).put(Efx.requestedSends()).put(0).flip();
	}

	@Inject(method = "init", at = @At("RETURN"))
	private void terraphonic$opened(CallbackInfo ci) {
		Terraphonic.soundDeviceOpened(currentDevice);
	}

	@Inject(method = "cleanup", at = @At("HEAD"))
	private void terraphonic$closing(CallbackInfo ci) {
		Terraphonic.engine().deviceClosing();
	}
}
