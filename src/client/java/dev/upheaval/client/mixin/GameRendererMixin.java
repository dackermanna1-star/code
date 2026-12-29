package dev.upheaval.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.upheaval.client.Simulation;
import dev.upheaval.client.fx.Effects;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(GameRenderer.class)
public class GameRendererMixin {
    @Inject(method = "bobHurt", at = @At("TAIL"))
    private void upheaval$shake(PoseStack pose, float partial, CallbackInfo ci) {
        Effects effects = Simulation.get();
        if (effects != null) {
            effects.shake.apply(pose, partial);
        }
    }
}
