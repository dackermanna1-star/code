package dev.wherespaceexists.client.compat.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.wherespaceexists.client.compat.SodiumReach;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/** Optional on purpose: if a Sodium update renames this, {@link SodiumReach} notices and the planet fills in instead. */
@Pseudo
@Mixin(targets = "net.caffeinemc.mods.sodium.client.render.chunk.RenderSectionManager", remap = false)
abstract class RenderSectionManagerMixin {
	@ModifyReturnValue(method = "getSearchDistance", at = @At("RETURN"), require = 0, remap = false)
	private float wherespaceexists$lookFurtherDown(float distance) {
		return SodiumReach.extend(distance, this);
	}
}
