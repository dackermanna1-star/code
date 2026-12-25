package com.casinocraft.registry;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.entity.CoinPusherBlockEntity;
import com.casinocraft.block.entity.RouletteBlockEntity;
import com.casinocraft.block.entity.SlotMachineBlockEntity;
import net.fabricmc.fabric.api.object.builder.v1.block.entity.FabricBlockEntityTypeBuilder;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.BlockEntityType;

public final class ModBlockEntities {
	public static final BlockEntityType<SlotMachineBlockEntity> SLOT_MACHINE = create("slot_machine", SlotMachineBlockEntity::new, ModBlocks.SLOT_MACHINE);
	public static final BlockEntityType<RouletteBlockEntity> ROULETTE_TABLE = create("roulette_table", RouletteBlockEntity::new, ModBlocks.ROULETTE_TABLE);
	public static final BlockEntityType<CoinPusherBlockEntity> COIN_PUSHER = create("coin_pusher", CoinPusherBlockEntity::new, ModBlocks.COIN_PUSHER);

	private ModBlockEntities() {
	}

	private static <T extends BlockEntity> BlockEntityType<T> create(String name, FabricBlockEntityTypeBuilder.Factory<T> factory, Block block) {
		return Registry.register(BuiltInRegistries.BLOCK_ENTITY_TYPE, CasinoCraft.id(name), FabricBlockEntityTypeBuilder.<T>create(factory, block).build());
	}

	/** Loads the class, which registers the constants above. */
	public static void register() {
	}
}
