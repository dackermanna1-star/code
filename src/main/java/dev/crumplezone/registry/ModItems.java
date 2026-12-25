package dev.crumplezone.registry;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Function;

import dev.crumplezone.CrumpleZone;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.car.CarSpecs;
import dev.crumplezone.item.CarItem;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;

public final class ModItems {
	private static final Map<CarSpec, CarItem> CARS = new LinkedHashMap<>();
	public static final Item WRENCH = item("wrench", Item::new, new Item.Properties().durability(96));
	public static final Item ENGINE = item("engine", Item::new, new Item.Properties().stacksTo(16));
	public static final Item WHEEL = item("wheel", Item::new, new Item.Properties().stacksTo(16));

	static {
		for (CarSpec spec : CarSpecs.all()) {
			CARS.put(spec, (CarItem) item(spec.id, p -> new CarItem(spec, p), new Item.Properties().stacksTo(1)));
		}
	}

	private ModItems() {
	}

	public static CarItem car(CarSpec spec) {
		return CARS.get(spec);
	}

	private static Item item(String name, Function<Item.Properties, Item> factory, Item.Properties properties) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, CrumpleZone.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(properties.setId(key)));
	}

	public static void register() {
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, ResourceKey.create(Registries.CREATIVE_MODE_TAB, CrumpleZone.id("cars")),
				FabricItemGroup.builder().title(Component.translatable("itemGroup.crumplezone")).icon(() -> new ItemStack(car(CarSpecs.VANDAL))).displayItems((parameters, out) -> {
					CARS.values().forEach(out::accept);
					out.accept(WRENCH);
					out.accept(ENGINE);
					out.accept(WHEEL);

					for (Block b : ModBlocks.ALL) {
						out.accept(b);
					}
				}).build());
	}
}
