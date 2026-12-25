package dev.crumplezone.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.crumplezone.world.CarIndex;
import net.minecraft.server.network.ServerGamePacketListenerImpl;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** Standing on a car roof is not flying. */
@Mixin(ServerGamePacketListenerImpl.class)
abstract class ServerGamePacketListenerImplMixin {
	@ModifyReturnValue(method = "noBlocksAround", at = @At("RETURN"))
	private boolean crumplezone$carBelow(boolean nothing, Entity entity) {
		return nothing && !CarIndex.standingOn(entity);
	}
}
