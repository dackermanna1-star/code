package dev.umbralight.client.engine;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.chunk.PalettedContainer;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import org.jspecify.annotations.Nullable;

import dev.umbralight.client.engine.volume.SectionSource;

/** Reads sections of the client's world. */
record LevelSections(ClientLevel level) implements SectionSource {
	private @Nullable LevelChunk chunk(int x, int z) {
		return this.level.getChunkSource().getChunk(x, z, ChunkStatus.FULL, false);
	}

	@Override
	public boolean isLoaded(int x, int z) {
		return this.chunk(x, z) != null;
	}

	@Override
	public @Nullable PalettedContainer<BlockState> copy(int x, int y, int z) {
		LevelChunk chunk = this.chunk(x, z);
		if (chunk == null || y < this.level.getMinSectionY() || y > this.level.getMaxSectionY()) {
			return null;
		}
		LevelChunkSection section = chunk.getSection(this.level.getSectionIndexFromSectionY(y));
		return section.hasOnlyAir() ? null : section.getStates().copy();
	}
}
