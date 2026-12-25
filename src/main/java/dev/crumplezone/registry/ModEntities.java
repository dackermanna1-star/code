package dev.crumplezone.registry;

import java.util.LinkedHashMap;
import java.util.Map;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.entity.CarEntity;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;

public final class ModEntities {
	/** One entity type per model, so that commands can name them. */
	public static final Map<CarSpec, EntityType<CarEntity>> CARS = new LinkedHashMap<>();

	static {
		for (CarSpec spec : CarSpecs.all()) {
			ResourceKey<EntityType<?>> key = ResourceKey.create(Registries.ENTITY_TYPE, CrumpleZone.id(spec.id));
			EntityType.EntityFactory<CarEntity> factory = (type, level) -> new CarEntity(type, level, spec);
			CARS.put(spec, Registry.register(BuiltInRegistries.ENTITY_TYPE, key, EntityType.Builder.of(factory, MobCategory.MISC).sized(2.2f, 1.5f).eyeHeight(1)
					.fireImmune().clientTrackingRange(12).updateInterval(20).noLootTable().build(key)));
		}
	}

	private ModEntities() {
	}

	public static EntityType<CarEntity> of(CarSpec spec) {
		return CARS.get(spec);
	}

	public static void register() {
	}
}
