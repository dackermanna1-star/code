package dev.crumplezone;

import net.fabricmc.fabric.api.particle.v1.FabricParticleTypes;
import net.minecraft.core.Registry;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.core.registries.BuiltInRegistries;

/** The client spawns these itself; they are registered so that their sprites get loaded. */
public final class Particles {
	public static final SimpleParticleType PUFF = add("puff");
	public static final SimpleParticleType SPARK = add("spark");
	public static final SimpleParticleType SHARD = add("shard");
	public static final SimpleParticleType FLAME = add("flame");

	private Particles() {
	}

	private static SimpleParticleType add(String name) {
		return Registry.register(BuiltInRegistries.PARTICLE_TYPE, CrumpleZone.id(name), FabricParticleTypes.simple(true));
	}

	static void register() {
		// Loading the class is enough.
	}
}
