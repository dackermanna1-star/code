package dev.wherespaceexists.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.wherespaceexists.PlanetGeometry;
import net.minecraft.server.level.ChunkMap;
import net.minecraft.server.level.PlayerMap;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;

/** From space nobody can see a chunk, so the server stops generating and keeping them for whoever is up there. */
@Mixin(ChunkMap.class)
abstract class ChunkMapMixin {
	@Shadow
	@Final
	ServerLevel level;
	@Shadow
	@Final
	private PlayerMap playerMap;

	@ModifyReturnValue(method = "skipPlayer", at = @At("RETURN"))
	private boolean wherespaceexists$skipInSpace(boolean skipped, ServerPlayer player) {
		if (skipped || this.level.dimension() != Level.OVERWORLD) {
			return skipped;
		}
		double ceiling = this.playerMap.ignored(player) ? PlanetGeometry.CHUNK_LOAD_RESUME : PlanetGeometry.CHUNK_LOAD_CEILING;
		return PlanetGeometry.altitude(player.getY()) > ceiling;
	}
}
