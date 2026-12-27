package dev.wherespaceexists.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.wherespaceexists.PlanetGeometry;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.ServerGamePacketListenerImpl;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;

/** Vanilla's speed limit would drag fast travellers back down. It still applies wherever there are blocks. */
@Mixin(ServerGamePacketListenerImpl.class)
abstract class ServerGamePacketListenerImplMixin {
	@Shadow
	public ServerPlayer player;

	@ModifyReturnValue(method = "shouldCheckPlayerMovement", at = @At("RETURN"))
	private boolean wherespaceexists$allowSpaceSpeeds(boolean check) {
		return check && !(this.player.level().dimension() == Level.OVERWORLD && PlanetGeometry.altitude(this.player.getY()) > 320.0);
	}
}
