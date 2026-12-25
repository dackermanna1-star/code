package com.casinocraft.block;

import com.casinocraft.block.entity.MachineBlockEntity;
import com.casinocraft.registry.ModBlockEntities;
import com.mojang.serialization.MapCodec;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

public class SlotMachineBlock extends MachineBlock {
	public static final MapCodec<SlotMachineBlock> CODEC = simpleCodec(SlotMachineBlock::new);
	private static final Footprint FOOTPRINT = new Footprint(1, 2, 1, 0);
	private static final IntegerProperty PART = IntegerProperty.create("part", 0, FOOTPRINT.parts() - 1);
	private static final double[][] OUTLINE = {
		{0.7, 0, 2.2, 13.8, 12, 15.6},
		{2.4, 2.2, 0.5, 12.1, 4, 2.5},
		{0.6, 11.7, 0.4, 13.9, 13.6, 15.2},
		{0.9, 13.2, 3, 13.6, 31.5, 15.2},
		{13.6, 12, 4, 16, 24, 12},
	};

	public SlotMachineBlock(Properties properties) {
		super(properties, FOOTPRINT, OUTLINE);
	}

	@Override
	protected MapCodec<SlotMachineBlock> codec() {
		return CODEC;
	}

	@Override
	public IntegerProperty partProperty() {
		return PART;
	}

	@Override
	protected BlockEntityType<? extends MachineBlockEntity> blockEntityType() {
		return ModBlockEntities.SLOT_MACHINE;
	}
}
