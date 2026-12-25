package dev.arcadecraft.registry;

import dev.arcadecraft.ArcadeCraft;
import net.fabricmc.fabric.api.itemgroup.v1.FabricItemGroup;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

public final class ModCreativeTab {
	private ModCreativeTab() {
	}

	public static void register() {
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, ArcadeCraft.id("arcade"), FabricItemGroup.builder()
				.title(Component.translatable("itemGroup.arcadecraft"))
				.icon(() -> new ItemStack(ModBlocks.ARCADE_CABINET))
				.displayItems((parameters, output) -> {
					ModBlocks.MACHINES.forEach(output::accept);
					output.accept(ModItems.ARCADE_TOKEN);
					output.accept(ModItems.ARCADE_TICKET);
					output.accept(ModItems.ARCADE_CIRCUIT);
					ModBlocks.PROPS.forEach(output::accept);
				})
				.build());
	}
}
