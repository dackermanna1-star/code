package com.casinocraft.registry;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.MachineBlock;
import com.casinocraft.block.MachineItem;
import com.casinocraft.currency.CurrencyItem;
import java.util.function.Function;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

public final class ModItems {
	public static final Item CASINO_COIN = currency("casino_coin", 1);
	public static final Item CASINO_BILL_5 = currency("casino_bill_5", 5);
	public static final Item CASINO_BILL_20 = currency("casino_bill_20", 20);
	public static final Item CASINO_BILL_100 = currency("casino_bill_100", 100);
	public static final Item SLOT_MACHINE = machine("slot_machine", ModBlocks.SLOT_MACHINE);
	public static final Item ROULETTE_TABLE = machine("roulette_table", ModBlocks.ROULETTE_TABLE);
	public static final Item COIN_PUSHER = machine("coin_pusher", ModBlocks.COIN_PUSHER);

	private ModItems() {
	}

	private static Item currency(String name, int value) {
		return register(name, properties -> new CurrencyItem(value, properties), new Item.Properties());
	}

	private static Item machine(String name, MachineBlock block) {
		return register(name, properties -> new MachineItem(block, properties), new Item.Properties().stacksTo(16).useBlockDescriptionPrefix());
	}

	private static Item register(String name, Function<Item.Properties, Item> factory, Item.Properties properties) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, CasinoCraft.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(properties.setId(key)));
	}

	public static void register() {
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, CasinoCraft.id("main"), FabricItemGroup.builder()
			.title(Component.translatable("itemGroup.casinocraft"))
			.icon(() -> new ItemStack(SLOT_MACHINE))
			.displayItems((parameters, output) -> {
				output.accept(SLOT_MACHINE);
				output.accept(ROULETTE_TABLE);
				output.accept(COIN_PUSHER);
				output.accept(CASINO_COIN);
				output.accept(CASINO_BILL_5);
				output.accept(CASINO_BILL_20);
				output.accept(CASINO_BILL_100);
			})
			.build());
	}
}
