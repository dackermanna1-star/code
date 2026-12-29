package dev.criticality.registry;

import dev.criticality.Criticality;
import dev.criticality.item.DetonatorItem;
import java.util.List;
import java.util.function.Function;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.minecraft.core.GlobalPos;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.level.block.Block;

public final class ModItems {
	/** Device a remote detonator is linked to. */
	public static final DataComponentType<GlobalPos> LINKED_DEVICE = Registry.register(BuiltInRegistries.DATA_COMPONENT_TYPE, Criticality.id("linked_device"),
			DataComponentType.<GlobalPos>builder().persistent(GlobalPos.CODEC).networkSynchronized(GlobalPos.STREAM_CODEC).build());

	public static final Item DETONATOR = register("detonator", DetonatorItem::new, new Item.Properties().stacksTo(1).rarity(Rarity.RARE));

	private ModItems() {
	}

	private static Item register(String name, Function<Item.Properties, Item> factory, Item.Properties properties) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, Criticality.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(properties.setId(key)));
	}

	private static void block(Block block, Item.Properties properties) {
		register(BuiltInRegistries.BLOCK.getKey(block).getPath(), p -> new BlockItem(block, p), properties.useBlockDescriptionPrefix());
	}

	public static void init() {
		ModBlocks.DEVICES.forEach(b -> block(b, new Item.Properties().stacksTo(16).rarity(Rarity.EPIC)));
		List<Block> aftermath = List.of(ModBlocks.SCORCHED_EARTH, ModBlocks.SCORCHED_STONE, ModBlocks.RUBBLE, ModBlocks.SMOLDERING_RUBBLE,
				ModBlocks.TRINITITE, ModBlocks.CHARRED_LOG, ModBlocks.CHARRED_PLANKS, ModBlocks.ASH_LAYER);
		aftermath.forEach(b -> block(b, new Item.Properties()));

		CreativeModeTab tab = FabricItemGroup.builder()
				.title(Component.translatable("itemGroup.criticality"))
				.icon(() -> new ItemStack(ModBlocks.FAT_MAN))
				.displayItems((parameters, output) -> {
					ModBlocks.DEVICES.forEach(output::accept);
					output.accept(DETONATOR);
					output.accept(Items.FLINT_AND_STEEL);
					aftermath.forEach(output::accept);
				}).build();
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, Criticality.id("devices"), tab);
	}
}
