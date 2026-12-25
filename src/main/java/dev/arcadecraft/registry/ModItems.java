package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.Item;

public final class ModItems {
	/** Coin accepted by machines with a price. */
	public static final Item ARCADE_TOKEN = register("arcade_token");
	/** Paid out by games and exchanged at the redemption machine. */
	public static final Item ARCADE_TICKET = register("arcade_ticket");
	/** Crafting component shared by all machines. */
	public static final Item ARCADE_CIRCUIT = register("arcade_circuit");

	private ModItems() {
	}

	private static Item register(String name) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, ArcadeCraft.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, new Item(new Item.Properties().setId(key)));
	}

	/** Loads the class, which registers every item. */
	public static void register() {
	}
}
