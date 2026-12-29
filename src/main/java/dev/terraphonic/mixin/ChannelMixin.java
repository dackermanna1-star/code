package dev.terraphonic.mixin;

import com.mojang.blaze3d.audio.Channel;
import dev.terraphonic.openal.ChannelExt;
import net.minecraft.world.phys.Vec3;
import org.lwjgl.openal.AL10;
import org.lwjgl.openal.AL11;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Channel.class)
abstract class ChannelMixin implements ChannelExt {
	@Shadow
	@Final
	private int source;

	@Unique
	private Vec3 terraphonic$position = Vec3.ZERO;
	@Unique
	private float terraphonic$shiftX;
	@Unique
	private float terraphonic$shiftY;
	@Unique
	private float terraphonic$shiftZ;
	@Unique
	private float terraphonic$startFraction;

	@Inject(method = "setSelfPosition", at = @At("HEAD"), cancellable = true)
	private void terraphonic$place(Vec3 position, CallbackInfo ci) {
		terraphonic$position = position;
		if (terraphonic$shiftX != 0 || terraphonic$shiftY != 0 || terraphonic$shiftZ != 0) {
			terraphonic$apply();
			ci.cancel();
		}
	}

	@Inject(method = "play", at = @At("HEAD"))
	private void terraphonic$desynchronise(CallbackInfo ci) {
		if (terraphonic$startFraction <= 0) {
			return;
		}
		int buffer = AL10.alGetSourcei(source, AL10.AL_BUFFER);
		if (buffer == 0) {
			return;
		}
		int frame = AL10.alGetBufferi(buffer, AL10.AL_CHANNELS) * AL10.alGetBufferi(buffer, AL10.AL_BITS) / 8;
		if (frame > 0) {
			AL10.alSourcei(source, AL11.AL_SAMPLE_OFFSET, (int) (AL10.alGetBufferi(buffer, AL10.AL_SIZE) / frame * Math.min(terraphonic$startFraction, 0.98f)));
		}
	}

	@Unique
	private void terraphonic$apply() {
		AL10.alSource3f(source, AL10.AL_POSITION, (float) terraphonic$position.x + terraphonic$shiftX, (float) terraphonic$position.y + terraphonic$shiftY,
				(float) terraphonic$position.z + terraphonic$shiftZ);
	}

	@Override
	public int terraphonic$source() {
		return source;
	}

	@Override
	public void terraphonic$setShift(float x, float y, float z) {
		if (x == terraphonic$shiftX && y == terraphonic$shiftY && z == terraphonic$shiftZ) {
			return;
		}
		terraphonic$shiftX = x;
		terraphonic$shiftY = y;
		terraphonic$shiftZ = z;
		terraphonic$apply();
	}

	@Override
	public void terraphonic$setStartFraction(float fraction) {
		terraphonic$startFraction = fraction;
	}
}
