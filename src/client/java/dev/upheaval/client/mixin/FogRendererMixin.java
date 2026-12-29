package dev.upheaval.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Local;
import dev.upheaval.client.Simulation;
import dev.upheaval.client.fx.DustFog;
import dev.upheaval.client.fx.Effects;
import java.nio.ByteBuffer;
import net.minecraft.client.Camera;
import net.minecraft.client.renderer.fog.FogRenderer;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** Standing in a dust cloud closes the view in, in the colour of that dust. */
@Mixin(FogRenderer.class)
public class FogRendererMixin {
    @WrapOperation(method = "setupFog", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/renderer/fog/FogRenderer;updateBuffer(Ljava/nio/ByteBuffer;ILorg/joml/Vector4f;FFFFFF)V"))
    private void upheaval$dust(FogRenderer self, ByteBuffer buffer, int offset, Vector4f colour, float start, float end, float distanceStart, float distanceEnd,
                               float skyEnd, float cloudEnd, Operation<Void> original, @Local(argsOnly = true) Camera camera) {
        Effects effects = Simulation.get();
        float amount = effects == null ? 0f : DustFog.amount(effects, camera);
        if (amount > 0f) {
            DustFog.tint(effects, camera, amount, colour);
            start = DustFog.start(start, amount);
            end = DustFog.end(end, amount);
            skyEnd = DustFog.end(skyEnd, amount);
            cloudEnd = DustFog.end(cloudEnd, amount);
        }
        original.call(self, buffer, offset, colour, start, end, distanceStart, distanceEnd, skyEnd, cloudEnd);
    }
}
