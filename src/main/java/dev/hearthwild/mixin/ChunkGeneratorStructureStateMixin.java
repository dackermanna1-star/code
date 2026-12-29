package dev.hearthwild.mixin;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.worldgen.RegionBiomeSource;
import java.util.List;
import net.minecraft.core.Holder;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/** Other world types take every structure set there is. Keeps the mod's own out of them, so that their generation does not change. */
@Mixin(ChunkGeneratorStructureState.class)
abstract class ChunkGeneratorStructureStateMixin {
	@ModifyArg(method = {"createForNormal", "createForFlat"}, index = 4, at = @At(value = "INVOKE",
		target = "Lnet/minecraft/world/level/chunk/ChunkGeneratorStructureState;<init>(Lnet/minecraft/world/level/levelgen/RandomState;Lnet/minecraft/world/level/biome/BiomeSource;JJLjava/util/List;)V"))
	private static List<Holder<StructureSet>> hearthwild$onlyInItsOwnWorlds(RandomState random, BiomeSource source, long seed, long ringSeed, List<Holder<StructureSet>> sets) {
		return source instanceof RegionBiomeSource ? sets
			: sets.stream().filter(h -> h.unwrapKey().map(k -> !k.identifier().getNamespace().equals(Hearthwild.ID)).orElse(true)).toList();
	}
}
