package dev.upheaval.world;

import dev.upheaval.core.Matter;

/**
 * Cached physical facts about one block state.
 *
 * @param matter material class
 * @param structural takes part in support analysis and can be part of a falling chunk
 * @param natural undisturbed ground: supports itself outside the area an event cracked
 * @param immovable never moved or broken by this mod
 */
public record BlockMaterial(Matter matter, boolean structural, boolean natural, boolean immovable) {
}
