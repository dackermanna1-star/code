package com.casinocraft.registry;

import com.casinocraft.CasinoCraft;
import com.casinocraft.block.CoinPusherBlock;
import com.casinocraft.block.RouletteTableBlock;
import com.casinocraft.block.SlotMachineBlock;
import java.util.function.Function;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;

public final class ModBlocks {
	public static final SlotMachineBlock SLOT_MACHINE = register("slot_machine", SlotMachineBlock::new, cabinet(MapColor.COLOR_RED, SoundType.METAL, 9));
	public static final RouletteTableBlock ROULETTE_TABLE = register("roulette_table", RouletteTableBlock::new, cabinet(MapColor.COLOR_GREEN, SoundType.WOOD, 6));
	public static final CoinPusherBlock COIN_PUSHER = register("coin_pusher", CoinPusherBlock::new, cabinet(MapColor.COLOR_BLUE, SoundType.METAL, 9));

	private ModBlocks() {
	}

	private static BlockBehaviour.Properties cabinet(MapColor color, SoundType sound, int light) {
		return BlockBehaviour.Properties.of()
			.mapColor(color)
			.strength(3.5F, 1200.0F)
			.sound(sound)
			.lightLevel(state -> light)
			.noOcclusion()
			.isRedstoneConductor((state, level, pos) -> false)
			.isSuffocating((state, level, pos) -> false)
			.isViewBlocking((state, level, pos) -> false)
			.pushReaction(PushReaction.BLOCK);
	}

	private static <T extends Block> T register(String name, Function<BlockBehaviour.Properties, T> factory, BlockBehaviour.Properties properties) {
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, CasinoCraft.id(name));
		return Registry.register(BuiltInRegistries.BLOCK, key, factory.apply(properties.setId(key)));
	}

	/** Loads the class, which registers the constants above. */
	public static void register() {
	}
}
