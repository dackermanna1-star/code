package dev.criticality.registry;

import dev.criticality.Criticality;
import dev.criticality.entity.NuclearDeviceEntity;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;

public final class ModEntities {
	private static final ResourceKey<EntityType<?>> DEVICE_KEY = ResourceKey.create(Registries.ENTITY_TYPE, Criticality.id("nuclear_device"));
	public static final EntityType<NuclearDeviceEntity> DEVICE = Registry.register(BuiltInRegistries.ENTITY_TYPE, DEVICE_KEY,
			EntityType.Builder.<NuclearDeviceEntity>of(NuclearDeviceEntity::new, MobCategory.MISC)
					.sized(0.9F, 0.9F).fireImmune().clientTrackingRange(20).updateInterval(5).build(DEVICE_KEY));

	private ModEntities() {
	}

	public static void init() {
		// Loading the class registers everything.
	}
}
