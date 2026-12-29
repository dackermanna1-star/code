package dev.terraphonic.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import dev.terraphonic.Terraphonic;
import net.minecraft.client.resources.sounds.Sound;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;
import net.minecraft.client.sounds.SoundEngine;
import net.minecraft.client.sounds.SoundEngineExecutor;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(SoundEngine.class)
abstract class SoundEngineMixin {
	@Shadow
	@Final
	private SoundEngineExecutor executor;
	@Shadow
	private boolean loaded;

	@Inject(method = "loadLibrary", at = @At("HEAD"))
	private void terraphonic$shareThread(CallbackInfo ci) {
		Terraphonic.engine().setSoundThread(executor);
	}

	@Inject(method = "play", at = @At("HEAD"), cancellable = true)
	private void terraphonic$rewrite(SoundInstance sound, CallbackInfoReturnable<SoundEngine.PlayResult> cir) {
		if (loaded && Terraphonic.rewriter().intercept(sound)) {
			cir.setReturnValue(SoundEngine.PlayResult.STARTED);
		}
	}

	/** After the channel exists but before it is configured: filters are in place for the first sample. */
	@Inject(method = "play", at = @At(value = "INVOKE", target = "Lcom/google/common/collect/Multimap;put(Ljava/lang/Object;Ljava/lang/Object;)Z", shift = At.Shift.AFTER, remap = false))
	private void terraphonic$started(SoundInstance instance, CallbackInfoReturnable<SoundEngine.PlayResult> cir, @Local ChannelAccess.ChannelHandle handle, @Local Sound sound) {
		Terraphonic.engine().soundStarted(instance, handle, Math.max(instance.getVolume(), 1) * sound.getAttenuationDistance());
	}
}
