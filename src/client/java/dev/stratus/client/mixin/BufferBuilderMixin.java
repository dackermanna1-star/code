package dev.stratus.client.mixin;

import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.stratus.client.surface.SectionTagger;
import dev.stratus.client.surface.TaggableBuffer;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(BufferBuilder.class)
abstract class BufferBuilderMixin implements TaggableBuffer {
	@Unique
	private @Nullable SectionTagger stratus$tagger;
	@Unique
	private float stratus$vertexY;

	@Override
	public void stratus$setTagger(@Nullable SectionTagger tagger) {
		this.stratus$tagger = tagger;
	}

	@ModifyVariable(method = "addVertex(FFFIFFIIFFF)V", at = @At("HEAD"), argsOnly = true, ordinal = 2)
	private int stratus$tagBulkVertex(int light, float x, float y) {
		return this.stratus$tagger == null ? light : this.stratus$tagger.tag(light, y);
	}

	// Fluids are written element by element, so the height has to be remembered until the light value arrives.

	@Inject(method = "addVertex(FFF)Lcom/mojang/blaze3d/vertex/VertexConsumer;", at = @At("HEAD"))
	private void stratus$rememberHeight(float x, float y, float z, CallbackInfoReturnable<VertexConsumer> cir) {
		this.stratus$vertexY = y;
	}

	@ModifyVariable(method = "setLight", at = @At("HEAD"), argsOnly = true)
	private int stratus$tagLight(int light) {
		return this.stratus$tagger == null ? light : this.stratus$tagger.tag(light, this.stratus$vertexY);
	}
}
