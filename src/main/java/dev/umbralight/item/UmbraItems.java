package dev.umbralight.item;

import java.util.function.Function;

import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.resources.ResourceKey;
import net.minecraft.util.ExtraCodecs;
import net.minecraft.util.Unit;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.crafting.CustomRecipe;
import net.minecraft.world.item.crafting.RecipeSerializer;

import dev.umbralight.Umbralight;

/** Registers items, their data components and the recharge recipe. */
public final class UmbraItems {
	/** Remaining charge in units, see {@link Charge}. */
	public static final DataComponentType<Integer> CHARGE = component(
		"charge", DataComponentType.<Integer>builder().persistent(ExtraCodecs.NON_NEGATIVE_INT).networkSynchronized(ByteBufCodecs.VAR_INT).build()
	);
	/** Present while a flashlight is switched on. */
	public static final DataComponentType<Unit> LIT = component(
		"lit", DataComponentType.<Unit>builder().persistent(Unit.CODEC).networkSynchronized(Unit.STREAM_CODEC).build()
	);
	public static final DataComponentType<BeamMode> BEAM_MODE = component(
		"beam_mode", DataComponentType.<BeamMode>builder().persistent(BeamMode.CODEC).networkSynchronized(BeamMode.STREAM_CODEC).build()
	);

	public static final Item FLASHLIGHT = item(
		"flashlight", FlashlightItem::new, new Item.Properties().stacksTo(1).component(CHARGE, Charge.CAPACITY).component(BEAM_MODE, BeamMode.MEDIUM)
	);
	public static final Item BATTERY = item("battery", BatteryItem::new, new Item.Properties().stacksTo(1).component(CHARGE, Charge.CAPACITY));

	public static final RecipeSerializer<RechargeRecipe> RECHARGE_SERIALIZER = Registry.register(
		BuiltInRegistries.RECIPE_SERIALIZER, Umbralight.id("recharge"), new CustomRecipe.Serializer<>(RechargeRecipe::new)
	);

	private UmbraItems() {
	}

	private static <T> DataComponentType<T> component(String name, DataComponentType<T> type) {
		return Registry.register(BuiltInRegistries.DATA_COMPONENT_TYPE, Umbralight.id(name), type);
	}

	private static Item item(String name, Function<Item.Properties, Item> factory, Item.Properties properties) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, Umbralight.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(properties.setId(key)));
	}

	/** Loads this class, which registers everything above, and adds the items to the creative inventory. */
	public static void register() {
		ItemGroupEvents.modifyEntriesEvent(CreativeModeTabs.TOOLS_AND_UTILITIES).register(entries -> entries.addAfter(Items.SPYGLASS, FLASHLIGHT, BATTERY));
	}
}
