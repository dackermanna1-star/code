package net.alicemod.registry;

import net.alicemod.AliceMod;
import net.alicemod.entity.AliceEntity;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;

public final class ModEntities {
	private static final ResourceKey<EntityType<?>> ALICE_KEY = ResourceKey.create(Registries.ENTITY_TYPE, AliceMod.id("alice"));

	public static final EntityType<AliceEntity> ALICE = Registry.register(
		BuiltInRegistries.ENTITY_TYPE,
		ALICE_KEY,
		EntityType.Builder.of(AliceEntity::new, MobCategory.MISC)
			.sized(0.6f, 1.75f)
			.eyeHeight(1.55f)
			.nameTagOffset(0.22f)
			.clientTrackingRange(8)
			.updateInterval(2)
			.build(ALICE_KEY)
	);

	private ModEntities() {
	}

	public static void register() {
		FabricDefaultAttributeRegistry.register(ALICE, AliceEntity.createAttributes());
	}
}
