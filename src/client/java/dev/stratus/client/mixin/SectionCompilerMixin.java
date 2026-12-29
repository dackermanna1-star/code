package dev.stratus.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.stratus.client.StratusClient;
import dev.stratus.client.surface.SectionTagger;
import dev.stratus.client.surface.TaggableBuffer;
import net.minecraft.client.renderer.block.BlockRenderDispatcher;
import net.minecraft.client.renderer.chunk.RenderSectionRegion;
import net.minecraft.client.renderer.chunk.SectionCompiler;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.BlockAndTintGetter;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.FluidState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;

/** Tells the mesh builders which block they are working on, see {@link SectionTagger}. */
@Mixin(SectionCompiler.class)
abstract class SectionCompilerMixin {
	/** One compiler instance serves all worker threads. */
	@Unique
	private static final ThreadLocal<SectionTagger> stratus$TAGGER = ThreadLocal.withInitial(SectionTagger::new);

	@WrapOperation(method = "compile", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/client/renderer/chunk/RenderSectionRegion;getBlockState(Lnet/minecraft/core/BlockPos;)Lnet/minecraft/world/level/block/state/BlockState;"))
	private BlockState stratus$enterBlock(RenderSectionRegion region, BlockPos pos, Operation<BlockState> original) {
		BlockState state = original.call(region, pos);
		if (!state.isAir()) {
			stratus$TAGGER.get().enterBlock(region, pos, state);
		}

		return state;
	}

	@WrapOperation(method = "compile", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/client/renderer/block/BlockRenderDispatcher;renderLiquid(Lnet/minecraft/core/BlockPos;Lnet/minecraft/world/level/BlockAndTintGetter;Lcom/mojang/blaze3d/vertex/VertexConsumer;Lnet/minecraft/world/level/block/state/BlockState;Lnet/minecraft/world/level/material/FluidState;)V"))
	private void stratus$enterFluid(BlockRenderDispatcher renderer, BlockPos pos, BlockAndTintGetter region, VertexConsumer buffer, BlockState state, FluidState fluid,
			Operation<Void> original) {
		SectionTagger tagger = stratus$TAGGER.get();
		tagger.enterFluid(fluid);
		original.call(renderer, pos, region, buffer, state, fluid);
		tagger.enterBlock(region, pos, state);
	}

	@ModifyExpressionValue(method = "getOrBeginLayer", at = @At(value = "NEW", target = "com/mojang/blaze3d/vertex/BufferBuilder"))
	private BufferBuilder stratus$attachTagger(BufferBuilder builder) {
		if (StratusClient.get().ownsTerrainShader()) {
			((TaggableBuffer) builder).stratus$setTagger(stratus$TAGGER.get());
		}

		return builder;
	}
}
