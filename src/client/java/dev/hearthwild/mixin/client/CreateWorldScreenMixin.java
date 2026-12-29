package dev.hearthwild.mixin.client;

import dev.hearthwild.HearthwildConfig;
import dev.hearthwild.worldgen.HwWorldgen;
import net.minecraft.client.gui.screens.worldselection.CreateWorldScreen;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.levelgen.presets.WorldPreset;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/** Preselects the Hearthwild world type for new worlds. The other types stay available on the World tab. */
@Mixin(CreateWorldScreen.class)
abstract class CreateWorldScreenMixin {
	@ModifyArg(
		method = "openFresh(Lnet/minecraft/client/Minecraft;Ljava/lang/Runnable;Lnet/minecraft/client/gui/screens/worldselection/CreateWorldCallback;)V",
		at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/screens/worldselection/CreateWorldScreen;openCreateWorldScreen(Lnet/minecraft/client/Minecraft;Ljava/lang/Runnable;Ljava/util/function/Function;Lnet/minecraft/client/gui/screens/worldselection/WorldCreationContextMapper;Lnet/minecraft/resources/ResourceKey;Lnet/minecraft/client/gui/screens/worldselection/CreateWorldCallback;)V"),
		index = 4)
	private static ResourceKey<WorldPreset> hearthwild$preselect(ResourceKey<WorldPreset> vanilla) {
		return HearthwildConfig.get().defaultWorldType ? HwWorldgen.PRESET : vanilla;
	}
}
