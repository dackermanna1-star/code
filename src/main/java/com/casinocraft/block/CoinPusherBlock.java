package com.casinocraft.block;

import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.registry.ModBlockEntities;
import com.mojang.serialization.MapCodec;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public class CoinPusherBlock extends MachineBlock {
	public static final MapCodec<CoinPusherBlock> CODEC = simpleCodec(CoinPusherBlock::new);
	private static final Footprint FOOTPRINT = new Footprint(2, 2, 2, 0);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, FOOTPRINT.parts() - 1);
	private static final double[][] OUTLINE = {
		{0.8, 0, 2.6, 31.2, 32, 31.6},
		{2, 5.6, 0.6, 30, 7.5, 2.6},
	};

	public CoinPusherBlock(Properties properties) {
		super(properties, FOOTPRINT, OUTLINE);
	}

	@Override
	protected MapCodec<CoinPusherBlock> codec() {
		return CODEC;
	}

	@Override
	public IntegerProperty partProperty() {
		return PART;
	}

	@Override
	protected BlockEntityType<? extends MachineBlockEntity> blockEntityType() {
		return ModBlockEntities.COIN_PUSHER;
	}
}
