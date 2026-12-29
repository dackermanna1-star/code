package dev.ashlar.mixin;

import org.jspecify.annotations.Nullable;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

import net.minecraft.client.gui.Gui;
import net.minecraft.world.phys.HitResult;

@Mixin(Gui.class)
public interface GuiCrosshairInvoker {
	@Invoker("canRenderCrosshairForSpectator")
	boolean ashlar$showsForSpectator(@Nullable HitResult hitResult);
}
