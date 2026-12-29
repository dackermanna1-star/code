package dev.criticality.registry;

import dev.criticality.Criticality;
import net.minecraft.core.registries.Registries;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.block.Block;

public final class ModTags {
	/** Never changed by a detonation. */
	public static final TagKey<Block> BLAST_PROOF = tag("blast_proof");
	/** What terrain is made of. The first such block below the surface separates buildings from ground. */
	public static final TagKey<Block> NATURAL_GROUND = tag("natural_ground");
	/** Soil that burns to scorched earth. */
	public static final TagKey<Block> SOIL = tag("soil");
	/** Sand that fuses into trinitite. */
	public static final TagKey<Block> FUSIBLE = tag("fusible");
	/** Snow, ice and similar blocks that vanish in the heat. */
	public static final TagKey<Block> MELTS = tag("melts");

	private ModTags() {
	}

	private static TagKey<Block> tag(String name) {
		return TagKey.create(Registries.BLOCK, Criticality.id(name));
	}
}
