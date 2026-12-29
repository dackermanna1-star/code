package dev.umbralight.client.engine.volume;

import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.PalettedContainer;
import org.jspecify.annotations.Nullable;

/** Where the voxel volume reads blocks from. Coordinates are in chunk sections. */
public interface SectionSource {
	boolean isLoaded(int x, int z);

	/** Returns a private copy of the section's blocks, or null if it only contains air. */
	@Nullable PalettedContainer<BlockState> copy(int x, int y, int z);
}
