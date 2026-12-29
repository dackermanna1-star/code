package dev.hearthwild.worldgen.build;

import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.hearthwild.landscape.Landscape;
import dev.hearthwild.landscape.Site;
import dev.hearthwild.landscape.Sites;
import java.util.Optional;
import net.minecraft.core.Vec3i;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadType;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacementType;

/**
 * Starts structures where the landscape planned them. It extends the vanilla grid placement so that {@code /locate}
 * and explorer maps search it like any other structure.
 */
public final class SitePlacement extends RandomSpreadStructurePlacement {
	public static final MapCodec<SitePlacement> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
		com.mojang.serialization.Codec.INT.optionalFieldOf("salt", 0).forGetter(SitePlacement::salt)
	).apply(i, SitePlacement::new));
	public static final StructurePlacementType<SitePlacement> TYPE = () -> CODEC;

	private SitePlacement(int salt) {
		super(Vec3i.ZERO, StructurePlacement.FrequencyReductionMethod.DEFAULT, 1, salt, Optional.empty(), Sites.CELL / 16, 1, RandomSpreadType.LINEAR);
	}

	@Override
	public ChunkPos getPotentialStructureChunk(long seed, int chunkX, int chunkZ) {
		int cx = Math.floorDiv(chunkX, spacing());
		int cz = Math.floorDiv(chunkZ, spacing());
		Landscape land = SiteStructure.landscape(seed);
		Site site = land == null ? null : land.sites().inCell(cx, cz);
		// An empty cell still needs an answer; its corner never holds a site.
		return site == null ? new ChunkPos(cx * spacing(), cz * spacing()) : new ChunkPos(site.x >> 4, site.z >> 4);
	}

	@Override
	public StructurePlacementType<?> type() {
		return TYPE;
	}
}
