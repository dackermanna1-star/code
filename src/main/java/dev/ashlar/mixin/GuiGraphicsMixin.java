package dev.ashlar.mixin;

import java.util.List;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.TextTone;
import dev.ashlar.draw.UiFont;
import dev.ashlar.skin.ItemOverlays;
import dev.ashlar.skin.Skins;
import dev.ashlar.skin.TooltipSurface;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipComponent;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipPositioner;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.ItemStack;

/** Offers GUI sprites and textures to the skin before the game draws them. */
@Mixin(GuiGraphics.class)
abstract class GuiGraphicsMixin {
	@Inject(method = "blitSprite(Lcom/mojang/blaze3d/pipeline/RenderPipeline;Lnet/minecraft/resources/Identifier;IIIII)V", at = @At("HEAD"), cancellable = true)
	private void ashlar$paintSprite(RenderPipeline pipeline, Identifier sprite, int x, int y, int width, int height, int color, CallbackInfo ci) {
		if (Skins.drawSprite((GuiGraphics) (Object) this, pipeline, sprite, x, y, width, height, color)) {
			ci.cancel();
		}
	}

	@Inject(method = "blitSprite(Lcom/mojang/blaze3d/pipeline/RenderPipeline;Lnet/minecraft/resources/Identifier;IIIIIIIII)V", at = @At("HEAD"), cancellable = true)
	private void ashlar$paintSpritePart(RenderPipeline pipeline, Identifier sprite, int spriteWidth, int spriteHeight, int u, int v, int x, int y, int width, int height,
			int color, CallbackInfo ci) {
		if (Skins.drawSpritePart((GuiGraphics) (Object) this, pipeline, sprite, spriteWidth, spriteHeight, u, v, x, y, width, height, color)) {
			ci.cancel();
		}
	}

	@Inject(method = "blit(Lcom/mojang/blaze3d/pipeline/RenderPipeline;Lnet/minecraft/resources/Identifier;IIFFIIIIIII)V", at = @At("HEAD"), cancellable = true)
	private void ashlar$paintTexture(RenderPipeline pipeline, Identifier texture, int x, int y, float u, float v, int width, int height, int regionWidth, int regionHeight,
			int textureWidth, int textureHeight, int color, CallbackInfo ci) {
		if (Skins.drawTexture((GuiGraphics) (Object) this, pipeline, texture, x, y, u, v, width, height, color)) {
			ci.cancel();
		}
	}

	@Inject(method = "renderItemBar", at = @At("HEAD"), cancellable = true)
	private void ashlar$paintDurability(ItemStack stack, int x, int y, CallbackInfo ci) {
		if (ItemOverlays.drawDurability((GuiGraphics) (Object) this, stack, x, y)) {
			ci.cancel();
		}
	}

	/** Stack counts keep the game's pixel digits: they belong to the pixel-art items, not to the interface. */
	@WrapMethod(method = "renderItemDecorations(Lnet/minecraft/client/gui/Font;Lnet/minecraft/world/item/ItemStack;IILjava/lang/String;)V")
	private void ashlar$keepItemDigits(Font font, ItemStack stack, int x, int y, @Nullable String count, Operation<Void> original) {
		int scope = UiFont.suspend();
		TextTone.Mode tone = TextTone.use(TextTone.Mode.OFF);

		try {
			original.call(font, stack, x, y, count);
		} finally {
			TextTone.restore(tone);
			UiFont.resume(scope);
		}
	}

	@WrapMethod(method = "renderTooltip")
	private void ashlar$tooltipSurface(Font font, List<ClientTooltipComponent> lines, int x, int y, ClientTooltipPositioner positioner, @Nullable Identifier style,
			Operation<Void> original) {
		if (!AshlarConfig.STYLE_WIDGETS.on()) {
			original.call(font, lines, x, y, positioner, style);
			return;
		}

		TextTone.Mode tone = TooltipSurface.enter(lines, style);

		try {
			original.call(font, lines, x, y, positioner, style);
		} finally {
			TooltipSurface.leave(tone);
		}
	}
}
