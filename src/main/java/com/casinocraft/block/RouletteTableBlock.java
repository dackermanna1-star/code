package com.casinocraft.block;

import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.registry.ModBlockEntities;
import com.mojang.serialization.MapCodec;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public class RouletteTableBlock extends MachineBlock {
	public static final MapCodec<RouletteTableBlock> CODEC = simpleCodec(RouletteTableBlock::new);
	private static final Footprint FOOTPRINT = new Footprint(3, 1, 2, 1);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, FOOTPRINT.parts() - 1);
	private static final double[][] OUTLINE = {
		{5.5, 0, 7, 24.5, 9.5, 25},
		{29.5, 0, 7, 44.5, 9.5, 25},
		{0, 9.5, 0, 48, 14, 32},
	};

	public RouletteTableBlock(Properties properties) {
		super(properties, FOOTPRINT, OUTLINE);
	}

	@Override
	protected MapCodec<RouletteTableBlock> codec() {
		return CODEC;
	}

	@Override
	public IntegerProperty partProperty() {
		return PART;
	}

	@Override
	protected BlockEntityType<? extends MachineBlockEntity> blockEntityType() {
		return ModBlockEntities.ROULETTE_TABLE;
	}
}
