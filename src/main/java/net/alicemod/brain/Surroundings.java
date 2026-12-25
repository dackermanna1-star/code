package net.alicemod.brain;

import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.LivingEntity;
import org.jspecify.annotations.Nullable;

/**
 * What she can perceive right now, refreshed a couple of times per second by {@link EnvironmentSensor}.
 *
 * @param biome name of the biome, as she would say it
 * @param land rough kind of landscape used in the scripts, e.g. "forest" or "snowy"
 * @param structure name of the building or ruin she is in, or an empty string
 */
public record Surroundings(
	String dimension, String biome, String land, float temperature, String phase, boolean night, boolean raining, boolean thundering, boolean snowing,
	boolean underground, boolean deep, boolean indoors, boolean high, boolean openSky, int light, String structure,
	List<LivingEntity> hostiles, double nearestHostileDistance, List<LivingEntity> animals, @Nullable Interest interest, boolean waterNear, boolean lavaNear, boolean campfireNear
) {
	/** Something worth a closer look. */
	public record Interest(String kind, String name, BlockPos pos, @Nullable LivingEntity entity) {
	}

	public static final Surroundings UNKNOWN = new Surroundings(
		"overworld", "plains", "plains", 0.8f, "morning", false, false, false, false, false, false, false, false, true, 15, "",
		List.of(), Double.MAX_VALUE, List.of(), null, false, false, false
	);

	public boolean danger() {
		return !this.hostiles.isEmpty();
	}

	public boolean cold() {
		return this.snowing || this.temperature < 0.15f;
	}

	public boolean hot() {
		return this.temperature > 1.4f;
	}
}
