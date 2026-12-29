package dev.upheaval.core.structure;

import dev.upheaval.core.Matter;
import org.jspecify.annotations.Nullable;

/** What the structural solver needs to know about the world. */
public interface StructureView {
    /** Material at a position, or null where there is nothing load-bearing (air, fluids, plants, torches). */
    @Nullable Matter matter(int x, int y, int z);

    /** True for naturally occurring ground, which counts as supported unless the event itself broke it up. */
    boolean natural(int x, int y, int z);

    /** True for blocks that can never move: bedrock, protected or unloaded areas. They support anything. */
    boolean immovable(int x, int y, int z);
}
