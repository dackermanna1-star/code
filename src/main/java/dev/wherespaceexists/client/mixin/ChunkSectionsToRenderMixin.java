package dev.wherespaceexists.client.mixin;

import com.mojang.blaze3d.textures.GpuSampler;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.minecraft.client.renderer.chunk.ChunkSectionLayerGroup;
import net.minecraft.client.renderer.chunk.ChunkSectionsToRender;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** High enough up, the planet has replaced every chunk, so drawing them would be wasted work. */
@Mixin(ChunkSectionsToRender.class)
abstract class ChunkSectionsToRenderMixin {
	@Inject(method = "renderGroup", at = @At("HEAD"), cancellable = true)
	private void wherespaceexists$skipHiddenChunks(ChunkSectionLayerGroup group, GpuSampler sampler, CallbackInfo ci) {
		if (PlanetRenderer.get().hidesChunks()) {
			ci.cancel();
		}
	}
}
