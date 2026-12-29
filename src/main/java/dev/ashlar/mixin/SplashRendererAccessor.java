package dev.ashlar.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

import net.minecraft.client.gui.components.SplashRenderer;
import net.minecraft.network.chat.Component;

@Mixin(SplashRenderer.class)
public interface SplashRendererAccessor {
	@Accessor("splash")
	Component ashlar$text();
}
